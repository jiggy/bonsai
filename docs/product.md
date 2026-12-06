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

In two disposable Python Git repositories, Bonsai's prototype accepted a
rename that preserved scenario order. The gate rejected an independent file
move for changing order. Both observations passed and the allowance stayed the
same. Reversing two serial scenarios that shared state caused an observation to
fail.

Adding another passing example within an existing promise kept one normalized
pair and the same ceiling. The prototype required a new approved plan.
Preauthorizing it, landing the example, and reconciling the policy took three
commits, including two policy changes, and four successful local checks.
The trial measured workflow steps. Maintainer review effort remains open.
[Evaluated prototype](https://github.com/jiggy/bonsai/pull/37/commits/7abc49a56d86f02ca564bde88d1a5b8ed4d8956b)

### Maintainer comparison

Use the existing Git review process on a real pull request with ordinary
repository access. Give two independent reviewers the same PR material and one
of them the relevant intent and scenario links. Vary who gets the links across
cases. Record where each reviewer found the obligation, the scope decision they
made, their prior familiarity, and the time spent finding evidence, reviewing,
and preparing or updating the links.

Before the comparison, agree on what would justify the upkeep. A link should
help catch a material obligation or make the same obligation meaningfully quicker
to find, while ordinary replacements still receive ordinary engineering review.
Use those results to decide whether to adopt the links or try a read-only trace.
Review enforcement separately with a consuming team that needs a machine gate
and can judge the cost of reviewing routine example changes.
