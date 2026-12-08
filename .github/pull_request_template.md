## Behavior

Classify the change before choosing acceptance examples: a new or changed product
rule, a missing meaningful example of an existing rule, or a technical regression.
Describe the stakeholder, agreed rule, and observable consequence. For each added
BDD scenario, explain the decision boundary the current examples do not cover.
For a technical fix, name the existing promise and technical tests; a new syntax
or protocol case does not by itself require a product scenario.

## Specifications and regressions

Explain why any acceptance examples belong in BDD and would survive an internal
redesign. List the technical tests for compiler, protocol, schema, presentation,
or race details. When moving assertions between layers, name their destinations.

Record the meaningful red/green evidence, or the control/fault/restored-control
evidence for retrospective coverage. See [the BDD workflow](https://github.com/jiggy/bonsai/blob/main/docs/bdd.md).

## Scope approval

For a material addition, change, or withdrawal of a product promise, link the
maintainer’s scope decision and the affected commitments and scenarios. For an
enforced scope change, follow the [scope approval checklist](https://github.com/jiggy/bonsai/blob/main/docs/adoption.md#authorize-product-scope)
and link the reviewed replacement plan. Link the fresh code-owner approval for
changes to [protected policy](https://github.com/jiggy/bonsai/blob/main/docs/github-action.md#protect-the-reviewed-policy).

For changes that expose or close an experiment, link the decision record with
its outcome, measurement definition, and decision rule. Name the review owner,
exposure bounds, and stop or rollback path. At closeout, link the findings and
decision and name any obligations that delay cleanup. [Experiment workflow](https://github.com/jiggy/bonsai/blob/main/docs/agent-workflow.md#release-and-review-a-product-experiment)

## Bonsai impact

Report contract surface and ceiling separately from retained size and the actual
gate verdict. Justify each new action–selector pair as a product observation;
extra diagnostics, fixture aliases, and implementation details do not establish
new product scope. State any deliberate policy change separately.

## Validation

Include a Changesets note for changes to shipped behavior. See the
[release workflow](https://github.com/jiggy/bonsai/blob/main/docs/releases.md).

List commands and results, including relevant skips or unresolved limitations.
Record the full commit SHA of the exact integrated candidate and link the
matching check job or saved report. Record the reviewed base SHA when the check
uses protected policy. Recheck and update the result after the integrated tree
changes. Mark the integrated check as pending if it has yet to run.
