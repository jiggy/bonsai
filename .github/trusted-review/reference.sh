#!/bin/sh
# Reference adapter for GitHub.com Linux review hosts.
exec python3 -I -B - "$@" <<'PY'
import argparse
import base64
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import re
import selectors
import signal
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4

API = 'https://api.github.com'
API_LIMIT = 4 * 1024 * 1024
POLICY_LIMIT = 1024 * 1024
SHA = re.compile(r'[0-9a-f]{40}')
IMAGE = re.compile(r'[a-z0-9][a-z0-9./:_-]*@sha256:[0-9a-f]{64}')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(content):
    return hashlib.sha256(content).hexdigest()


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()


def read_bounded(path, limit):
    with open(path, 'rb') as file:
        content = file.read(limit + 1)
    require(len(content) <= limit, 'Input exceeds its size limit')
    return content


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def api(path, token, body=None):
    request = Request(API + path, data=None if body is None else encode(body), headers={
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
    })
    with build_opener(NoRedirect()).open(request, timeout=15) as response:
        content = response.read(API_LIMIT + 1)
    require(len(content) <= API_LIMIT, 'GitHub response exceeds its size limit')
    return json.loads(content)


def oid(value):
    require(isinstance(value, str) and SHA.fullmatch(value), 'Expected a full Git object ID')
    return value


def ref_name(value):
    require(isinstance(value, str) and re.fullmatch(r'[A-Za-z0-9_/-][A-Za-z0-9_./-]*', value)
            and '..' not in value and '//' not in value and not value.endswith(('.', '/')),
            'Unsupported GitHub ref name')
    require(all(part and not part.startswith('.') and not part.endswith('.lock')
                for part in value.split('/')), 'Unsupported GitHub ref name')
    return value


def resolve_request(event, event_name, event_sha, token):
    """The caller supplies an authenticated event and protected deployment settings."""
    repository = os.environ['BONSAI_REPOSITORY']
    repo_id = int(os.environ['BONSAI_REPOSITORY_ID'])
    require(re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', repository)
            and repo_id > 0 and event['repository']['id'] == repo_id
            and event['repository']['full_name'] == repository, 'Unexpected GitHub repository')
    repo = '/repos/' + repository
    branch = ref_name(os.environ['BONSAI_BASE_BRANCH'])
    image = os.environ['BONSAI_CHECKER_IMAGE']
    require(IMAGE.fullmatch(image), 'Pin the checker image by digest')
    profile = os.environ['BONSAI_PROFILE']
    require(profile in ('isolated-scenarios-v1', 'in-process-v1'), 'Unknown verification profile')
    pr_number = pr_head = None

    if event_name == 'pull_request':
        require(event['action'] in ('opened', 'reopened', 'synchronize', 'ready_for_review'),
                'Unsupported pull request activity')
        pull = event['pull_request']
        pr_number = event['number']
        require(type(pr_number) is int and pr_number > 0 and pull['number'] == pr_number,
                'Invalid pull request number')
        base = oid(pull['base']['sha'])
        pr_head = oid(pull['head']['sha'])
        candidate = oid(event_sha)
        current = api(f'{repo}/pulls/{pr_number}', token)
        require(pull['base']['ref'] == branch and pull['base']['repo']['id'] == repo_id
                and current['state'] == 'open' and current['base']['ref'] == branch
                and current['base']['repo']['id'] == repo_id and current['base']['sha'] == base
                and current['head']['sha'] == pr_head and current['mergeable'] is True
                and current['merge_commit_sha'] == candidate,
                'Pull request merge candidate is unavailable or has changed')
        candidate_ref = f'refs/pull/{pr_number}/merge'
    elif event_name == 'merge_group':
        group = event['merge_group']
        base = oid(group['base_sha'])
        candidate = oid(group['head_sha'])
        candidate_ref = ref_name(group['head_ref'])
        require(event['action'] == 'checks_requested' and candidate == oid(event_sha)
                and group['base_ref'] == 'refs/heads/' + branch
                and candidate_ref.startswith(f'refs/heads/gh-readonly-queue/{branch}/'),
                'Unexpected merge group subject')
        current = api(f'{repo}/git/ref/{quote(candidate_ref.removeprefix("refs/"), safe="/")}', token)
        require(current['ref'] == candidate_ref and current['object']['type'] == 'commit'
                and current['object']['sha'] == candidate, 'Merge group is unavailable or has changed')
        comparison = api(f'{repo}/compare/{base}...{candidate}?per_page=1', token)
        require(comparison['status'] == 'ahead' and comparison['merge_base_commit']['sha'] == base,
                'Merge group does not descend from the protected base')
    else:
        raise ValueError('Expected a pull request or merge group event')

    base_ref = 'refs/heads/' + branch
    current = api(f'{repo}/git/ref/heads/{quote(branch, safe="/")}', token)
    require(current['ref'] == base_ref and current['object']['type'] == 'commit'
            and current['object']['sha'] == base, 'Protected base has advanced')
    base_commit = api(f'{repo}/git/commits/{base}', token)
    merge_commit = api(f'{repo}/git/commits/{candidate}', token)
    require(base_commit['sha'] == base and merge_commit['sha'] == candidate,
            'Unexpected GitHub commit identity')
    if pr_number is not None:
        require([parent['sha'] for parent in merge_commit['parents']] == [base, pr_head],
                'Pull request subject must be the exact test merge commit')

    base_tree = oid(base_commit['tree']['sha'])
    tree = api(f'{repo}/git/trees/{base_tree}', token)
    require(tree['sha'] == base_tree and tree['truncated'] is False, 'GitHub returned an incomplete base tree')
    entries = [entry for entry in tree['tree'] if entry['path'] == 'bonsai.json']
    require(len(entries) == 1 and entries[0]['type'] == 'blob'
            and entries[0]['mode'] in ('100644', '100755')
            and 0 < entries[0]['size'] <= POLICY_LIMIT, 'The protected base needs a regular bonsai.json')
    blob = oid(entries[0]['sha'])
    policy = api(f'{repo}/git/blobs/{blob}', token)
    require(policy['sha'] == blob and policy['encoding'] == 'base64', 'Unexpected policy blob')
    content = base64.b64decode(policy['content'].replace('\n', ''), validate=True)
    require(len(content) == entries[0]['size'] == policy['size'] and
            hashlib.sha1(f'blob {len(content)}\0'.encode() + content).hexdigest() == blob,
            'Protected policy bytes do not match the Git blob')
    return {
        'schema': 'bonsai-github-review-v1', 'repository': repository, 'repositoryId': repo_id,
        'event': event_name, 'baseRef': base_ref, 'baseCommit': base, 'baseTree': base_tree,
        'candidateRef': candidate_ref, 'candidateCommit': candidate,
        'candidateTree': oid(merge_commit['tree']['sha']), 'pullRequest': pr_number,
        'pullHead': pr_head, 'policyBlob': blob, 'policySha256': digest(content),
        'checkerImage': image, 'profile': profile,
    }, content


