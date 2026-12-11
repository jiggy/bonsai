# Trusted GitHub review reference

Start in observation mode. The [observer template](../.github/trusted-review/observer.yml)
and [reference adapter](../.github/trusted-review/reference.sh) are opt-in
deployment material. The [reusable Action](github-action.md) retains its existing
interface and strict candidate CI verdict.

## Review the scope change

From the candidate checkout, use the same profile as the protected check:

```sh
bonsai explain --scope-plan isolated --intent-base origin/main --json
```

Choose `serial` for ordered verification. Select the reviewed base explicitly.
The JSON supplies the resolved base commit and exact comparison. Exit 2 means
the inputs are incomplete. A completed review has no approval authority.

Read the exact compiled before and after plans in the selected execution profile.
For each added or removed occurrence, review the commitment links, ordered action
inputs, selectors, and expected values. In an outline, each expanded row is an
occurrence. Field order, concrete values, and repeated actions or observations can matter.
Identical duplicates still need matching approval entries. In the serial profile,
also review the relative order of shared occurrences and the positions of added
and removed ones. Isolated scenarios keep their step order and can change file or
scenario order without requiring new fingerprints. Renamed prose and relocated
scenarios keep their existing fingerprints when the executable plan stays the same.

Review changes to the protected policy alongside the plan, including commitment
states, obligations, job links, inventory, exclusions, allowance rules, and runner
requirements. Match each new action–observation pair to a legitimate product
promise. More examples can strengthen the evidence without increasing the
allowance. Use the complete reviewed replacement plan in the existing
[protected transition](adoption.md#authorize-product-scope). A diff is review
material. The checker still needs complete passing evidence across every authored
observation and the full retained inventory.

## Pin the observer

Keep the workflow definition, repository name and numeric ID, allowed base
branch, full reference commit, checker image digest, and verification profile
under independent maintainer control. Use a disposable Linux x64 GitHub-hosted
runner with a read-only token. The template supplies no publisher credential and
never checks out candidate code as workflow source. Leave its job observational.

The [Dockerfile](../.github/trusted-review/Dockerfile) expects a separately
reviewed amd64 base image with Git, POSIX shell and coreutils, and Bun 1.4.4 at
`/usr/local/bin/bun`. Build from the reviewed Bonsai source commit under the
[applicable license](github-action.md#licensing). Use the base image's digest,
install the checker's frozen production dependencies without scripts, and pin the
resulting platform-specific image digest in the template. The image must contain
the checker source at `/opt/bonsai/src/cli.ts`, its native dependencies, and any
separately approved offline tooling the protected policy requires. Preserve the
image, source commit, lockfile, and base digest in your deployment record.
The observer uses a local Docker daemon and a preloaded image, including a public
digest pull in the template. It expects Python 3, Git, and `prlimit` on the host.
This repository supplies the Dockerfile and workflow template for an operator's
own build and qualification.

The resolver reads the authenticated GitHub Actions event and consults GitHub
again. A PR must match its open test merge commit and exact base and PR-head
parents. A merge group must match its live queue ref and descend from the event's
base. Both require the current tip of the configured protected base branch. The
base commit and tree identify a regular `bonsai.json` blob. Its exact bytes supply
inventory, intent, policy, and supporting runner requirements. The adapter binds
the candidate commit and tree, base, policy SHA-256, image digest, and selected
profile in one request. A missing merge candidate or a moving ref requires a
fresh event. A fresh base needs fresh evidence. [GitHub event SHA and ref semantics](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) · [Test merge commit semantics](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request)

The observer fetches both refs once, checks their commits and trees, and writes
regular tracked files from raw Git blobs. Candidate checkout filters and package
installation hooks never run on the host. This slice accepts UTF-8 paths, up to
2,048 tree entries and 32 MiB of file contents. Git links and symlinks are outside
its supported projection. Keep Git fetches and all local artifacts on disposable
host storage. The container runs unprivileged with a read-only image, history,
policy, and candidate input, no network or host credential mount, and limited
CPU, memory, processes, output, and scratch storage. The candidate runs in the
scratch copy, which supports writable runner report locations under reviewed
inventory rules. Each run has an outer wall deadline and container cleanup on
exit. The sample image installs checker dependencies. Pre-provision any required
application toolchain and dependencies independently for your deployment. A
missing runner, dependency, or report leaves the observation unsuccessful.
[Docker execution controls](https://docs.docker.com/reference/cli/docker/container/run/)

`reference.sh observe OUTPUT` saves `request.json`, `observation.json`, and
bounded raw stdout and stderr. The observation records the actual subprocess
exit. It carries `authority: observational` because the checker and application
run under the same container identity. The template uploads only request and
observation metadata. Treat raw output as candidate-influenced diagnostic data.

## Separate the exact-tree publisher

Run the publisher on its own protected controller without a candidate checkout,
artifact extraction, or candidate commands. Feed it the original authenticated
event and SHA, the same protected deployment settings, a protected Ed25519 public
key, and a fresh verdict from a qualified attestation service. The reference
uses Python 3 with SQLite and OpenSSL 3. Keep the signer
private key outside both the executor's candidate boundary and the publisher.
The observer has no signing path.

After authenticating a delivery, assign a unique `BONSAI_ATTEMPT_ID` under the
protected `BONSAI_QUALIFICATION_ID`. Persist the registration before giving the
canonical request and exact protected policy bytes to the independent verifier.
Use one persistent database on the controller's local filesystem and grant its
directory only to that controller.

```sh
bash .github/trusted-review/reference.sh register \
  --state /var/lib/bonsai-review/attempts.sqlite3 --output /var/lib/bonsai-review/request-123
```

Registration re-resolves the exact PR test merge or merge-group candidate and
writes `request.json` and `policy.json` to a new directory. Before submission
starts, a new attempt ID can supersede an attempt for the same candidate commit.
The verifier obtains its own copy of the bound Git objects and checks the
commit, tree, policy digest, checker image and profile against the registered
request before allowing candidate execution. Pass the request to its
attestation service through the protected control path.

The service signs the exact UTF-8 bytes of the canonical receipt. Use sorted
object keys, compact JSON separators, escaped non-ASCII, and no final newline.
`requestSha256` hashes `request.json` in the same encoding. The receipt fields
are `schema` (`bonsai-github-qualified-verdict-v1`), `qualification`, `attempt`,
`requestSha256`, `issuedAt` (integer UTC epoch seconds), and `verdict` (`pass`,
`reject`, or `incomplete`). `BONSAI_QUALIFICATION_ID` and `BONSAI_ATTEMPT_ID`
come from the protected controller. The service must derive the verdict from
validated checker and evidence results for that exact request. It can sign a
pass only after complete evidence and acceptance under the reviewed policy.

```sh
bash .github/trusted-review/reference.sh publish \
  --receipt verdict.json --signature verdict.sig --verifier-key verifier.pem
```

This command previews the request. It verifies the signature, re-resolves the
current GitHub subject, and requires a matching receipt issued within five
minutes. Actual submission requires `--submit`, a protected
`BONSAI_PUBLISH_MODE=qualified` setting, the expected `BONSAI_PUBLISH_APP_ID`, and
a `BONSAI_PUBLISH_TOKEN` for that dedicated GitHub App. Give that token only to
the publisher. Pass `--state` with the database used to register the attempt.
The adapter records the exact payload durably before posting
`Bonsai trusted admission` to the exact candidate
commit, records the tree in the output, and returns the GitHub check ID. Rejection
and incomplete verdicts produce failing checks. A new submission requires a
matching, fresh, signed receipt. A changed ref after publication needs a new
check on its new commit. [GitHub Check Runs API](https://docs.github.com/en/rest/checks/runs#create-a-check-run)

If delivery is interrupted, reconcile against the expected App, commit, and
stored payload with the controller's read token and Checks read permission.
This works after the verdict's signing window expires or the candidate ref
moves, because it only verifies an earlier delivery.

```sh
bash .github/trusted-review/reference.sh reconcile \
  --state /var/lib/bonsai-review/attempts.sqlite3
```

A confirmed check saves and returns its original ID. An absent, duplicate or
mismatched check leaves delivery unresolved. Keep the stored attempt and
investigate the outcome. Repeating reconciliation is read-only at GitHub.
For a confirmed check, repeating submission with the same still-fresh receipt
and exact payload returns the stored ID without another GitHub write.

Once the controller records a pending submission for a repository and candidate
commit, it refuses new registrations for that pair. This includes uncertain
delivery where the check is absent from the listing, and confirmed delivery
of any verdict, including `incomplete`. Reconciliation confirms the original
delivery and leaves the attempt closed to new verification. To use the current
reference for a fresh submission after that point, wait for an authenticated
event with a different current candidate SHA. A different event, another
attempt ID, or a protected deployment change on the same SHA leaves the stored
submission in force.

GitHub rerequest resets the check suite and leaves the check run unchanged. An
existing success can still satisfy a required context on the same SHA. Keep this
reference out of required repository rules where that SHA needs fresh admission
after a submission. [Rerequest a check run](https://docs.github.com/en/rest/checks/runs?apiVersion=2022-11-28#rerequest-a-check-run) · [Required status check semantics](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## Review a Bonsai root transition

This opt-in review applies to `jiggy/bonsai` with `main` as the base. Its
target is the single sustainable ceiling calculated by the protected policy.
First qualify the independent verifier and durable controller described below.
After maintainer approval, the controller pins the SHA-256 of a reviewed
condition in `BONSAI_ROOT_TRANSITION_SHA256`. Keep the condition and digest
under independent control. The condition has four fields.

| Field | Value |
| --- | --- |
| `schema` | `bonsai-root-transition-v1` |
| `owner` | Accountable maintainer |
| `expiresAt` | Expiry in integer UTC epoch seconds |
| `policySha256` | SHA-256 of the current protected `bonsai.json` blob's bytes |

For each attempt, the verifier uses the resolved request to check the exact
combined candidate and current integrated `main` tree under the same protected
configuration, checker, toolchain, and execution profile. Reconcile both complete
reports and the actual checker exit codes in trusted storage. Validate exact
observations, intent, binding receipts, supporting evidence, and all other gate
requirements. Preserve the reports as emitted. A condition ends at expiry or
the first actual pass. Record closure durably against the condition digest and
never sign another open receipt for it.

The signer uses `bonsai-github-qualified-root-v1` in the same canonical receipt
and includes a `rootTransition` object. It supplies `configurationSha256`,
the durable `open` state, and two report bindings named `base` and `candidate`.
Each binding carries `sha256` for the whole report, `exitCode` for the actual
checker exit, and `completedAt` in integer UTC epoch seconds. The signature
binds those roles to their commits, trees, and policy through `requestSha256`
and to the current attempt. Each full report must finish within five minutes
before signing. The existing receipt freshness window also applies.

```sh
bash .github/trusted-review/reference.sh publish \
  --receipt verdict.json --signature verdict.sig --verifier-key verifier.pem \
  --root-transition reviewed-condition.json --base-report latest-main.json \
  --candidate-report combined-candidate.json
```

The publisher resolves the live GitHub request and checks the signed reports
and their measured scope, effective-policy and pricing digests, execution
identities, and measurement schemas. It returns `integration` with a separate
status and reason. A qualified pair of size-only rejections is `eligible` when
both charged size and the gap to the ceiling stay at or below the latest
integrated values. The output shows both reports' charge, ceiling, and gap.
Missing protected inputs produce `unqualified`, and a failed comparison or
closed condition produces `blocked`. The GitHub check conclusion and both
full reports retain the actual checker verdicts. The repository's existing
stabilization rules still govern integration. Any future protected integration
decision must use fresh eligibility at merge time, including another expiry
and live-base check.

## Qualification and enforcement

Three deployment dependencies must be in place before requiring this check:

1. A protected build and distribution path for the checker image, a GitHub App
   controller that authenticates event delivery and grants narrow repository
   permissions, and fresh owner review of policy, workflow, and image changes.
2. A qualified executor that keeps verification control, assertions, private
   evidence channels, and signing authority beyond candidate execution. The
   observation container limits host privileges. The candidate can still share
   the evaluator's process privileges and control its own supporting report
   contents. Qualify runtime-specific isolation and trusted report provenance for
   every required runner. Unsupported required execution remains incomplete.
3. Persistent controller storage for the reference's attempt database and
   an operator process for unresolved delivery. Qualify supersession,
   one submission per commit, interrupted publication, and read-only delivery
   reconciliation before selecting the dedicated App as the expected check
   source in repository rules. Deployments that need fresh admission after
   submission on an unchanged SHA also need a separately qualified retry path.

Use a disposable repository to establish these outcomes before promotion:

- A candidate that changes its local budget or workflow cannot select the
  protected policy, checker, or publisher. The reviewed policy still decides.
- A fork PR uses the exact test merge commit. A missing, stale, or substituted
  PR head, base, queue ref, or tree cannot reuse a successful check. A queue
  attempt on a new combined commit needs fresh evidence even when its PR head
  matches a previous attempt.
- Before submission, a fresh attempt for the identical candidate commit
  supersedes the older attempt and requires its own signed receipt. After
  submission begins, registration for that SHA fails whether delivery is
  unresolved or confirmed, including after a confirmed incomplete result.
  Reconciliation returns the original ID only when GitHub confirms the exact
  stored payload.
- Candidate execution cannot acquire publishing or signing credentials or write
  the reviewer policy, checker, verifier, or authoritative evidence. Forged,
  interrupted, exhausted, and replayed results cannot pass. A malformed or
  missing supporting runner report leaves required evidence incomplete.
- Two changes that fit individually can exceed the full budget when queued
  together. The check on the combined tree rejects the combined result.
- The dedicated App's required check cannot be satisfied by a same-name
  candidate job, a PR-head-only status, or a result from a different combined
  commit. Verify both PR and merge-group gating in the intended repository
  configuration.

A future same-ID retry can start with a confirmed failing check for the same
request, protected qualification and App. Confirm the original payload by ID
and qualify that the earlier failure continues to block
merging while fresh evidence is pending, and that GitHub accepts and enforces
the new verdict on the same check ID for both PR and merge-group candidates.
Require a fresh signed receipt for the new attempt. Persist the attempt, receipt
digest, intended update and check ID before delivery. An ambiguous update needs
read-only reconciliation against that exact ID and new payload. A prior success
needs a protected merge-time control that blocks its use until fresh verification
succeeds.

Before a separate Bonsai-root integration decision is enabled, verify that a
size-only reduction and unchanged charge and gap are eligible with unchanged
checker rejections. Then recheck against the newly lowered integrated base.
Check charge growth and gap growth independently, including a lower ceiling
with lower charge. Exercise a stale base, expired or closed condition, actual
pass, wrong owner-pinned condition digest, wrong project, mismatched execution
or policy identity, substituted report bytes, swapped base and candidate,
duplicate or missing observations, failed supporting evidence, exit/report
disagreement, and a second blocker. Each case must leave root non-growth
ineligible. Confirm that the reported checker verdict and full report bytes
are preserved in all cases.

The reference and existing repository workflows do not activate any rules.
