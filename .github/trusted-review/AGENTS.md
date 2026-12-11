# Purpose

Provide a concrete GitHub observation and publishing reference as opt-in deployment material.

## Ownership

`observer.yml` provides the observational workflow template. `Dockerfile` builds
the checker image from a reviewed Bonsai source and independently pinned base
image. `reference.sh` supplies the exact GitHub request resolver, bounded observer,
and separate attempt registration, signed-verdict publication, and delivery
reconciliation entry points.

## Local Contracts

- Validate the current PR test merge commit or live merge-group ref against GitHub. Bind the exact commit and tree, protected base and policy bytes, checker image, and execution profile to the request.
- Materialize candidate files from the exact Git tree. Run candidate handlers and supporting runners in bounded disposable execution without publisher credentials or trusted filesystem writes.
- Keep observations explicitly non-authoritative. The publishing controller runs separately, verifies a qualified signed verdict for the current attempt, and uses the exact combined commit for publication. Keep the deployment gaps explicit in [the operator guide](../../docs/github-trusted-review.md).
- Keep the attempt database on persistent controller-owned storage. A newer registration supersedes only an unsubmitted attempt for that commit. Commit the exact check body to storage before submission. Pending and published rows block fresh attempts on that commit, including after an incomplete verdict. Reconcile uncertain delivery through the GitHub Checks API without sending another write for the commit. Keep same-SHA requalification outside the required admission claims until a retry path is qualified.
- An optional Bonsai-root integration result requires a protected condition, an open condition receipt, and both fresh full reports bound to the exact request. Compare against the live integrated main tree under the same reviewed rules. Preserve the checker verdict and report bytes. Expiry and release from the condition require the independently controlled review and publication boundary.
- Keep reference material outside `.github/workflows/`. Changes here carry the root license and do not alter the reusable Action's MIT boundary.

## Work Guidance

Use an independent deployment source and a disposable repository for qualification.
Treat candidate output as diagnostic data. Keep the inventory and verification
obligations in force when capturing an observation.

## Verification

The [operator guide](../../docs/github-trusted-review.md#qualification-and-enforcement)
defines the deployment qualification cases. Existing repository workflow and
reusable Action verification remain governed by the parent.
`test/trusted-review.test.ts` exercises local request and report provenance with
disposable inputs and no publishing credentials.

## Child DOX Index

None.