TREE_LIMIT = 1024 * 1024
SOURCE_LIMIT = 32 * 1024 * 1024
OUTPUT_LIMIT = 16 * 1024 * 1024


def bounded_command(args, env, seconds, limit):
    deadline = time.monotonic() + seconds
    with subprocess.Popen(args, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, start_new_session=True) as child:
        try:
            with selectors.DefaultSelector() as selector:
                stdout, stderr = bytearray(), bytearray()
                selector.register(child.stdout, selectors.EVENT_READ, stdout)
                selector.register(child.stderr, selectors.EVENT_READ, stderr)
                while selector.get_map():
                    remaining = deadline - time.monotonic()
                    require(remaining > 0, 'Command exceeded its deadline')
                    for stream, _ in selector.select(remaining):
                        chunk = os.read(stream.fd, 65536)
                        if chunk:
                            stream.data.extend(chunk)
                            require(len(stdout) + len(stderr) <= limit, 'Command output exceeded its limit')
                        else:
                            selector.unregister(stream.fileobj)
                code = child.wait(timeout=max(0, deadline - time.monotonic()))
            return code, bytes(stdout), bytes(stderr)
        finally:
            if child.poll() is None:
                try:
                    os.killpg(child.pid, 9)
                except ProcessLookupError:
                    pass


