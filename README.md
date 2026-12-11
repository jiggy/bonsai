# Bonsai retained-cost evidence

This reference preserves original CI downloads for selected non-release milestones.
It contains observed history and advisory calibration data. The Bonsai product and
its maintained inventory live on the normal product branches.

## Integrated #70 root check

- Source revision `729f21855c938a5c138d48421dc0f9c8707afed9` and Git tree `95553fd02467dec1a57cc879f9de8c241a1202f8`.
- [CI run 48759292344, attempt 1](https://github.com/jiggy/bonsai/actions/runs/48759292344/attempts/1) and [artifact 16510455605](https://github.com/jiggy/bonsai/actions/runs/48759292344/artifacts/16510455605).
- Original download SHA-256 `28e2a64ef7df1dab6f41ebc6fecd3fc75d60da5f20a13dbc3e5f1f3117b2a353`.
- Report SHA-256 `3b6472b0af694b470139243c22c5b3dd2c12407a88802066f4f6f30b5a690823`.
- The archive contains the full original report and replayable checkpoint. Their observation time and immutable effective-policy locator were not captured.

## Paired calibration at 10ce638

- Source revision `10ce638755f67cb8e82fdbaa388cf57b5894423f` and Git tree `e2bfc34baf4745fc3eaa9829f08088245ef13ed3`.
- [CI run 48802974384, attempt 1](https://github.com/jiggy/bonsai/actions/runs/48802974384/attempts/1) and [artifact 16530039202](https://github.com/jiggy/bonsai/actions/runs/48802974384/artifacts/16530039202).
- Original download SHA-256 `e6c225a1bd78c289d49cb19b9979bd735322364c16b3cb9be6a2ea73a024f5e0`.
- The archive contains the comparison, both full reports and policy inputs. The weighted policy was a disposable proposal. Its result has no admission authority.

## Reconstructed source history and portable references

`source-inventory-reconstruction.json` measures six exact Git trees using the
alpha.3 TypeScript checkout's lexical functions on the same six directory
roots. It reads regular Git blobs without checking out or running their code.
The scopes do not reconstruct historical configurations or the complete root
inventory. The measurements have no observed verifier result or verdict.

`alpha3-portable-references.json` compares the canonical and bundled bytes of
each released reference and records the raw lexical count of the bundle copy.
Exact byte identity describes the comparison and does not establish a policy
credit on its own.

## Alpha.3 baseline and PR #74 combined tree

The [alpha.3 check](https://github.com/jiggy/bonsai/actions/runs/48805329726/artifacts/16533227129)
measured 741,703 tokens for `546d09733e37c86ba1663cabf3b4a282209f7239`. The [PR check](https://github.com/jiggy/bonsai/actions/runs/48814336546/artifacts/16537729358)
measured 741,249 for GitHub's combined commit `456119e6898f0217c84f6919a46f31600660a83e` using the same
maintained scope and active policy. Both passed 337 observations with zero
unrooted components and rejected on retained size alone. The raw reduction
is 454 tokens. The gap fell from 717,332 to 716,878.

The [paired CI checks](https://github.com/jiggy/bonsai/actions/runs/48814367484/artifacts/16538300145)
checked source `06d10a5a297912fee55c0c4f105064d8564d7465`, which has the identical Git tree `777c1403ab5a4d275e7107704a04666a9ac172e9`.
The observed raw result was 741,249 tokens. The result under the isolated draft
`e2a5d1a0795cb66b06e60ecc46e37625e1d94dce` was 724,911 cost units at the same numerical ceiling of 24,371.
Both checks independently completed 337 observations and rejected on size.
The units represent different accounting rules. The draft comparison establishes
no sustainable target and grants no integration permission.

The ZIPs contain original CI bytes. `06d10a5-evidence-index.json` records run and
artifact IDs, digests, captured policy and revision references, the separately
reconciled Git tree, and the portable-reference audit. The measured transformed
Bonsai references total 4,159 raw tokens. Where CI omitted a provenance
field, the original checkpoint still shows it as unknown.

## Final PR #74 tree with maintainer approval

The [alpha.3 check](https://github.com/jiggy/bonsai/actions/runs/48805329726/artifacts/16533227129)
measured 741,703 tokens for `546d09733e37c86ba1663cabf3b4a282209f7239`. The [PR check](https://github.com/jiggy/bonsai/actions/runs/48817846950/artifacts/16538897652)
measured 741,095 for GitHub's combined commit `31aee2b1acad4edfb42f3af065f4b7a42d8e46d5` using the same
maintained scope and active policy. Both passed 337 observations with zero
unrooted components and rejected on retained size alone. The raw reduction
is 608 tokens. The gap fell from 717,332 to 716,724.

The [paired CI checks](https://github.com/jiggy/bonsai/actions/runs/48817871824/artifacts/16539962179)
checked source `3ec84ccbe2dca803bcb279ba11fcb052fa8c1827`, which has the identical Git tree `70be20f9f35aadf0bd803763320f54db59234771`.
The observed raw result was 741,095 tokens. The result under the isolated draft
`6b8641cc07da18859af8c22184931311a562d929` was 724,744 cost units at the same numerical ceiling of 24,371.
Both checks independently completed 337 observations and rejected on size.
The units represent different accounting rules. The draft comparison establishes
no sustainable target and grants no integration permission.

The ZIPs contain original CI bytes. `3ec84cc-evidence-index.json` records run and
artifact IDs, digests, captured policy and revision references, the separately
reconciled Git tree, and the portable-reference audit. The measured transformed
Bonsai references total 4,140 raw tokens. Where CI omitted a provenance
field, the original checkpoint still shows it as unknown.

## Retrospective pricing of a necessary maintenance change

The alpha.3 publisher needed a correction to select and extract the tested CI
artifacts into their expected destinations. The change kept Bonsai's 91-pair
authorized surface and active raw policy. The original size-only rejections
recorded 337 of 337 observations at both revisions. The repair added 340 raw
tokens and 348 cost units when both trees were repriced with the same draft
weighted-v3 policy.

`maintenance-reprice.json` records the report digests and each observation.
To reproduce the projection, recover the original reports from
`10ce638-calibration.zip` and `546d097-root.zip` and materialize their exact Git
trees. Use Bun 1.4.4 with the named checker source and the protected role policy
from `3ec84cc-paired.zip`. Match the full file list and original fingerprint
via `src/inventory.ts`. Compute the protected role facts on that inventory
using the recorded source classifications, and price them with
`src/retained-cost.ts`. These are retrospective prices for recorded facts.
They establish a maintenance example at one surface.

## Convergence review

[Measured responsibilities and continuation decisions](convergence-options.md) identify large reductions to investigate and the evidence required before adopting one weighted target.

## Exact root comparison for PR #75

The complete checkout report for `ec3d07c` and the archived three-tree review are
preserved with byte digests, immutable source references, and feedback evidence
in [the verification record](ec3d07c-verification.json). The comparison used
one checker, one reviewed raw policy, and identical toolchain and execution
settings. All three archived trees passed 337 observations with zero unrooted
production and rejected solely on retained size. The complete checkout reported
741,011 raw tokens against 24,371, a reduction of 692 from `546d097` and 84 from
`3ec84cc`. The separately reviewed policy and integration disposition remain
recorded by the maintainer. The tree comparison establishes the measured delta.

[Repricing the observed inventory](page-reprice.json) on the same draft
weighted-v3 policy gives 724,744 cost units for PR #74 and 724,455 for the
combined PR #75, a reduction of 289 units. Both exact archived input inventories
matched the original fingerprints before computing fresh role facts. Keep those
prices separate from the observed size rejections and the active raw allowance.

## Redundant report work and necessary maintenance at the same surface

The full reports in `f17bc21-pr-root.zip` and `2937ece-pr-root.zip` record 337
passing observations each at 91 authorized pairs. Both rejected on size. The
changes between these exact commits shared redundant analyses used by different
report views with the same results. Related browser checks also passed before
and after. See [the reproduction record](duplicate-reprice.json) and
[before](https://github.com/jiggy/bonsai/actions/runs/48785691280) and
[after](https://github.com/jiggy/bonsai/actions/runs/48790792255) jobs.

The duplicated version cost 725,074 draft-weighted units. Consolidation saved
229 raw tokens and 229 cost units, yielding 724,845. The separate publisher
repair preserved the same 91-pair surface and brought its release baseline
from 724,845 to 725,193 weighted units. The baseline trees are distinct and
have the same reported retained charge. For these two observations, a simple
threshold high enough for the publisher repair also fits the version carrying
redundant report work. Consider the checks and cost deltas together when
reviewing necessary increases. No target has been approved from these data.

## Follow-up native collector revision for PR #75

The complete checkout at `b663ff0` rejected solely on size at 741,094 raw
tokens against 24,371. All 337 observations passed in 19.19 seconds within its
20-second allowance. The ordinary complete-root job also passed its complete
archive case. The archived three-tree comparisons separately used the same
checker and policy on each host. Both the ARM64 and x64 runs lacked finished
verification within the 20-second cutoff for every tree. Their inventory counts
remain recorded and no matched admission conclusion follows from those runs.
Preserve both forms in [the exact records](b663ff0-verification.json).

A [local package identity probe](local-package-identity.md) reproduces the need
to establish the installed module's transitive source before attributing it to a
measured package. It is an exploratory runtime observation.

[Repricing the observed inventory](page-current-reprice.json) on the same draft
weighted-v3 policy gives 724,744 cost units for PR #74 and 724,188 for the
combined PR #75, a reduction of 556 units. Both exact archived input inventories
matched the original fingerprints before computing fresh role facts. Keep those
prices separate from the observed size rejections and the active raw allowance.

## Reviewed expansion of the history capability

Merged PR #67 authorized a new history-replay behavior while preserving the
same `bonsai.json` blob. The complete CI reports preserve the broader PR's net
effect. Surface rose from 89 to 91 pairs and passing receipts from 332 to 334.
Retained size rose 4,179 raw tokens while allowance rose 64, widening the gap
by 4,115. These are the observed before/after differences for the whole change.
They do not assign all changed material to the new observation pairs.

Repricing the archived inventories on the same draft weighted-v3 facts gives
687,965 and 692,328 cost units. The 4,363-unit increase is retrospective. The
observed decisions remain raw size rejections with complete evidence and zero
unrooted production. See [verified CI provenance](scope-transition-provenance.json)
and [same-basis pricing](scope-transition-reprice.json).

## Combined package and offline report candidate

The checkout at GitHub's combined PR tree for `3974e7b` passed all 337
observations with zero unrooted production in 13.67 seconds. The complete
archive case passed in the same CI job. The checkout rejected solely on size at
744,975 raw tokens against 24,371. That is 3,880 above the verified PR #74
checkout and 3,272 above alpha.3. The [weighted projection](3974e7b-reprice.json)
prices both exact check inventories with the same draft at 724,744 and 728,139
units. This is a comparable cost increase of 3,395 projected units under the
unadopted model. The observed root verdict uses the raw policy.

The separate matched run found that the newer checker could not recognize the
older trees' dynamic binding loader. Its candidate archive hit the unchanged
20-second deadline. Those results remain incomplete and supply inventory totals
without comparable admission evidence. The [verification record](3974e7b-verification.json)
retains both observations, the original CI inputs and digests, and the complete
browser results. The offline report passed the 390px workspace and keyboard
navigation checks. The browser artifact retains the offline HTML and captures.

## Application-directory package candidate

The complete checkout and archive jobs passed at the exact combined tree of
`3a6471e`. The checkout passed 337 observations in 19.15 seconds with zero
unrooted production. The raw decision rejected solely on size at 745,119 of
24,371, up 4,024 compared with the verified PR #74 tree. Under the same draft
weighted-v3 policy, the retained cost is 728,285, up 3,541 projected units.
The [record](3a6471e-verification.json) and [draft comparison](3a6471e-reprice.json)
preserve the observed and projected results independently.

## Independent offline report reduction

PR #76 preserves the report work on an independent topic against alpha.3. The
exact checkout and complete archive checks passed. Its checkout passed 337
observations in 17.41 seconds with zero unrooted production and rejected solely
on size at 729,520 of 24,371 raw tokens. The maintained scope, policy, authorized
surface, and 274-file inventory boundary are the same as the verified alpha.3
baseline. The reduction is 12,183 raw tokens. [Verification record](9265f78-verification.json)

## Installed dependency context and guarded ancestry

The complete checkout and archive jobs passed at the exact combined tree of
`531b975`. The checkout passed 337 observations in 13.63 seconds with zero
unrooted production. The raw decision rejected solely on size at 745,992 of
24,371, up 4,897 compared with the verified PR #74 tree. Under the same draft
weighted-v3 policy, the retained cost is 729,167, up 4,423 projected units.
The [record](531b975-verification.json) and [draft comparison](531b975-reprice.json)
preserve the observed and projected results independently.

## Weighted target review

See the [calibration review](retained-target-review.md) for two real authorized
surfaces, the report-only cost projection, and a matched necessary-maintenance
and avoidable-growth comparison.

## Combined source previews and exact checker report

PR #74 and PR #76 have one overlapping stylesheet change. The source preview
uses the stylesheet already verified by PR #76, which includes the old
selector removals. The resulting tree contains 729,268 raw tokens and 712,949
projected weighted units. Adding PR #77's fixture consolidation reduces
that source-only projection to 728,801 raw tokens and 712,503 weighted units.
The projection supplies neither behavioral verification nor a gate verdict.
The final combined tree still needs complete hosted verification.
[Combined source projections](combined-preview-pricing.json)

The next draft checker revision measured 747,169 raw tokens against 24,371.
All 337 observations passed in 19.63 seconds and the verifier reported zero
unrooted production components. The actual result remains a raw-size
rejection. The weighted-v3 projection prices the same tree at 730,376 units,
5,632 above the reviewed PR #74 projection.
[Exact hosted root report](33096a1-pr-root.json) · [Weighted projection](33096a1-reprice.json)

The final independent PR #74 candidate delegates its overlapping stylesheet
change to PR #76. The two changes combine without a conflict and produce the
same tree as the combined source preview above. The exact PR #74 CI result is
741,451 raw tokens with 337 passing observations and zero unrooted production.
The exact independent fixture change in PR #77 reports 741,236 raw tokens and
the same behavioral figures. Both reject only on the active size limit.
[PR #74 result](cca2543-pr-root.json) · [PR #77 result](2278427-pr-root.json) · [Weighted projections](independent-fixture-pricing.json)

## Compact candidate and proposed weighted policy

The independent governing-instructions proposal measured 731,475 raw tokens
with complete verification and 337 passing observations under the existing
raw policy. [Standalone result](02c138d-pr-root.json)

The compact combined tree is pinned as `eac5fd70fc45a4a7bc53a88863c0b098692ec64c`.
The [weighted-policy review](root-weighted-policy-proposal.md) compares its
source measurement with two exact variants restoring prior retained material.
It proposes a target for separate review. The original measurements and raw
verdict remain authoritative.

### Exact hosted policy candidates

The [current raw-policy result](f6ee960-pr-root.json) rejects at 718,705
tokens with complete evidence. The [weighted-policy draft result](61ec841-pr-root.json)
passes at 697,525 of 703,000 units. The measured trees differ only in the
root configuration. Both complete checkout and archive jobs passed.
[See the separate policy proposal](root-weighted-policy-proposal.md#exact-hosted-candidate-results)
and [the incomplete pinned-base x64 measurements](compact-root-action-measurements.json).

### Page-analysis scope comparison

The [reconciled source preview](compact-page-preview.md) measures the same
compact tree with the independently verified page collector added. It
preserves the known integration edits and explains the budget gap without
claiming a verified combined gate.

### Replay proof and portable guide savings

The [advisory budget replay](root-weighted-checkpoint-replay-summary.json)
preserves both recorded verdicts. The raw report lacks the fresh weighted-v3
role facts this replay requires. The explicitly collected weighted checkpoint
carries the proof and replays at 697,525 units with no overage. Its exact
policy is available in [the replay input](root-weighted-replay-budget.json).

The [canonical usage edit](usage-guide-reduction.patch) and regenerated
copy preserve 24 headings, 16 fenced examples, 21 inline commands and
30 resolved link destinations. Together they save 1,346 raw tokens and the
same draft weighted charge on the compact root and the page-analysis
preview. The [updated source comparison](usage-preview-pricing.json)
puts the compact page candidate at 736,604 raw tokens and 715,456
draft weighted units. The exact branch running ordinary hosted verification
is pinned at `e9629db61a87088d8538abd3e0d1515cfaff6b69`.

The [exact combined page candidate](e9629db-pr-root.json) completed all
337 observations and preserves the actual raw-size rejection, with 5,099
raw tokens saved from alpha.3. The [scope comparison](compact-page-preview.md#combined-raw-verification-and-scope-dependent-budgeting)
shows how the same calibration rule treats a larger product commitment.

### Release transition and comparative evaluation

The [maturity transition record](maturity-transition.md) identifies the
remaining policy, exact-revision, package and catalog evidence. The
[strict checkout and archive assertion patch](require-mature-root-pass.patch)
applies to both reviewed candidate lineages and is staged for the eventual
policy transition. No final release result is inferred from patch
applicability. The [comparative evaluation protocol](agent-effectiveness-protocol.md)
fixes the four conditions and measurement rules before execution.

### Portable reference boundary on the combined page candidate

The [exact reference audit](e9629db-reference-audit.json) matches the saved
root inventory and fingerprint. Ten distributed references match their
canonical source bytes, including adoption, usage and verification. The
three transformed references contain 4,184 raw tokens in total, about
0.57 percent of the measured inventory. Their full charge remains in
place. Prefer the strict exact-copy rule for the current bundle.
Transformation-specific credit needs a material retained duplicate and
independently reproducible proof of the derived bytes before reconsideration.

### Foundation review and the combined Action result

The [raw comparison for PR #74](foundation-pr74-raw-review.json) matches the
current main baseline and the exact candidate by policy, inventory scope
and all 337 observation IDs. Both runs completed under the feedback limit
and rejected solely on size. The candidate reduces retained cost and the
gap by 252 raw tokens at the unchanged ceiling. Integration remains a
maintainer decision.

The [separate x64 Action result for the combined page candidate](e9629db-root-action.json)
completed the same 337 observations in 19.77 seconds and rejected solely
on raw size. The earlier timing-incomplete Action measurements remain
part of the history. The exact combined workflow also passed its regular
and packed-consumer verification.

### Fresh installation of the staged catalog

The [staged catalog installation](e9629db-staged-catalog-installation.json)
uses a Git archive of the exact combined page candidate and the catalog's
pinned `skills@1.10.1` installer. Both copied skills match every canonical
file by SHA-256. A separate fresh consumer installed experience-design alone
with byte-for-byte parity, including the MIT license and provider reference.
This staged measurement precedes the public catalog refresh and fresh
installation of the eventual published revision.

### Weighted-v2 calibration before v3

The [preserved paired result](a30fca2-v2-calibration.json) records the same
source tree at 744,370 raw tokens and 756,334 weighted-v2 units. Both runs
executed all 337 observations without unrooted production. The unchanged
numerical ceiling isolates the accounting change. The archive retains the
original reports, policy commit and replay inputs, as well as the separate
[reconciliation record](a30fca2-v2-reconciliation.zip).

### Ordered One page journey candidate

The [verification record for `6969401`](6969401-verified-root.json) links the
exact candidate, GitHub merge tree, full report and replayable checkpoint.
Ordinary CI completed all 337 observations in 18.85 seconds with zero unrooted
production. The unchanged raw policy rejected at 741,100 tokens against 24,371,
down 603 from alpha.3 and 351 from the PR #74 candidate. Neither comparison is
an integration decision. The separate pinned-policy x64 Action hit the
20-second deadline twice and reported incomplete on both attempts. The source
and reports are preserved under their original identities.

- [Complete-root report and checkpoint](6969401-root-ci.zip)
- [x64 Action, attempt one](6969401-root-action-first.zip)
- [x64 Action, attempt two](6969401-root-action-second.zip)

The [expanded-scope review](6969401-expanded-page-target-review.md) reuses the
exact raw candidate's fingerprint and freshly reads role evidence from the
same tree. It compares a 725,000-unit review proposal with necessary maintenance,
authorized growth and the earlier report restoration. The active policy and
the observed verdict remain raw.

### Common raw measurement across checker revisions

The [raw reconstruction](976a1e9-raw-review-bridge.json) applies one measurer
to the four exact committed trees and reproduces every file charge in the
archived reports. Effective configuration, budget policy, measurement identity,
compiler and Bun identity, execution profile, and all 337 authorized observation
IDs match. Each original behavioral run retains its own checker identity.
This comparison establishes retained-cost comparability for review. The
maintainer must record any disposition required by the temporary review rule.

The [corrected test candidate's report and checkpoint](976a1e9-root-ci.zip)
verify 337 observations without unrooted production in 19.05 seconds. The
governing raw verdict rejects at 741,097 tokens against 24,371, down 606
from alpha.3 and 354 from the PR #74 candidate.

### x64 Action after shared URL analysis

Candidate `7f7e5d9` shares global URL symbol classification between subprocess
and resource checks. The change removes 175 measured tokens. The exact x64
Action records 740,922 retained tokens and an incomplete result at the
20-second feedback limit. Frozen-source analysis experiments showed a median
55 ms difference across the native worker with equal source facts. The hosted
Action demonstrates the remaining feedback issue. [Action report](7f7e5d9-root-action.zip) · [Run record](7f7e5d9-action-review.json)

A [separate diagnostic run](https://github.com/jiggy/bonsai/commit/263871752bdac15d7af4f5e4c6a9d2c008c86040)
uses the same candidate and a temporary 60-second policy outside the measured
checkout to record nested command timings. Its result has diagnostic authority.
The saved Action report remains the result under the governing limit.

The diagnostic completed all 337 observations in 20.45 seconds. Both the
ordinary checkout and archive jobs hit the 20-second limit in ARM CI. The
correlated tails place `verification/evidence-tamper` and both `scenario-state`
cases near the end. In the actual ARM archive trace, the two scenario-state
commands started and remained unfinished. These observations motivate reviewing
how late work fills the existing isolated lanes. [Diagnostic report and trace](7f7e5d9-x64-diagnostic.zip) · [ARM timings](7f7e5d9-arm-timing.zip) · [Saved checkout](7f7e5d9-root-ci.zip) · [Correlated tail](7f7e5d9-trace-tail.txt)

### Fixture and catalog qualification

The PR #73 fixture consolidation has the same stable patch ID in the
combined candidate. All 22 tests in its three affected files passed there.
Reapplying the same raw measurer to the original five-file patch shows
368 tokens removed. [Fixture review](fixture-review-pr73.md)

Both exact `7f7e5d9` bundles install byte for byte from the staged catalog.
A separate fresh consumer installed the independent experience-design skill.
The public catalog still mirrors the integrated release. [Catalog review](7f7e5d9-catalog-candidate-parity.md) · [Per-file installation evidence](7f7e5d9-staged-catalog-installation.json)

### Complete root after the queue change

The exact `8eecd0c` candidate completed all 337 observations at 19.15 seconds
in the x64 Action and 19.37 seconds in the ARM checkout. The ARM archive
regression passed. Both saved reports show zero unrooted production and reject
solely on raw size at 741,166 against 24,371. The same raw measure reproduces
all file charges across five exact saved trees. The draft is 537 raw tokens
smaller than alpha.3 and 285 smaller than the #74 candidate. [Run record](8eecd0c-root-review.json) · [Per-revision evidence](8eecd0c-raw-review-bridge.json) · [Archive regression job](https://github.com/jiggy/bonsai/actions/runs/48863268566/job/150259745170)

Fresh role proofs on the exact Git tree price it at 720,079 weighted units.
Including the proposed policy file and both previously observed stress costs
projects 724,956 units against the proposed 725,000. The governing raw
verdict and each report's checker identity are preserved. [Per-file repricing](8eecd0c-weighted-source-observation.json) · [Target rationale](6969401-expanded-page-target-review.md)

The live policy observation used the immutable `725,000`-unit proposal as
an external input. At the same raw inventory, each form passed with 720,079
weighted units, all 337 observations, and zero unrooted production. The
checkout completed in 18.77 seconds and the full committed archive in 18.79
seconds. Their verification identities, required observations and measured
files match the governing raw checkout. The root configuration remains
unchanged. [Verified review record](8eecd0c-weighted-review.json) · [Complete paired reports](8eecd0c-weighted-review.zip) · [Hosted job](https://github.com/jiggy/bonsai/actions/runs/48863905129/job/150261918763)

### Offline report on the exact candidate

The original browser job stopped during Playwright dependency provisioning
when the runner's Microsoft apt feed returned HTTP 403. A separate read-only
job checked the exact `8eecd0c` tree with the same pinned Playwright and
Chromium, using the Ubuntu runner's installed libraries. All five browser
checkpoints passed and the report made no network requests. Desktop and
390-pixel captures show the verdict and recovery link in the overview and
legible file selection and costs at both widths. The archived reports keep
both the rejected and incomplete cases. [Browser review](8eecd0c-browser-review.json) · [Captures and reports](8eecd0c-browser-qualification.zip) · [Hosted job](https://github.com/jiggy/bonsai/actions/runs/48864926389/job/150265510381)

The targeted retry of the ordinary browser job subsequently passed the same
checkpoints. The exact candidate completed all four hosted workflows, including
native recovery, the fresh packed consumer and the full committed archive.
Ordinary CI preserves the actual raw-size rejection of the candidate.
[Workflow and artifact record](8eecd0c-ordinary-verification.json)
