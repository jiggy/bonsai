# Bonsai product intent

Bonsai helps teams learn which behavior is worth keeping, honor the promises
they make, and limit the code they maintain. It serves maintainers who decide
what a project supports and developers who change it, including those working
with coding agents. The CLI and GitHub Action bring the same contract and
allowance checks into the team's Git workflow. [Design](design.md) · [Supported scope](usage.md#limits-and-next-steps)

Use the executable obligations to evaluate replacements and keep the code
understandable at the level where a maintainer needs to change it. Make only the
product commitments that the audience needs and the team is prepared to honor.
Start a trial when evidence could change the decision. Retain the finding when
the trial ends, even if the implementation is removed.

## Current promises

Bonsai measures the full cost of the maintained inventory, including unrooted
source, tests, and shared wrappers. The checker counts unique pairs of literal
action names and normalized response selectors toward one global allowance.
Repeating an example earns no extra allowance, and each declared observation
still has to run. Product contracts establish static ancestry for production
code. Unit tests can inherit that ancestry and cannot grant it to otherwise
unsupported code.
[Duplicate and split contracts keep every invocation without earning more allowance](../features/accounting.feature) ·
[Testing production code does not create contract ancestry](../features/ancestry.feature)

## Review a proposed change

When a pull request changes a promise or replaces its implementation, a Bonsai
maintainer needs to decide which obligations to keep and what the change must
demonstrate. They review the feature diff and explicitly authorize any change to
supported scope. A passing check supplies evidence for the candidate's declared
behavior under the effective policy. With `--base`, the reviewed Git revision
supplies the policy and inventory by default and enables a full historical
comparison. `--intent-base` compiles just the historical plan for scope
approval. The maintainer still decides whether the proposed contracts express
the right promises.
[Only a complete candidate within the base allowance permits a pull request](../features/github-action.feature) ·
[BDD review](bdd.md#review-what-earns-allowance) ·
[Protect the reviewed policy](github-action.md#protect-the-reviewed-policy)

## Deliver required behavior within the allowance

When a developer implements an agreed rule or simplifies an existing path, they
need a candidate that satisfies every required observation and fits the reviewed
ceiling. Use executable examples against real handlers and keep technical tests
for their own regressions. If a working change exceeds the ceiling, simplify or
prune the implementation and rerun the same gate with the required behavior
intact. Report changes in allowance separately from actual retained-code savings.
[Pruning obsolete source makes the unchanged allowance sufficient](../features/accounting.feature) ·
[Agent workflow](agent-workflow.md)

The checkout's review-mode intent connects this use case to Bonsai's accounting
contracts. From a Bonsai checkout, trace the support component from its executable
observations through the commitment, user job, and product purpose.

```sh
bun run bonsai explain 'features/support/accounting.ts#checkAccounting' --json
```

## Investigate a blocked check

When a check rejects a change or ends incomplete, a developer needs to know what
to repair before retrying. A complete check can reject incorrect behavior,
unjustified code, or excess retained cost. Missing or mismatched evidence blocks
acceptance. Use `bonsai explain` to inspect a reported component's connections to
its contracts without running application handlers. Restore a required contract
connection, repair behavior, prune code, or resolve missing evidence according
to the reported cause. Then check the candidate again.
[Completed checks reject incorrect behavior, unjustified code, and excess retained cost](../features/check.feature) ·
[Changing maintained inputs invalidates otherwise passing observations](../features/evidence.feature) ·
[Read-only explanations distinguish a contracted handler from a missing component](../features/inspect.feature)

## Evolve the product and implementation

Purpose and user needs provide continuity across product revisions. Evidence
accumulates as teams learn which outcomes matter and under which conditions.
Maintainers use that evidence to decide which behavior to keep, revise, or
withdraw. Each commitment can outlive several implementations.

- **Behavioral evidence** shows whether the candidate fulfills its executable
  promises. Bonsai uses fresh verification, ancestry, and retained size for merge admission.
- **Operational evidence** shows whether exposure is safe and sustainable. The
  release owner uses it to set rollout, recovery, and spending limits.
- **Product evidence** shows whether the behavior helps people achieve the
  intended outcome. The maintainer uses it to decide whether to keep, revise,
  or withdraw an experimental promise.

Collect live evidence in the systems that run the application and link it from
the decision record. Established obligations still justify retention while
people rely on them. [Release and review a product experiment](agent-workflow.md#release-and-review-a-product-experiment)

Product review groups open decisions by commitment, including retirement while
users are still owed behavior. It keeps records from established trials as
experiment history and shows sources and limitations alongside the actual check
verdict. [See which commitments need review](../features/product-review.feature)

An experiment can improve the intended outcome and breach its operating
limit. Product review prompts the maintainer to review the guardrail while
keeping the supporting product evidence visible. [Review an operational breach](../features/product-review.feature)

An optional objective puts experiments aimed at the same outcome in one place.
Reviewers can see the shared metric definition and the separate decisions that
each experiment's findings call for. Ungrouped commitments also show their
recorded product and operational findings. Direct upstream records show the
commitment's lifecycle state, evidence, and operating findings. Use the linked
decision record to determine what the dependency needs and whether it is ready.
[Configure a shared objective](adoption.md#review-experiments-and-retire-commitments)

Before proposing another trial, a maintainer can look up an objective's past
experiments and recover their product and operational findings, limitations,
and linked decision records. The same lookup shows current records for linked
experimental and retiring commitments alongside the past experiments.
A retired inconclusive trial still records what the team could establish,
even after the variant's code and contracts have been removed. Keep distinct
trial records in the project's existing decision log when revising a bet.
[Find what earlier trials taught after pruning a variant](../features/product-review.feature)

```mermaid
flowchart TD
  Need[Purpose and user needs] --> Bet[Bounded experiment]
  Bet --> Findings[Evidence and limitations]
  Findings --> Review{Product decision}
  Review -->|Revise| Bet
  Review -->|Commit| Promise[Current commitment]
  Review -->|Stop| History[Retain the learning]
  Promise --> Contracts[Executable behavior and obligations]
  Contracts --> Code[Current implementation]
  Code -->|Simplify or replace| Replacement[Replacement implementation]
  Replacement -->|Satisfy the same behavior| Contracts
  Promise -->|Withdraw after migration| History
```

An established capability may keep the code from its first experiment. Revisit
that choice when the code is hard to understand, misses a responsibility, or
blocks a change that serves the user. An experiment can need robust code from
day one when people rely on the result. [Experiments and retirement](adoption.md#review-experiments-and-retire-commitments) · [Component review](agent-workflow.md#1-establish-product-intent)

Before withdrawing a promise, a maintainer can inspect its current observations,
the production components that would lose ancestry, shared behavior, directly
declared dependents, and the projected global allowance. Use that result to
choose the migration and scope decision. [Withdrawal preview](adoption.md#review-experiments-and-retire-commitments) ·
[Inspect what retiring a pickup commitment would leave unsupported](../features/inspect.feature)

## Review pilot

Would short links from a proposed change to its product intent and executable
contracts help a Bonsai maintainer find an obligation or make a better scope
decision? The pull request template already asks for the stakeholder rule,
examples, and verification results.
[Pull request template](../.github/pull_request_template.md)

- **New promise.** Review the new opt-in maintained-production coverage rule.
  Decide what the maintainer needs the configured check to do when coverage
  omits a required file. [Coverage change](https://github.com/jiggy/bonsai/commit/0f44d5eab704c0eb3a692597d0e26da9099ffb69)
- **Implementation replacement.** Review the selective span indexing change
  in the native collector and its accompanying tests. Decide what evidence is
  sufficient to adopt that replacement. [Collector change](https://github.com/jiggy/bonsai/commit/47b6e8b101a4a2437ad13fedb295a5bfb0524609)
- **Proposed withdrawal.** Start from the accounting change that moved a
  technical evidence-count assertion. As a counterfactual, also remove the
  sample's second price observation and adjust the technical count. Decide
  whether the resulting change can proceed as a test migration.
  [Accounting change](https://github.com/jiggy/bonsai/commit/d52a0aa14d6f0f82b1dad8fa18d0951a4a100282)

### Agent rehearsal

Two agents independently reviewed the three cases using the same source
excerpts. For each case, one packet added a brief intent note with links. Both
agents classified all three changes the same way. Both found that deleting the
second price assertion would stop verifying that sample input `1` returns
`20` at `items[1].price`, even though the normalized allowance surface stays
the same. The intent note named the commitment behind that requirement.
The agents worked from prepared excerpts. The comparison leaves ordinary
repository navigation, maintainer review time, and link upkeep unmeasured.

### Enforcement rehearsal

In two disposable Python Git repositories, the earlier approval prototype accepted a
rename that preserved scenario order. The gate rejected an independent file
move for changing order. Both observations passed and the allowance stayed the
same. Reversing two serial scenarios that shared state caused an observation to
fail.

Adding another passing example within an existing promise kept one normalized
pair and the same ceiling. The prototype required a new approved plan.
Preauthorizing it, landing the example, and reconciling the policy took three
commits, including two policy changes, and four successful local checks.
The trial measured workflow steps. Maintainer review effort remains open.
The current isolated verifier preserves approval for reordering the same
scenarios. Serial verification still requires the approved order.
[Evaluated prototype](https://github.com/jiggy/bonsai/pull/37/commits/7abc49a56d86f02ca564bde88d1a5b8ed4d8956b)

### Maintainer comparison

The intended outcome is for maintainers to find consequential obligations
before deciding whether a change is within scope. Measure minutes from opening
the pull request to recording the affected obligation with a source and a scope
decision. Record the time to prepare or update the links separately so the
comparison includes their upkeep.

Use the existing Git review process on a real pull request with ordinary
repository access. Give two independent reviewers the same PR material and one
of them the relevant intent and scenario links. Vary who gets the links across
cases. Record the linked and unlinked observations on the same candidate
revision, the reviewers' familiarity, and the measured times.

The rule supports using intent links if the linked review catches a confirmed
material obligation missed by the unlinked review, or reaches the same correct
scope decision and saves more review time than the links cost to maintain.
Comparable reviews with neither gain contradict the hypothesis. Treat missing
measurements, incomparable reviews, or unresolved disagreement about the
obligation as inconclusive.

The [agent rehearsal](#agent-rehearsal) found the same scope decisions in
prepared excerpts. It left navigation time and upkeep unmeasured, so the
finding is inconclusive. Apply the saved rule to fresh maintainer observations
before deciding whether to establish the commitment. Review enforcement
separately with a consuming team that needs a machine gate and can judge the
cost of approving routine example changes.
