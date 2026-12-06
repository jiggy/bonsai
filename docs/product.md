# Bonsai product intent

Bonsai helps teams keep the behavior they promise while limiting the code they
have to maintain. Its initial audience is repository maintainers who decide what
a project supports and developers who change it, including those working with
coding agents. The CLI and GitHub Action bring the same contract and allowance
checks into the team's Git workflow. [Design](design.md) · [Supported scope](../README.md#limits-and-next-steps)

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
supplies the policy and inventory by default. The maintainer still decides
whether the proposed contracts express the right promises.
[Only a complete candidate within the base allowance permits a pull request](../features/github-action.feature) ·
[BDD review](bdd.md#review-what-earns-allowance)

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

## Review pilot

Would short links from a proposed change to its product intent and executable
contracts improve a Bonsai maintainer's scope decision compared with the current
review material? The pilot has yet to run. The pull request template already asks
for the stakeholder rule, examples, and verification results. A reviewer could
reconstruct why a promise exists from those materials and Git history. Whether
maintainers use that approach or find it costly is open.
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
  omits a required file. [Coverage change](https://github.com/jiggy/bonsai/commit/0f44d5eab704c0eb3a692597d0e26da9099ffb69)
- **Implementation replacement.** Review the selective span indexing change
  in the native collector and its accompanying tests. Decide what evidence is
  sufficient to adopt that replacement. [Collector change](https://github.com/jiggy/bonsai/commit/47b6e8b101a4a2437ad13fedb295a5bfb0524609)
- **Proposed withdrawal.** Start from the accounting change that moved a
  technical evidence-count assertion. As a counterfactual, also remove the
  sample's second price observation and adjust the technical count. Decide
  whether the resulting change can proceed as a test migration.
  [Accounting change](https://github.com/jiggy/bonsai/commit/d52a0aa14d6f0f82b1dad8fa18d0951a4a100282)

Before reviewing any case, the maintainer records what would count as a
meaningful improvement, such as catching a missed obligation that affects scope,
and how much authoring, review, and upkeep time it can justify. Look for an
improvement in a material decision alongside correct handling of the ordinary
replacement. Adopt the links in PR review if the results meet that rule, extend
the pilot to resolve a specific question, or stop if the benefit falls short or
the cost is too high. Record the result as inconclusive if the comparison cannot
establish whether the rule was met. Decide separately whether to opt into
checker enforcement for Bonsai's own contracts.
