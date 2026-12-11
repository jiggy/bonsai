# Purpose

Specify Bonsai’s observable stakeholder rules as executable Gherkin examples.

## Ownership

- `check.feature`, `accounting.feature` and `evidence.feature` own gate admission, structural
  policy, whole-inventory cost, independent observations and verifiable execution and shutdown.
  History keeps the observed rejection separate from projected fit. Scoped coverage requires every
  selected production file even if a narrower report claims 100%.
- `ancestry.feature`, `authorize-scope.feature`, `inspect.feature` and `product-review.feature`
  own ancestry, authorized scope and continuing obligations, read-only review and withdrawal, and
  experimental findings. Keep existing obligations visible when intent links are unknown.
- `project.feature`, `ux.feature`, `discover.feature` and `report.feature` own adoption,
  diagnostics and automation, metadata and completions, and saved verdicts with explicit report
  opt-out.
- `adoption-python.feature` and `adoption-rust.feature` cover their native bindings through the same
  gate. Keep their setup in separate feature groups. Rust requires the
  [pinned tools](../docs/standalone-rust.md) and uses the existing check exit and status
  observations.
- `github-action.feature` covers the PR allowance gate, protected base policy and incomplete
  verification. Its canonical action is `jiggy/bonsai`.
- `integrations.feature` covers publisher vocabulary, independent deliverables and selected route
  ancestry. The HTTP example distinguishes a missing route from a connected handler with the wrong
  response.
- Root `bonsai.bindings.ts` connects public actions to `support/actions.ts`.

## Local Contracts

Apply the root [BDD workflow](../docs/bdd.md). Keep expected results and meaningful fixture context
in features and assert actual public results or independent effects. Keep protocol, compiler,
schema, presentation and scheduler permutations in [technical regressions](../test/AGENTS.md).
Preserve their coverage during migrations.

## Work Guidance

- Keep each comparative command’s inputs and observations explicit. Group adjacent alternatives
  under one rule or recovery journey, preserving action order and individual observations. Each call
  owns a fresh consuming project and evidence.
- Keep independent scope decisions in their own feature group. Retain the selected profiles for
  fresh-state examples, and give each interruption its own held-work project with the original
  capacity and deadline. Scenario scheduling supplies no execution-order guarantee in isolated mode.

## Verification

`bun run test:features` executes the committed contracts and checks their assertions.

## Child DOX Index

- [support/AGENTS.md](support/AGENTS.md) owns disposable projects, real CLI launches, factual
  observations and public command bindings.
