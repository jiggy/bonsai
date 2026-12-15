# Retained history

Save complete check reports at significant integrations, releases, and policy
decisions. Use history to save compact checkpoints with their original report
digests. Exact main CI records the measured commit, tree, UTC observation time,
and immutable policy locator. Local reports can identify a policy read from a
pinned Git revision. Older reports preserve unknown provenance.

History writes `bonsai-history-v2` and reads v1. A checkpoint keeps the actual
verdict and budget figures alongside evidence, feedback, and available
measurement, verification, scope, authorization, and policy identities.
Import checks totals, budget arithmetic, weighted attribution, and receipts.
Imported facts remain advisory. Label archived reclassification explicitly.
New official releases retain the checkpoint and its CI attempt.
[Release records](releases.md)

Keep original non-release reports and replay inputs in the
[retained evidence archive](https://github.com/jiggy/bonsai/tree/evidence/retained-checkpoints).
Link the exact archive commit from the decision. Save the digests, revision,
tree, CI run, and attempt. Keep authored decisions
and the maintained tools that read evidence in their own inventory. Moving
generated records to durable storage is separate from reducing retained code.

## Integrated main checkpoint for PR #70

At `729f218` all 337 observations passed with zero unrooted production.
The raw verdict rejected solely on size at 744,388 against 24,371, across 272
files and 91 pairs. The exact archived ZIP preserves both reports and their
provenance. Observation time and an immutable policy locator remain unknown.
[Original CI attempt](https://github.com/jiggy/bonsai/actions/runs/48759292344/attempts/1) ·
[Preserved reports, ZIP digests, and paired 10ce638 calibration](https://github.com/jiggy/bonsai/tree/b8a4d8b890d05a85f61c7989809b4896d7fcef7c) ·
[Checkpoint summaries](retained-history.json)

The [source-only reconstruction](https://github.com/jiggy/bonsai/blob/6e28bad58e6c18f67592d95093cb540230821f34/source-inventory-reconstruction.json)
samples six exact trees around self-hosting, the offline report, and current
accounting. It measures the same six directory roots with alpha.3's lexical
functions. Its counts do not represent the historical configured inventory.
Past verification, ancestry, allowance, feedback, and verdict remain unknown
where no contemporaneous report exists.

## Backfill an early revision

Prefer the original full report for a revision with a reproducible self-check.
For source trends, measure regular blobs from exact Git trees under a fixed,
documented scope and lexical basis. Keep these retrospective counts alongside
observed checkpoints, without filling in missing gate outcomes. If a historical
gate must be rerun, pin the revision, effective policy, checker, dependencies,
toolchain, and execution profile. Label the new observation time and record
breaks in comparability.

## Compare a policy against saved measurements

Use `bonsai history baseline.json candidate.json --policy proposed-bonsai.json`
for full-config replay. Use `--budget proposed-budget.json` for budget-only
replay. Either file can be piped with `-` when the saved reports come from files.

Full-config replay requires matching non-budget settings, including maintained
paths, exclusions, bindings, intent rules, and runners. Use fresh reports when
these settings change.

Budget-only replay applies the four ceiling coefficients and optional
`retainedCost` to each record's own authorized surface, inventory, and saved
role facts. Incomplete analysis or missing proofs makes replay unavailable.
Aggregate inventories support raw and weighted-v1. Weighted-v2 needs per-file
eligibility and exact-copy proofs, with `retained-roles-v2` facts for custom
governing names. Weighted-v3 needs fresh `retained-roles-v3` facts for automatic
instruction roles and passive WOFF2 assets.

Replay projects budget fit while preserving the original verdict. Review
discontinuities in scope, lexical rules and toolchain, role classification,
authorization, verification, and policy. Comparable raw reductions across
known, different trees measure inventory savings. A same-tree charge change
measures accounting. Unknown tree identity leaves the cause open. Use fresh
verification before attributing a reduction to a particular edit.

## Review a temporary root non-growth condition

Bonsai uses the approved window in [AGENTS.md](../AGENTS.md) under the current
raw policy. Record each reviewed integration in its PR. After expiry, further
size-rejected integrations require renewed maintainer approval. The sustainable
target remains a complete pass under the reviewed global ceiling.

1. Review fresh full reports for the latest integrated `main` and the exact
   combined candidate. Keep each report and its digest with the repository,
   full commit and tree IDs, candidate fingerprint, UTC observation time,
   immutable policy revision and path, effective configuration, checker and
   toolchain identities, and execution profile. Reconcile those facts and the
   actual check exit code. Use the same reviewed policy, inventory rules, raw
   token metric, checker, toolchain, and execution profile for both. Remeasure
   when a report is missing or incomparable.
2. Require two complete reports that reject solely on retained size. Confirm
   exact passing observation receipts, authorized scope, complete required
   supporting evidence, ancestry, and feedback within policy. Record retained
   charge, surface, evaluated ceiling, and the gap (`requiredReduction`) for
   both trees. Missing, stale, malformed, or otherwise failing evidence ends
   consideration under this procedure.
3. Use ordinary non-growth review only if both charge and gap stay at or below
   the latest integrated values. Confirm the reviewed trees at integration and
   refresh the comparison if either changed. Link the full reports from the
   decision. Use the resulting integrated tree as the next base.
4. If an authorized withdrawal lowers retained charge and reduces the ceiling
   enough to widen the gap, obtain a separate maintainer decision on that gap.
   Record the scope approval, preserved obligations, and measured change in
   charge, ceiling, and gap. [Withdrawal workflow](adoption.md#review-experiments-and-retire-commitments)
5. Any other necessary increase in charge or gap requires separate, explicit
   approval for the exact trees. Record the measured increase, why it is
   necessary, the accountable approver, expiry, and reduction plan. A later
   review requires its own decision against the latest integrated tree while
   the condition is open.

Record any integration disposition alongside the actual raw rejection. Use
compact checkpoints to track the trajectory. Automated admission still requires
deployment qualification. [Protected publisher interface](github-trusted-review.md#review-a-bonsai-root-transition)

## Frozen weighted-v1 calibration

The historical v1 projection used implementation weight 1000, instructions
1500, and format-based content 250. It credited two direct copies in
`skills/bonsai/reference/`, namely `cli.md` and `verification.md`, while
charging the canonical sources. It kept the original numerical ceiling and
projected overage at each saved surface. These observations describe v1.
[Archived configuration and results](https://github.com/jiggy/bonsai/blob/e9629db61a87088d8538abd3e0d1515cfaff6b69/docs/retained-history.md#frozen-weighted-v1-calibration) ·
[Saved checkpoints](retained-history.json)

## Match the root calibration on one tree

Use one complete root checkout for both measurements. Hold the checker,
toolchain, inventory, obligations, and feedback deadline fixed. Save the draft
policy as `bonsai.json` in a separate review commit. Use
`bonsai check --intent-base "$PROPOSED_POLICY_SHA" --no-report --json` from the
measured tree. Compare the raw inventory and charged file roles before
comparing totals. Keep the complete reports and immutable policy locators.

### Observed candidate calibration

PR #71's proposed weighted-v2 policy on `a30fca2` recorded 744,370 raw tokens
and 756,334 weighted units against 24,371. Both rejected on size with all
337 observations passing and complete ancestry. The archive retains the exact policy,
reports, replay inputs, and reconciliation.
[Paired v2 evidence](https://github.com/jiggy/bonsai/blob/4fe9729f3b011e21c4e652d77492782ab85884a7/a30fca2-v2-calibration.json)

PR #74's weighted-v3 draft charged eligible governing instructions at 1500
thousandths, declared passive content at 250, and all other material at 1000.
It verified three WOFF2 assets and an exact portable reference copy. On
`3ec84cc`, the raw check recorded 741,095 tokens and the draft recorded 724,744
cost units. Both completed 337 observations with zero unrooted components and
rejected solely on size at a numerical ceiling of 24,371. The paired archive
preserves both check reports, policies, and per-file charge evidence. [Paired v3 evidence](https://github.com/jiggy/bonsai/tree/467f4ecceebb3b6d3634aa29e95ead7901eaec33#final-pr-74-tree-with-maintainer-approval)

A same-tree measurement explains the change of units. Calibrate the target
separately against the capabilities the project will sustain, comparable
maintenance and growth, and its capacity to converge. Keep the active policy
in effect until a separate reviewed decision approves the new target.