def prepare(work, request, token):
    history = work / 'history'
    source = work / 'candidate'
    source.mkdir(mode=0o755)
    env = {
        'PATH': os.defpath, 'HOME': str(work), 'GIT_CONFIG_NOSYSTEM': '1',
        'GIT_CONFIG_GLOBAL': '/dev/null', 'GIT_TERMINAL_PROMPT': '0',
        'GIT_NO_REPLACE_OBJECTS': '1', 'GIT_TEMPLATE_DIR': str(work / 'empty-template'),
    }
    (work / 'empty-template').mkdir()

    def git(*args, limit=TREE_LIMIT, seconds=15, fetch=False):
        command = ['git', '--no-replace-objects', '--git-dir=' + str(history), *args]
        if fetch:
            command = ['prlimit', '--fsize=67108864:67108864', '--', *command]
        options = env if not fetch else {
            **env, 'GIT_CONFIG_COUNT': '1', 'GIT_CONFIG_KEY_0': 'http.extraHeader',
            'GIT_CONFIG_VALUE_0': 'Authorization: Basic ' +
            base64.b64encode(('x-access-token:' + token).encode()).decode(),
        }
        status, stdout, _ = bounded_command(command, options, seconds, limit)
        require(status == 0, 'Git could not acquire the exact review objects')
        return stdout

    git('init', '--bare', '--quiet')
    git('config', 'core.hooksPath', '/dev/null')
    git('config', 'http.followRedirects', 'false')
    git('config', 'fetch.fsckObjects', 'true')
    git('fetch', '--depth=1', '--no-tags', '--no-write-fetch-head', '--no-auto-gc', '--no-recurse-submodules',
        f'https://github.com/{request["repository"]}.git',
        f'{request["baseRef"]}:refs/review/base',
        f'{request["candidateRef"]}:refs/review/candidate', seconds=90, fetch=True)
    for ref, commit, tree in (
        ('base', 'baseCommit', 'baseTree'), ('candidate', 'candidateCommit', 'candidateTree')
    ):
        require(git('rev-parse', 'refs/review/' + ref).decode().strip() == request[commit]
                and git('rev-parse', 'refs/review/' + ref + '^{tree}').decode().strip() == request[tree],
                'Fetched Git ref does not match the reviewed commit and tree')
    git('update-ref', '--no-deref', 'HEAD', request['candidateCommit'])
    git('read-tree', request['candidateCommit'])
    listing = git('ls-tree', '-r', '-t', '-z', '--long', request['candidateCommit']).split(b'\0')[:-1]
    require(len(listing) <= 2048, 'Candidate exceeds the reference entry limit')
    total = 0
    for entry in listing:
        metadata, raw_path = entry.split(b'\t', 1)
        mode, kind, object_id, size_raw = metadata.split()
        path = raw_path.decode('utf-8', errors='strict')
        parts = path.split('/')
        require(all(part.lower() not in ('', '.', '..', '.git') for part in parts)
                and parts[0] != 'node_modules', 'Candidate contains an unsupported reserved path')
        destination = source.joinpath(*parts)
        if kind == b'tree' and mode == b'040000':
            destination.mkdir(parents=True, exist_ok=True)
            continue
        require(kind == b'blob' and mode in (b'100644', b'100755'),
                'Candidate requires a Git link, symlink, or unsupported Git entry')
        size = int(size_raw)
        total += size
        require(0 <= size and total <= SOURCE_LIMIT, 'Candidate exceeds the reference source limit')
        content = git('cat-file', 'blob', object_id.decode('ascii'), limit=size)
        require(len(content) == size, 'Git blob length mismatch')
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(content)
        destination.chmod(0o755 if mode == b'100755' else 0o644)
    git('config', 'core.bare', 'false')
    return history, source


def observe(request, history, source, policy):
    name = 'bonsai-observation-' + uuid4().hex
    image = request['checkerImage']
    # The protected image is preloaded by the operator. Reject implicit writable
    # image volumes before preparing the single disposable execution boundary.
    code, volumes, _ = bounded_command(
        ['docker', 'image', 'inspect', '--format', '{{json .Config.Volumes}}', image], None, 15, 4096
    )
    require(code == 0 and json.loads(volumes) in (None, {}), 'Load the pinned image without declared volumes')
    command = [
        'docker', 'run', '--name', name, '--rm', '--pull=never', '--platform=linux/amd64',
        '--init', '--network=none', '--cap-drop=ALL', '--security-opt=no-new-privileges',
        '--read-only', '--user=65532:65532', '--cpus=2', '--memory=3g', '--memory-swap=3g',
        '--pids-limit=256', '--shm-size=32m', '--ulimit', 'core=0:0', '--log-driver=none',
        '--no-healthcheck', '--tmpfs', '/tmp:rw,nosuid,nodev,size=256m,mode=1777',
        '--tmpfs', '/workspace:rw,nosuid,nodev,size=128m,mode=1777',
        '--mount', f'type=bind,src={source},dst=/input,readonly,bind-recursive=disabled',
        '--mount', f'type=bind,src={history},dst=/history,readonly,bind-recursive=disabled',
        '--mount', f'type=bind,src={policy},dst=/reviewed.json,readonly,bind-recursive=disabled',
        '--workdir', '/opt/bonsai', '--entrypoint', '/bin/sh', image, '-eu', '-c',
        'umask 022; cp -R /input/. /workspace/; '
        'exec /usr/bin/env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp TMPDIR=/tmp CI=true '
        'GIT_DIR=/history GIT_WORK_TREE=/workspace GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null '
        'GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0=/history '
        'GIT_CONFIG_KEY_1=safe.directory GIT_CONFIG_VALUE_1=/workspace '
        'GIT_NO_REPLACE_OBJECTS=1 /usr/local/bin/bun --no-env-file --no-install '
        '/opt/bonsai/src/cli.ts check --root /workspace --policy /reviewed.json '
        '--intent-base "$1" --json --no-input --no-color --no-report ${2:+--serial}',
        'bonsai-observation', request['baseCommit'],
        'serial' if request['profile'] == 'in-process-v1' else '',
    ]
    try:
        return bounded_command(command, None, 180, OUTPUT_LIMIT)
    finally:
        subprocess.run(['docker', 'rm', '-f', name], stdin=subprocess.DEVNULL,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15, check=False)


