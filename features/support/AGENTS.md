# Purpose

Arrange independent projects and observe the actual Bonsai CLI and reusable GitHub Action.

## Ownership

- `cli.ts` launches real commands. JSON-only `invoke` arrangements use `--no-report`. Report
  examples preserve their default, explicit and disabled output paths. `project.ts` owns disposable
  fixtures. `actions.ts` binds public commands and loads only the selected fixture through literal
  local imports.
- `github-action.ts` runs the composite’s entry point against an independent Git project and returns
  real exit codes and outputs. The trusted-budget fixture’s symlink stays outside the checkout.
  Clean up both paths and let the CLI resolve identity.
- `integrations.ts` arranges separate publisher deliverables, literal Jig routes and a real HTTP
  Request/Response through a maintained bridge and named re-export. Return real CLI facts and
  independently read context and invocation markers. Type-only Jig fixtures establish static facts.
  Installed-framework qualification belongs in the explicit smoke.
- `intent.ts` exercises actual Python consumers, recorded fingerprints and committed Git bases for
  replay and independent moves. Keep withdrawal and review observations grounded in effective
  reports and authored intent, including shared behavior, declared dependents, continuing
  obligations, flags, and history after pruning.

## Local Contracts

- Follow the root [BDD workflow](../../docs/bdd.md). Support arranges, runs and observes. Use
  actual CLI and native analysis, and keep expectations and acceptance decisions in the features and
  checker. Keep test modules outside acceptance imports. Prefer raw reports and independently
  verified effects to synthesized verdicts.
- Clean up fixtures in `finally`. Keep markers and traces outside maintained fixture inputs and
  reports. Neither `BONSAI_SPEC_TRACE` nor `BONSAI_SPEC_CASES` changes the verdict. Trace
  asynchronous and synchronous commands and correlate case labels by PID and time.
- Use named imports, fixed module-relative entry points and explicit subprocess options so the
  source adapter can trace real dependencies.
- For JSON and execution examples, disable incidental report writes where the artifact is outside
  the observation. Report examples run their explicit modes and read actual saved bytes. Restore
  read-only fixture permissions before cleanup.
- Preserve stateless serial fixture checks where selected, including Rust and control-depth.
  Dedicated fresh-state and interruption fixtures and the outer root gate use isolated verification.
  The interruption barrier must observe live lanes before the fixture’s 1.5-second expiry. Infer
  waiting work from observed starts. Keep the saved root deadline and scope.
- History saves a real rejection and asks the public history command to price it. Accounting checks
  base and pruned revisions under the same reviewed policy. Evidence mutation returns the real check
  report. UX fixtures preserve canonical facts across output and copied retries. Basic fixtures
  distinguish application loading, handler execution and complete requirement order.
- Supporting fixtures use real Bun assertions and compatible report records. The scoped-coverage
  fixture uses actual executed-function counters and omits the selected module in the negative case.
  Reserve installed coverage or runner qualification for the explicit pinned technical smoke.

## Work Guidance

Keep feature prose responsible for fixture meaning and expected outcomes. Leave syntax permutations
and exact report layout to technical tests.

## Verification

Use `bun run test:specs -- --scenario NAME` for focused examples, `bun run test:features` for the
complete root and archive checks, and `bun run test:spec-sensitivity` for controlled product faults.
See the [BDD guide](../../docs/bdd.md#implement-and-verify-the-agreed-rule).

## Child DOX Index

None. This file owns the full subtree.
