# Bonsai product intent

Bonsai helps teams keep the behavior they promise while limiting the code they
have to maintain. Its initial audience is repository maintainers who decide what
a project supports and developers who change it, including those working with
coding agents. The CLI and GitHub Action bring the same contract and allowance
checks into the team's Git workflow. [Design](design.md) · [Supported scope](../README.md#limits-and-next-steps)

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
bun run bonsai explain 'features/support/accounting.ts#checkAccounting'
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
Maintainers act on that evidence by revising commitments deliberately. Each
commitment can outlive several implementations.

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

## Review pilot

Would short links from a proposed change to its product intent and executable
contracts improve a Bonsai maintainer's scope decision compared with the current
review material? The reviewer comparison has yet to run. The pull request
template already asks for the stakeholder rule, examples, and verification results.
A reviewer could reconstruct why a promise exists from those materials and Git
history. Whether maintainers use that approach or find it costly is open.
[Pull request template](../.github/pull_request_template.md)

Use the existing Git review process. A Bonsai maintainer who normally reviews
changes owns the scope decision and the pilot outcome. For each case, give two
independent reviewers the same PR description, diff, contracts, and available
check results. Give one reviewer the relevant intent and scenario links. Vary
the order and which reviewer gets the links. Ask each reviewer for their scope
decision, which obligations and evidence it depends on, and review time, before
sharing the expected outcomes or the other review. Record prior familiarity and
the time needed to prepare the links alongside the results.

- **New promise.** Review the new opt-in maintained-production coverage rule.
  Decide what the maintainer needs the configured check to do when coverage
  omits a required file. The scenario and maintained-production coverage guide
  identify the decision and the configured scope. [Coverage change](https://github.com/jiggy/bonsai/commit/0f44d5eab704c0eb3a692597d0e26da9099ffb69) ·
  [Omitted-module scenario](https://github.com/jiggy/bonsai/blob/0422d5866e769f0c12833719493be73077ab36fd/features/evidence.feature#L77-L85) ·
  [Coverage scope](verification.md#require-maintained-production-file-scope)
- **Implementation replacement.** Review the selective span indexing change
  in the native collector and its accompanying tests. Decide what evidence is
  sufficient to adopt that replacement. The technical tests show how to compare
  indexed spans with the full traversal and probe the fallback boundaries.
  [Collector change](https://github.com/jiggy/bonsai/commit/47b6e8b101a4a2437ad13fedb295a5bfb0524609) ·
  [Span indexing regressions](https://github.com/jiggy/bonsai/blob/0422d5866e769f0c12833719493be73077ab36fd/test/tsrs-collector.test.ts#L40-L142)
- **Proposed withdrawal.** Start from the accounting change that moved a
  technical evidence-count assertion. As a counterfactual, also remove the
  sample's second price observation and adjust the technical count. Decide
  whether the resulting change can proceed as a test migration.
  [Accounting change](https://github.com/jiggy/bonsai/commit/d52a0aa14d6f0f82b1dad8fa18d0951a4a100282)

In a local rehearsal of the withdrawal, the `global-allowance` link identified
the promise to verify every required example and its job, `deliver-behavior`.
The scenario identified both item positions as required. The fixture showed the
exact obligation at risk: sample input `1` must return `20` at `items[1].price`.
Removing it left the same two normalized pairs and both planned actions in
review mode, but reduced the planned observations from three to two. Read-only
`explain` identified the changed scenario as outside the original approved plan.
Changing the technical count alongside the edit would therefore withdraw part
of a promise and needs a scope decision. [Commitment and job](https://github.com/jiggy/bonsai/blob/0422d5866e769f0c12833719493be73077ab36fd/bonsai.json#L39-L57) ·
[Collection scenario](https://github.com/jiggy/bonsai/blob/0422d5866e769f0c12833719493be73077ab36fd/features/accounting.feature#L54-L63) ·
[Fixture observations](https://github.com/jiggy/bonsai/blob/0422d5866e769f0c12833719493be73077ab36fd/features/support/accounting.ts#L75-L82) ·
[Technical evidence count](https://github.com/jiggy/bonsai/blob/0422d5866e769f0c12833719493be73077ab36fd/test/accounting-contracts.test.ts#L38-L45)

The three cases have source and evidence links for a local review session.
Reviewer decisions, review times, and observed adopter outcomes remain to be
collected in the pilot.

Before reviewing any case, the maintainer records what would count as a
meaningful improvement, such as catching a missed obligation that affects scope,
and how much authoring, review, and upkeep time it can justify. Look for an
improvement in a material decision alongside correct handling of the ordinary
replacement. Adopt the links in PR review if the results meet that rule, extend
the pilot to resolve a specific question, or stop if the benefit falls short or
the cost is too high. Record the result as inconclusive if the comparison cannot
establish whether the rule was met. Decide separately whether to opt into
checker enforcement for Bonsai's own contracts.
