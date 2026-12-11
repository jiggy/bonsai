# Retained history

Save the full check report from a release, integrated revision, or policy
review. Use the existing history command to keep compact checkpoints beside
the reports you may need later. Record the full revision only if you know
which checkout produced the report. Exact main CI matches the checkout and
measured fingerprint and records the full commit and Git tree IDs. It locates
the effective policy by immutable Git revision and blob path. Local reports
record a policy reference when the checker reads it from a pinned Git commit.
The observation time comes from the check as a UTC timestamp. History keeps
missing tree, policy, and time facts unknown for older reports.

History writes `bonsai-history-v2` and also reads existing v1 records. It
preserves the recorded verdict, retained size, ceiling, and required reduction.
An archived reclassification retains its explicit source label. The checkpoint
also records the evidence counts, feedback, and any available versioned
measurement, verification, authorization, scope, and policy identities. The
importer checks internal agreement, such as raw totals, weighted attribution,
overage arithmetic and observation receipts. Imported facts are advisory.
History hashes the exact archived report bytes. Git labels and report digests
support investigation. Trusted execution requires the full independent
evidence boundary described below.
New official releases retain the projection as `bonsai-checkpoint.json` with
its original CI run and attempt recorded in the release notes. [Release records](releases.md)

For significant integrations and policy decisions between releases, preserve the
original CI report and replayable checkpoint in the
[retained evidence archive](https://github.com/jiggy/bonsai/tree/evidence/retained-checkpoints).
Link to the exact archive commit and retain the input digest, source revision,
tree, run, and attempt. Save generated observations there while keeping authored
decisions and the maintained code that interprets the evidence in their own
inventory. A storage move is separate from a reduction in maintained code.

## Integrated main checkpoint for PR #70

Successful `main` push CI for `729f218` archived `bonsai-self-check.json` and
`bonsai-checkpoint.json`. The saved record includes the revision's Git tree
and the SHA-256 of the original report bytes in `reportDigest`. The ZIP SHA-256 is
`28e2a64ef7df1dab6f41ebc6fecd3fc75d60da5f20a13dbc3e5f1f3117b2a353`.
GitHub recorded creation at `2026-12-11T10:00:38Z` and expiry at
`2026-12-25T10:00:36Z`. The check's observation time and immutable policy
locator are unknown. [CI run, attempt 1](https://github.com/jiggy/bonsai/actions/runs/48759292344/attempts/1) [Root artifact](https://github.com/jiggy/bonsai/actions/runs/48759292344/artifacts/16510455605)

The check rejected solely on size at 744,388 of 24,371 raw tokens across 272
files. Analysis completed with zero unrooted components, 91 surface pairs, and
337 of 337 observations passed. The committed summary shows the observed
verdict. Use `bonsai-checkpoint.json` or `bonsai-self-check.json` from the exact
[archived ZIP](https://github.com/jiggy/bonsai/blob/b8a4d8b890d05a85f61c7989809b4896d7fcef7c/729f218.zip)
for the original replay inputs. The paired raw and proposed-weight measurements
of `10ce638` are also [preserved](https://github.com/jiggy/bonsai/blob/b8a4d8b890d05a85f61c7989809b4896d7fcef7c/10ce638-calibration.zip).
[Saved checkpoints](retained-history.json)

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

Full-config replay requires matching non-budget configuration for each record.
Use it to check a proposal that changes the ceiling or pricing under the same
maintained paths, exclusions, bindings, intent rules, runners, and other gate
settings. If scope or those settings changed, obtain a fresh report for the
new configuration.

Budget-only replay accepts the four ceiling coefficients and optional
`retainedCost`. Each checkpoint supplies its measured authorized surface,
scope, inventory, and saved classification evidence. Changes to intent and
verification appear independently from the arithmetic comparison. A live
check establishes behavior, authorization, feedback, and the gate verdict.
An old rejection can have a projected fit. Incomplete analysis or missing
inventory makes the projection unavailable. Older aggregate-only inventory
supports the raw and weighted-v1 models. Weighted-v2 needs captured per-file
eligibility and copy proofs for its declared roles. A governing document with a
custom name needs the `retained-roles-v2` classification record.
Weighted-v3 needs a fresh checkpoint with `retained-roles-v3` facts. Its
automatic instruction roles and declared WOFF2 proofs cannot be recovered
from older saved inventories. Keep the original result alongside the new
measurement when pricing the same tree.

Compare neighboring records for discontinuities in scope, measurement,
classification, authorization, verification, and policy. The lexical identity
binds the adapter's recorded token rules and toolchain. The classification
version identifies the rules that established role eligibility. Older
checkpoints retain their original identities and can have unknown provenance.
A verification or policy transition may explain differences in feedback or
verdict even if scope and raw measurement agree. With two known Git tree IDs
and a compatible scope and metric, a decline on a different tree measures a
retained inventory reduction. A charge change on the same tree is accounting.
When tree identity
is unknown, a raw delta describes the reports and leaves the source of the
change open. Treat any lower projected charge from different weights or copy
rules as accounting. Review changed tree contents and independent verification
before attributing a reduction to a particular edit.

## Review a temporary root non-growth condition

During stabilization the root size overage remains non-blocking for development.
Maintainers can separately approve a temporary, manual integration procedure
under the current raw policy. Record that approval, its accountable maintainer,
and its UTC expiry in the existing review record. The condition ends at expiry
or the first actual root pass. The sustainable target remains a complete pass
under the reviewed global ceiling.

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

Review the model below using the frozen weighted-v1 evidence in the
[saved checkpoints](retained-history.json). Charge implementation at 1000
thousandths per token. Price governing files at 1500 for their repeated
instruction burden. Price weighted-v1's format-based content category at 250
so it still contributes to the same allowance. These weights are judgment
calls for review. The three neighboring root measurements leave general
default weights and the stronger role guarantees of weighted-v2 to separate
review.

Keep the existing numerical curve coefficients and cap as the draft target in
weighted units. Both portable references listed below match the canonical
bytes and token count in each saved inventory. Each canonical source carries
the charge, and both files remain in inventory. Copies that are transformed,
merely similar, or supported by evidence from only some of these checkpoints
receive no proposed credit.

```json
{
  "bootstrap": 20000,
  "bootstrapSurface": 20,
  "perDoubling": 2000,
  "hardLimit": 30000,
  "retainedCost": {
    "model": "weighted-v1",
    "weights": { "instructions": 1500, "content": 250 },
    "copies": {
      "skills/bonsai/reference/cli.md": "docs/cli.md",
      "skills/bonsai/reference/verification.md": "docs/verification.md"
    }
  }
}
```

| Revision | Actual verdict | Raw tokens | Copy tokens | Projected charge | Projected ceiling | Projected overage |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `021427f` | reject | 696,864 | 5,132 | 612,124 | 24,307 | 587,817 |
| `ff86ed9` | reject | 705,168 | 5,132 | 614,925 | 24,307 | 590,618 |
| `354de5b` | reject | 709,347 | 5,519 | 622,156 | 24,371 | 597,785 |

The archived projections show overage at every measured surface. Use the
following procedure to assess protected Markdown roles on current evidence.

## Match the root calibration on one tree

Start from an exact-main full report and checkpoint with completed source
analysis and verification. Keep the report bytes, revision, tree, UTC
observation time, effective policy locator, checker identities, and recorded
verdict together. The active root continues to use its raw token policy.

Prepare a weighted-v2 budget file outside maintained inventory. The following
proposal keeps the existing numerical ceiling coefficients and cap for the
comparison. It declares the root's required design baseline and its recognized
governing files. It also declares the verification guide and its portable copy
as editorial content. Both guide files describe how to operate the checker.
Required verification inputs and the retained evidence they produce carry
full charge. Confirm the role of each path and the guide's still-identical
bytes in the chosen baseline.

```json
{
  "bootstrap": 20000,
  "bootstrapSurface": 20,
  "perDoubling": 2000,
  "hardLimit": 30000,
  "retainedCost": {
    "model": "weighted-v2",
    "weights": { "instructions": 1500, "content": 250 },
    "roles": {
      "instructions": [
        ".github/AGENTS.md",
        ".github/trusted-review/AGENTS.md",
        "AGENTS.md",
        "docs/AGENTS.md",
        "docs/design.md",
        "features/AGENTS.md",
        "features/support/AGENTS.md",
        "skills/AGENTS.md",
        "skills/bonsai/SKILL.md",
        "skills/experience-design/SKILL.md",
        "src/AGENTS.md",
        "src/report/AGENTS.md",
        "test/AGENTS.md",
        "test/native/AGENTS.md"
      ],
      "content": ["docs/verification.md", "skills/bonsai/reference/verification.md"]
    },
    "copies": { "skills/bonsai/reference/verification.md": "docs/verification.md" }
  }
}
```

1. Replay with `bonsai history root-check.json --budget proposed-budget.json --json`.
   Preserve the observed raw verdict and the weighted projection together. Record
   raw tokens and token overage alongside projected cost units and cost-unit
   overage. Both columns use the baseline's authorized surface. Use
   `--policy proposed-bonsai.json` with the full proposed configuration to
   confirm continuity of the non-budget settings.
2. Before considering a transition, obtain a fresh full check of the same Git
   tree under the immutable proposed policy revision. With the proposal saved
   as `bonsai.json` in a separate review commit, use
   `bonsai check --intent-base "$PROPOSED_POLICY_SHA" --no-report --json`
   from the measured checkout. Keep the same checker, toolchain, maintained
   scope, verification profile, obligations, and deadline. Reconcile the full
   inventory, the raw count, the projected charge and ceiling, and the actual
   verdict. Review per-file reasons and charges, including the canonical copy
   digest and full-weight proof. A charge change on this tree measures
   accounting. Attribute later savings to source changes only across
   comparable trees under the same reviewed rules.
3. Keep activation separate. Submit the paired reports, declaration review,
   and calibration findings to the protected policy review before changing
   `bonsai.json`. Review the ceiling and chosen unit explicitly. Retain the
   raw baseline, the weighted target, and the actual release or integration
   verdict for the handoff. A trial fit carries advisory status.

### Observed candidate calibration

The advisory comparison for unmerged PR #71 candidate `a30fca2` measured the
same Git tree `156ad348798feb56212abf8d9688fd8ba1a58897` twice. Both full checks
rejected solely on size, at 744,370 of 24,371 tokens under `raw-v1` and 756,334
of 24,371 cost units under the unapproved `weighted-v2` draft above. Each run
completed analysis, passed 337 of 337 observations, and recorded 91 surface
pairs and zero unrooted components. [Paired reports](https://github.com/jiggy/bonsai/actions/runs/48773786000/artifacts/16516149326) [Assurance comparison](https://github.com/jiggy/bonsai/actions/runs/48774254098/artifacts/16518120296)