def interrupt_observation(_signal, _frame):
    raise InterruptedError('Observation interrupted')


def observe_candidate(output):
    signal.signal(signal.SIGTERM, interrupt_observation)
    os.umask(0o022)
    output.mkdir(mode=0o700)
    event = json.loads(read_bounded(os.environ['GITHUB_EVENT_PATH'], 4 * 1024 * 1024))
    token = os.environ.pop('BONSAI_READ_TOKEN')
    request, policy_bytes = resolve_request(event, os.environ['GITHUB_EVENT_NAME'],
                                            os.environ['GITHUB_SHA'], token)
    (output / 'request.json').write_bytes(encode(request))
    with TemporaryDirectory(prefix='bonsai-observation-') as directory:
        require(',' not in directory, 'Choose a temporary directory without commas')
        work = Path(directory)
        history, source = prepare(work, request, token)
        policy = work / 'policy.json'
        policy.write_bytes(policy_bytes)
        code, stdout, stderr = observe(request, history, source, policy)
    (output / 'stdout.log').write_bytes(stdout)
    (output / 'stderr.log').write_bytes(stderr)
    (output / 'observation.json').write_bytes(encode({
        'schema': 'bonsai-github-observation-v1', 'containerExit': code,
        'request': request, 'authority': 'observational',
    }))


CHECK_NAME = 'Bonsai trusted admission'
RECEIPT_FIELDS = {'schema', 'qualification', 'attempt', 'requestSha256', 'issuedAt', 'verdict'}
CONCLUSIONS = {'pass': 'success', 'reject': 'failure', 'incomplete': 'failure'}
REPORT_EXITS = {'pass': 0, 'reject': 1, 'incomplete': 2}
SHA256 = re.compile(r'[0-9a-f]{64}')
ROOT_REPORT_LIMIT = 32 * 1024 * 1024


def attempt_identity():
    qualification = os.environ['BONSAI_QUALIFICATION_ID']
    attempt = os.environ['BONSAI_ATTEMPT_ID']
    require(re.fullmatch(r'[A-Za-z0-9._-]{1,80}', qualification)
            and re.fullmatch(r'[A-Za-z0-9._-]{1,80}', attempt), 'Invalid qualification or attempt ID')
    return qualification, attempt


def live_request():
    event = json.loads(read_bounded(os.environ['GITHUB_EVENT_PATH'], API_LIMIT))
    return resolve_request(event, os.environ['GITHUB_EVENT_NAME'], os.environ['GITHUB_SHA'],
                           os.environ['BONSAI_READ_TOKEN'])


def attempt_db(path, create=False):
    os.umask(0o077)
    mode = 'rwc' if create else 'rw'
    db = sqlite3.connect(path.resolve().as_uri() + '?mode=' + mode, uri=True)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA synchronous=FULL')
    return db


