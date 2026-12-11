# Retained history

Save the full check report from a release, integrated revision, or policy
review. Use the existing history command to keep compact checkpoints beside
the reports you may need later. Record the full revision only if you know
which checkout produced the report. An immutable policy reference identifies
the configuration's Git commit and blob path when the check obtained its
policy there. A local file or a moving ref alone leaves that reference unknown.

History writes `bonsai-history-v2` and also reads existing v1 records. It
preserves the recorded verdict, retained size, ceiling, and required reduction.
An archived reclassification retains its explicit source label. The checkpoint
also records the evidence counts, feedback, and any available versioned
measurement, verification, authorization, scope, and policy identities. The
importer checks internal agreement, such as raw totals, weighted attribution,
overage arithmetic and observation receipts. Imported facts are advisory.
Report digests and Git labels support investigation and cannot attest execution.
New official releases retain the projection as `bonsai-checkpoint.json` with
its original CI run and attempt recorded in the release notes. [Release records](releases.md)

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
eligibility and copy proofs for its declared roles.

Compare neighboring records for discontinuities in scope, measurement,
classification, authorization, verification, and policy. A verification or
policy transition may explain differences in feedback or verdict even if scope
and raw measurement agree. With two known Git tree IDs and a compatible scope
and metric, a decline on a different tree measures a retained inventory
reduction. A charge change on the same tree is accounting. When tree identity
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

## Draft weighted proposal for the root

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

Review the role charges and copy pairs on a fresh full root measurement before
considering activation through protected policy review. The archive projections
show overage at every measured surface. The root's active policy and actual
verdicts remain as recorded. A proposed coefficient, copy, or scope change
needs its own evidence and review.
