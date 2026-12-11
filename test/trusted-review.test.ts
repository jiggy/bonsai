import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { runCli } from './cli.ts'
import { createProject } from './project.ts'

test('protected review binds the live GitHub subject and fresh full reports without granting admission', (t) => {
  const { root, dispose } = createProject(
    {
      'order.feature':
        'Feature: Read an order\nScenario: Read status\n When I invoke "order" with {}\n Then response "status" equals "ready"\n',
      'orders.py': 'def order(request):\n    return {"status": "ready"}\n',
      'bindings.py': 'from orders import order\nactions = {"order": order}\n',
      'README.md': '# Orders\nRead a pending order.\n',
    },
    { bootstrap: 1, hardLimit: 1 },
  )
  t.after(dispose)
  const configPath = join(root, 'bonsai.json')
  const config = JSON.parse(readFileSync(configPath, 'utf8'))
  config.bindings = 'bindings.py'
  writeFileSync(configPath, JSON.stringify(config))
  for (const name of ['base', 'candidate']) {
    if (name === 'candidate') writeFileSync(join(root, 'README.md'), '# Orders\n')
    const result = runCli(['check', '--root', root, '--json', '--no-report'])
    assert.equal(result.status, 1, result.stderr || result.stdout)
    writeFileSync(join(root, name + '.json'), result.stdout)
  }

  const wrapper = readFileSync(
    new URL('../.github/trusted-review/reference.sh', import.meta.url),
    'utf8',
  )
  const module = wrapper.split("<<'PY'\n")[1]!.split('\nif sys.argv[1:2]')[0]
  const probe = `
work = Path(sys.argv[1])
base, head, merge, before, after = [letter * 40 for letter in 'abcde']
repository, repo_id = 'jiggy/bonsai', 5
policy = (work / 'bonsai.json').read_bytes()
blob = hashlib.sha1(f'blob {len(policy)}\\0'.encode() + policy).hexdigest()
os.environ.update(BONSAI_REPOSITORY=repository, BONSAI_REPOSITORY_ID=str(repo_id),
                  BONSAI_BASE_BRANCH='main', BONSAI_PROFILE='isolated-scenarios-v1',
                  BONSAI_CHECKER_IMAGE='checker@sha256:' + 'f' * 64)
pr = {'number': 7, 'head': {'sha': head}, 'base': {'sha': base, 'ref': 'main', 'repo': {'id': repo_id}}}
event = {'action': 'synchronize', 'number': 7, 'pull_request': pr,
         'repository': {'id': repo_id, 'full_name': repository}}
responses = {
    '/pulls/7': {**pr, 'state': 'open', 'mergeable': True, 'merge_commit_sha': merge},
    '/git/ref/heads/main': {'ref': 'refs/heads/main', 'object': {'type': 'commit', 'sha': base}},
    '/git/commits/' + base: {'sha': base, 'tree': {'sha': before}},
    '/git/commits/' + merge: {'sha': merge, 'tree': {'sha': after}, 'parents': [{'sha': base}, {'sha': head}]},
    '/git/trees/' + before: {'sha': before, 'truncated': False, 'tree': [
        {'path': 'bonsai.json', 'mode': '100644', 'type': 'blob', 'sha': blob, 'size': len(policy)}]},
    '/git/blobs/' + blob: {'size': len(policy), 'sha': blob, 'encoding': 'base64',
                           'content': base64.b64encode(policy).decode()},
}
api = lambda path, _token: responses[path.removeprefix('/repos/' + repository)]
request, reviewed = resolve_request(event, 'pull_request', merge, 'fixture-token')
assert reviewed == policy and request['candidateCommit'] == merge and request['candidateTree'] == after
assert request['baseCommit'] == base and request['policySha256'] == digest(policy)
responses['/pulls/7']['merge_commit_sha'] = head
try:
    resolve_request(event, 'pull_request', merge, 'fixture-token')
except ValueError as error:
    assert 'merge candidate' in str(error)
else:
    raise AssertionError('The observer resolved a moved merge ref')

issued = int(time.time())
condition = encode({'schema': 'bonsai-root-transition-v1', 'owner': 'Fixture maintainer',
                    'expiresAt': issued + 3600, 'policySha256': request['policySha256']})
args = argparse.Namespace(root_transition=work / 'condition.json', base_report=work / 'base.json',
                          candidate_report=work / 'candidate.json')
args.root_transition.write_bytes(condition)
os.environ['BONSAI_ROOT_TRANSITION_SHA256'] = digest(condition)
def binding(path):
    return {'sha256': digest(path.read_bytes()), 'completedAt': issued, 'exitCode': 1}
transition = {'configurationSha256': digest(condition), 'open': True,
              'base': binding(args.base_report), 'candidate': binding(args.candidate_report)}
receipt = {'issuedAt': issued, 'verdict': 'reject', 'rootTransition': transition}
result = root_integration(args, receipt, request)
assert result['status'] == 'eligible', result
assert result['candidate']['verdict'] == 'reject' and CONCLUSIONS[receipt['verdict']] == 'failure'
assert result['candidate']['charge'] < result['base']['charge']
transition['base'], transition['candidate'] = transition['candidate'], transition['base']
assert root_integration(args, receipt, request)['status'] == 'blocked'
transition['candidate'] = binding(args.candidate_report)
transition['base'] = binding(args.base_report)
transition['candidate']['completedAt'] = issued - 301
assert root_integration(args, receipt, request)['status'] == 'blocked'
assert root_integration(args, {'issuedAt': issued, 'verdict': 'reject'}, request)['status'] == 'unqualified'
`
  const result = spawnSync('python3', ['-I', '-B', '-c', module + probe, root], {
    encoding: 'utf8',
    timeout: 5000,
  })
  assert.equal(result.status, 0, result.stderr || String(result.error))
})