def register_attempt(args):
    qualification, attempt = attempt_identity()
    request, policy = live_request()
    raw = encode(request)
    subject = request['repositoryId'], request['candidateCommit']
    with closing(attempt_db(args.state, create=True)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('''CREATE TABLE IF NOT EXISTS attempts (
            attempt TEXT PRIMARY KEY, qualification TEXT NOT NULL, repository_id INTEGER NOT NULL,
            commit_sha TEXT NOT NULL, request BLOB NOT NULL,
            state TEXT NOT NULL CHECK(state IN ('current', 'superseded', 'pending', 'published')),
            receipt_sha TEXT, app_id INTEGER, check_body BLOB, check_id INTEGER
        )''')
        db.execute('''CREATE UNIQUE INDEX IF NOT EXISTS live_subject
                      ON attempts(repository_id, commit_sha) WHERE state != 'superseded' ''')
        previous = db.execute('SELECT * FROM attempts WHERE attempt = ?', (attempt,)).fetchone()
        if previous is None:
            delivery = db.execute("SELECT state FROM attempts WHERE repository_id = ? AND commit_sha = ? "
                                  "AND state IN ('pending', 'published')", subject).fetchone()
            require(delivery is None, 'This commit already has a pending or published check')
            db.execute("UPDATE attempts SET state = 'superseded' "
                       "WHERE repository_id = ? AND commit_sha = ? AND state = 'current'", subject)
            db.execute('''INSERT INTO attempts (attempt, qualification, repository_id, commit_sha, request, state)
                          VALUES (?, ?, ?, ?, ?, 'current')''', (attempt, qualification, *subject, raw))
        else:
            require(previous['qualification'] == qualification and previous['request'] == raw
                    and previous['state'] == 'current', 'Attempt ID is already bound or closed')
    args.output.mkdir(mode=0o700)
    (args.output / 'request.json').write_bytes(raw)
    (args.output / 'policy.json').write_bytes(policy)


def confirmed_check(result, body, app_id):
    require(result['app']['id'] == app_id and result['name'] == body['name']
            and result['head_sha'] == body['head_sha'] and result['external_id'] == body['external_id']
            and result['status'] == body['status'] and result['conclusion'] == body['conclusion']
            and result['output']['title'] == body['output']['title']
            and result['output']['summary'] == body['output']['summary']
            and type(result['id']) is int and result['id'] > 0,
            'GitHub response did not confirm the requested check')
    return result['id']


def save_delivery(db, attempt, check_id):
    with db:
        result = db.execute("UPDATE attempts SET state = 'published', check_id = ? "
                            "WHERE attempt = ? AND (state = 'pending' OR check_id = ?)",
                            (check_id, attempt, check_id))
        require(result.rowcount == 1, 'Stored check ID conflicts with GitHub delivery')


def submit_check(path, qualification, attempt, request, receipt_sha, body, app_id, token):
    with closing(attempt_db(path)) as db:
        with db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT * FROM attempts WHERE attempt = ?', (attempt,)).fetchone()
            require(row is not None and row['qualification'] == qualification
                    and row['request'] == encode(request), 'Register this exact attempt before submission')
            if row['state'] == 'published':
                require(row['receipt_sha'] == receipt_sha and row['app_id'] == app_id
                        and row['check_body'] == encode(body),
                        'Attempt is already bound to another receipt or check')
                return row['check_id']
            require(row['state'] == 'current', 'Attempt is superseded or requires delivery reconciliation')
            db.execute("UPDATE attempts SET state = 'pending', receipt_sha = ?, app_id = ?, check_body = ? "
                       'WHERE attempt = ?', (receipt_sha, app_id, encode(body), attempt))
        result = api(f"/repos/{request['repository']}/check-runs", token, body)
        check_id = confirmed_check(result, body, app_id)
        save_delivery(db, attempt, check_id)
        return check_id


def reconcile_delivery(args):
    qualification, attempt = attempt_identity()
    with closing(attempt_db(args.state)) as db:
        row = db.execute('SELECT * FROM attempts WHERE attempt = ?', (attempt,)).fetchone()
        require(row is not None and row['qualification'] == qualification
                and row['state'] in ('pending', 'published'), 'Attempt has no submitted check to reconcile')
        request, body = json.loads(row['request']), json.loads(row['check_body'])
        app_id = int(os.environ['BONSAI_PUBLISH_APP_ID'])
        require(app_id == row['app_id'] and request['repository'] == os.environ['BONSAI_REPOSITORY']
                and request['repositoryId'] == int(os.environ['BONSAI_REPOSITORY_ID']),
                'Deployment does not match the stored check')
        repo = '/repos/' + request['repository']
        token = os.environ['BONSAI_READ_TOKEN']
        if row['state'] == 'published':
            result = api(f"{repo}/check-runs/{row['check_id']}", token)
        else:
            name = quote(CHECK_NAME, safe='')
            query = f'app_id={app_id}&check_name={name}&filter=all&per_page=100'
            listing = api(f"{repo}/commits/{request['candidateCommit']}/check-runs?{query}", token)
            require(listing['total_count'] == len(listing['check_runs']), 'Check listing exceeds the reconciliation limit')
            matches = [check for check in listing['check_runs'] if check['external_id'] == body['external_id']]
            require(len(matches) == 1, 'Check delivery remains unresolved')
            result = matches[0]
        check_id = confirmed_check(result, body, app_id)
        save_delivery(db, attempt, check_id)
    print(encode({'checkId': check_id, 'request': request}).decode())


def bound_root_report(path, binding, issued_at, profile, subject):
    raw = read_bounded(path, ROOT_REPORT_LIMIT)
    require(set(binding) == {'sha256', 'exitCode', 'completedAt'}
            and binding['sha256'] == digest(raw)
            and type(binding['completedAt']) is int
            and issued_at - 300 <= binding['completedAt'] <= issued_at,
            f'{subject} full report digest or completion time does not match the fresh receipt')
    report = json.loads(raw)
    decision, snapshot = report['decision'], report['snapshot']
    verdict = decision['status']
    require(type(binding['exitCode']) is int and binding['exitCode'] == REPORT_EXITS[verdict],
            f'{subject} checker exit disagrees with the full report')
    require(verdict != 'incomplete', f'{subject} root check is incomplete')

    identity = snapshot['identity']
    evidence = snapshot['evidence']
    require(snapshot['schema'] == 'bonsai-snapshot-v1' and snapshot['analysis']['status'] == 'complete'
            and snapshot['source']['problems'] == [] and snapshot['contracts']['problems'] == []
            and snapshot['unrooted'] == [] and snapshot['verification']['profile'] == profile
            and identity['schema'] == 'bonsai-execution-v1'
            and all(SHA256.fullmatch(value) for value in (
                snapshot['fingerprint'], identity['checker']['digest'],
                identity['compiler']['digest'], identity['runtime']['options'],
            )), f'{subject} root analysis, ancestry, or execution identity is incomplete')
    required = [check['id'] for check in snapshot['contracts']['checks']]
    observed = [check['id'] for check in evidence['checks'] if check['status'] == 'passed']
    require(evidence['schema'] == 'bonsai-evidence-v2' and evidence['complete'] is True
            and evidence['profile'] == profile and evidence['identity'] == identity
            and evidence['fingerprint'] == snapshot['fingerprint']
            and required and all(isinstance(check, str) and check for check in required)
            and len(required) == len(set(required)) == len(evidence['checks'])
            and sorted(required) == sorted(observed), f'{subject} root observations are incomplete or mismatched')
    intent = snapshot.get('intent', {})
    require(intent.get('mode') != 'enforce' or (intent['problems'] == [] and intent['violations'] == []),
            f'{subject} does not meet the reviewed intent plan')
    runners = [(runner['id'], runner['adapter']) for runner in snapshot.get('runners', [])]
    results = snapshot.get('runnerEvidence', [])
    require(len(runners) == len({runner_id for runner_id, _ in runners}) == len(results)
            and sorted(runners) == sorted((result['id'], result['adapter']) for result in results)
            and all(result['schema'] == 'bonsai-runner-evidence-v1' and result['status'] == 'passed'
                    and result['complete'] is True and result['identity'] == identity
                    and result['fingerprint'] == snapshot['fingerprint'] for result in results),
            f'{subject} supporting verification is incomplete or mismatched')

    inventory, measurement = snapshot['retainedInventory'], decision['retainedMeasurement']
    basis = {field: inventory[field] for field in ('scope', 'policy', 'budgetPolicy', 'replayBasis')}
    model = measurement['model']
    require(inventory['schema'] == 'retained-inventory-v2'
            and all(SHA256.fullmatch(value) for value in basis.values())
            and measurement['schema'] == 'retained-measurement-v1'
            and model in ('raw-v1', 'weighted-v1', 'weighted-v2'),
            f'{subject} has no comparable retained measurement')
    charged = measurement['units']
    raw_tokens, ceiling, gap = (decision[field] for field in ('retained', 'ceiling', 'requiredReduction'))
    require(all(type(value) is int and 0 <= value <= (1 << 53) - 1
                for value in (charged, raw_tokens, ceiling, gap))
            and raw_tokens == measurement['rawTokens'] and gap == max(0, charged - ceiling),
            f'{subject} retained charge, ceiling, and required reduction disagree')
    if model == 'raw-v1':
        require(charged == raw_tokens and 'allowanceUnit' not in decision and 'retainedCost' not in decision,
                f'{subject} raw charge does not match the checker decision')
        overage = f'Retained size exceeds ceiling by {gap} tokens'
    else:
        require(decision['allowanceUnit'] == 'cost-units' and decision['retainedCost']['model'] == model
                and decision['retainedCost']['units'] == charged,
                f'{subject} weighted charge does not match the checker decision')
        overage = f'Retained cost exceeds ceiling by {gap} cost units'
    require((verdict == 'pass' and gap == 0 and decision['violations'] == [])
            or (verdict == 'reject' and gap > 0 and decision['violations'] == [overage]),
            f'{subject} has a blocker other than retained size')
    return (basis, identity, model), {'verdict': verdict, 'charge': charged, 'ceiling': ceiling, 'gap': gap}


def root_integration(args, receipt, request):
    config_sha = os.environ.get('BONSAI_ROOT_TRANSITION_SHA256', '')
    if not SHA256.fullmatch(config_sha) or 'rootTransition' not in receipt:
        return {'status': 'unqualified', 'reason': 'Protected root condition and qualified full-report receipt are required'}
    if not (args.root_transition and args.base_report and args.candidate_report):
        return {'status': 'blocked', 'reason': 'Provide the reviewed root condition and both full reports'}
    try:
        require(request['repository'] == 'jiggy/bonsai' and request['baseRef'] == 'refs/heads/main',
                'Root transition applies only to jiggy/bonsai main')
        raw = read_bounded(args.root_transition, 4096)
        signed = receipt['rootTransition']
        require(set(signed) == {'configurationSha256', 'open', 'base', 'candidate'}
                and config_sha == digest(raw) == signed['configurationSha256'],
                'Root condition does not match the protected configuration and receipt')
        condition = json.loads(raw)
        require(set(condition) == {'schema', 'owner', 'expiresAt', 'policySha256'}
                and condition['schema'] == 'bonsai-root-transition-v1'
                and isinstance(condition['owner'], str) and 0 < len(condition['owner'].strip()) <= 80
                and condition['policySha256'] == request['policySha256'],
                'Root condition needs an accountable owner and the reviewed policy digest')
        require(signed['open'] is True and type(condition['expiresAt']) is int
                and time.time() < condition['expiresAt'], 'Root condition is closed or expired')
        base_basis, base = bound_root_report(args.base_report, signed['base'], receipt['issuedAt'],
                                            request['profile'], 'Integrated base')
        candidate_basis, candidate = bound_root_report(args.candidate_report, signed['candidate'],
                                                       receipt['issuedAt'], request['profile'], 'Candidate')
        require(candidate['verdict'] == receipt['verdict'], 'Candidate verdict disagrees with the full report')
        require(base['verdict'] == candidate['verdict'] == 'reject',
                'Root non-growth requires two size-only rejections')
        require(base_basis == candidate_basis, 'Latest base and candidate retained measurements are incomparable')
    except (AttributeError, KeyError, TypeError) as error:
        return {'status': 'blocked', 'reason': f'Malformed root condition or full report: {error}'}
    except (OSError, ValueError) as error:
        return {'status': 'blocked', 'reason': str(error)}

    eligible = candidate['charge'] <= base['charge'] and candidate['gap'] <= base['gap']
    return {
        'status': 'eligible' if eligible else 'blocked',
        'reason': ('Retained charge and gap did not grow' if eligible else 'Retained charge or gap grew'),
        'base': base, 'candidate': candidate, 'model': base_basis[2],
        'owner': condition['owner'], 'expiresAt': condition['expiresAt'],
    }


def publish(args):
    qualification, attempt = attempt_identity()
    payload = read_bounded(args.receipt, 4096)
    signature = read_bounded(args.signature, 64)
    require(len(signature) == 64, 'Expected a raw Ed25519 receipt signature')
    key = read_bounded(args.verifier_key, 4096)
    pem = re.fullmatch(rb'-----BEGIN PUBLIC KEY-----\r?\n([A-Za-z0-9+/=\r\n]+)-----END PUBLIC KEY-----\s*', key)
    require(pem is not None, 'Expected an Ed25519 public key in PEM format')
    der = base64.b64decode(b''.join(pem[1].splitlines()), validate=True)
    require(len(der) == 44 and der.startswith(bytes.fromhex('302a300506032b6570032100')),
            'Expected an Ed25519 public key')
    with TemporaryDirectory(prefix='bonsai-publisher-') as directory:
        receipt_path = Path(directory) / 'receipt.json'
        signature_path = Path(directory) / 'receipt.sig'
        key_path = Path(directory) / 'verifier.pem'
        receipt_path.write_bytes(payload)
        signature_path.write_bytes(signature)
        key_path.write_bytes(key)
        result = subprocess.run(['openssl', 'pkeyutl', '-verify', '-pubin', '-rawin',
                                 '-inkey', str(key_path), '-in', str(receipt_path),
                                 '-sigfile', str(signature_path)],
                                env={'PATH': os.defpath}, capture_output=True, timeout=10, check=False)
    require(result.returncode == 0, 'Receipt signature did not verify')
    receipt = json.loads(payload)
    require(isinstance(receipt, dict) and encode(receipt) == payload
            and ((set(receipt) == RECEIPT_FIELDS and receipt['schema'] == 'bonsai-github-qualified-verdict-v1')
                 or (set(receipt) == RECEIPT_FIELDS | {'rootTransition'}
                     and receipt['schema'] == 'bonsai-github-qualified-root-v1'))
            and receipt['qualification'] == qualification and receipt['attempt'] == attempt
            and type(receipt['issuedAt']) is int and receipt['verdict'] in CONCLUSIONS,
            'Receipt does not match the reviewed qualification and attempt')
    request, _ = live_request()
    request_sha = digest(encode(request))
    require(receipt['requestSha256'] == request_sha and 0 <= time.time() - receipt['issuedAt'] <= 300,
            'Receipt is stale or for a different GitHub tree, policy, checker, or profile')
    transition_requested = bool(args.root_transition or args.base_report or args.candidate_report
                                or 'rootTransition' in receipt)
    integration = root_integration(args, receipt, request) if transition_requested else None
    if integration is not None and integration['status'] == 'eligible':
        current, _ = live_request()
        require(current == request and 0 <= time.time() - receipt['issuedAt'] <= 300
                and time.time() < integration['expiresAt'], 'Root review or condition expired before delivery')
    body = {
        'name': CHECK_NAME, 'head_sha': request['candidateCommit'], 'status': 'completed',
        'conclusion': CONCLUSIONS[receipt['verdict']], 'external_id': f'{attempt}:{request_sha}',
        'output': {
            'title': 'Bonsai ' + receipt['verdict'],
            'summary': f"Tree `{request['candidateTree']}` · reviewed base `{request['baseCommit']}`",
        },
    }
    details = {'integration': integration} if integration is not None else {}
    if integration is not None:
        body['output']['summary'] += f"\n\nRoot integration {integration['status']}."
        if integration['status'] == 'eligible':
            body['output']['summary'] += ' Retained charge and gap did not grow.'
    if not args.submit:
        print(encode({'mode': 'preview', 'request': request, 'check': body, **details}).decode())
        return
    require(os.environ.get('BONSAI_PUBLISH_MODE') == 'qualified', 'Publisher is in preview mode')
    require(args.state is not None, 'Provide the protected attempt database with --state')
    app_id = int(os.environ['BONSAI_PUBLISH_APP_ID'])
    require(app_id > 0, 'Pin the expected publisher App ID')
    require(0 <= time.time() - receipt['issuedAt'] <= 300, 'Receipt expired before delivery')
    check_id = submit_check(args.state, qualification, attempt, request, digest(payload), body, app_id,
                            os.environ['BONSAI_PUBLISH_TOKEN'])
    print(encode({'checkId': check_id, 'request': request, **details}).decode())


def publisher_cli(argv):
    parser = argparse.ArgumentParser(
        description='Validate a qualified executor receipt before publishing an exact-tree check.'
    )
    parser.add_argument('--receipt', required=True)
    parser.add_argument('--signature', required=True)
    parser.add_argument('--verifier-key', required=True)
    parser.add_argument('--root-transition', type=Path, help='reviewed root condition pinned by the publisher')
    parser.add_argument('--base-report', type=Path, help='full report from the latest integrated root tree')
    parser.add_argument('--candidate-report', type=Path, help='full report from the exact combined root tree')
    parser.add_argument('--state', type=Path, help='protected attempt database for submission')
    parser.add_argument('--submit', action='store_true')
    args = parser.parse_args(argv)
    try:
        publish(args)
    except (AttributeError, KeyError, OSError, TypeError, ValueError, subprocess.TimeoutExpired) as error:
        if not (args.root_transition or args.base_report or args.candidate_report):
            raise
        reason = f'Protected publisher input unavailable: {error}' if isinstance(error, KeyError) else str(error)
        print(encode({'integration': {'status': 'unqualified', 'reason': reason}}).decode(), file=sys.stderr)
        raise SystemExit(1) from None


def controller_cli(command, argv):
    parser = argparse.ArgumentParser(prog=command)
    parser.add_argument('--state', type=Path, required=True, help='protected persistent SQLite database')
    if command == 'register':
        parser.add_argument('--output', type=Path, required=True, help='new directory for request and policy bytes')
        register_attempt(parser.parse_args(argv))
    else:
        reconcile_delivery(parser.parse_args(argv))


if sys.argv[1:2] == ["observe"] and len(sys.argv) == 3:
    observe_candidate(Path(sys.argv[2]))
elif sys.argv[1:2] == ["publish"]:
    publisher_cli(sys.argv[2:])
elif sys.argv[1:2] in (['register'], ['reconcile']):
    controller_cli(sys.argv[1], sys.argv[2:])
else:
    raise SystemExit("Use observe OUTPUT, register --help, publish --help, or reconcile --help.")
PY
