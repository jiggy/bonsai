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

This process is a proposal for the Bonsai root while it carries inherited
overage. The active gate still evaluates and reports under the effective root
policy. Eligibility, if independently reviewed in a protected workflow, is a
separate disposition on a size rejection. Only freshly bound full reports
from an independently trusted run can support that disposition. [Protected publisher interface](github-trusted-review.md#review-a-bonsai-root-transition)

1. Assign an accountable maintainer, a UTC expiry, and one sustainable target
   under the reviewed global ceiling. End the condition at the first actual
   pass or at expiry. Keep both retained charge and the gap to target visible.
2. Obtain the fresh full report for the exact combined integration tree and the
   latest integrated root tree. Bind each report at a trusted execution boundary
   to the Bonsai repository, full commit and tree IDs, protected policy revision
   and effective configuration, checker and toolchain identities, candidate
   fingerprint, and requested verification profile. Require a completed run
   and successful reconciliation of the bound facts and its actual exit code.
   The checker and publisher need independent trust from the candidate and a
   sandbox that protects them and their evidence. This step requires a trusted
   execution deployment beyond current checkout CI.
3. Use the latest integrated tree as the base, even after a reduction. Require
   comparable scope, raw metric, classification and pricing rules, protected
   policy, and execution profile. Recheck under the same reviewed rules if the
   latest base report is unavailable or incomparable. Require current exact
   observation IDs, authorized intent where configured, complete supporting
   evidence, ancestry, and all other gate requirements on both trees.
4. Consider ordinary non-growth eligibility only while both full reports
   reject solely on measured retained size. The proposed tree's charge and
   its gap to the sustainable ceiling must each be at most the latest base's.
   Re-read the integrated base and obtain fresh bound evidence if the target
   moved. A failure, timeout, malformed report, stale binding, authorization
   mismatch, or another blocker ends the review with no eligibility.
5. Review a proposed increase separately, with the exact base and combined
   tree, measured increase, reason it is necessary, accountable approver,
   expiry, and reduction plan. Record an explicit revision-specific decision
   through existing protected review. An exception leaves the measured
   rejection and target visible and creates no allowance for later changes.
   Subsequent reviews use the latest integrated tree and still require
   a valid temporary condition.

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
