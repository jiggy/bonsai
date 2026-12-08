# Work within a Bonsai budget

Deliver required product behavior within the project's retained-code allowance. Start from the user's complete outcome and use measured changes to earn headroom.

## 1. Establish product intent

Identify whose job the change serves, when the need arises, and what you have observed or still assume about it. Check existing promises, obligations, and what the user has authorized. Describe the simplest complete journey from request to useful result and what can be removed or replaced while preserving it. A work item or existing feature prose can hold these decisions. For a project example, see [Bonsai's product intent](https://github.com/jiggy/bonsai/blob/main/docs/product.md).

Use ordinary review and fresh verification for bug fixes, code replacement, and stronger examples within an existing promise. When the change materially adds, changes, or withdraws a promise, get one human scope decision covering all affected observations. An existing decision suffices when it covers the proposed scope.

Product evidence comes from observed use or outcomes in the relevant context. A commitment records what stakeholders have agreed to provide. Fresh implementation evidence shows how the candidate performed against its required checks.

### Bound experiments and review commitments

For an experiment, state the assumption and agree on who may use it, what it may affect, and when or on what result you will review it. When one bet depends on another, state which result it needs and sequence the decisions accordingly. Let the team choose how many independent bets to run.

Start with what people already do to get the outcome. State the workaround you observed, or mark it as an assumption. Before running the experiment, record what result would support the proposed change, what would count against it, and which alternatives the comparison needs to distinguish. Use the smallest trial that can inform the decision. [Nikita Bier on latent demand and conditional validation](https://www.lennysnewsletter.com/p/how-to-consistently-go-viral-nikita-bier)

At review, use evidence from that scope to decide whether to revise the experiment, stop it, or deliberately make a promise with agreed boundaries. Keep the findings and their limitations after the experiment ends. Keep stable commitments while they serve the job and meet obligations. Revisit them when use, obligations, or support costs warrant it. A review condition prompts a decision. Promised behavior stays owed until an authorized change takes effect.

Before a retirement decision, use `bonsai impact <commitment> --json` to locate
observations and production components whose ancestry would disappear. Check
the active obligation and the shared behavior that will survive. After approval,
apply the scoped change and measure actual retained savings with a fresh check.
[Lifecycle example](adoption.md#review-experiments-and-retire-commitments)

A decision to keep a promise can leave its implementation intact. Leave mature components in place while they reliably fulfill their obligations and remain understandable and replaceable. Harden or replace them when a concrete need or maintenance burden warrants it.

When a component's expected lifetime affects how it should change, use its existing design note to record the responsibility, the relevant contracts, and the conditions for hardening or removal. A sketch needs a narrow question and a way to remove it. An evolving component needs a boundary its callers can keep while its internals change. A stable component needs a credible reason to disturb it. Use these as review prompts at component boundaries. The same source cost applies at every stage.

For retirement or migration, identify affected users, data, and dependencies. Verify the transition and preserve behavior and checks that are still owed. Remove obsolete code and exclusive support only after checking what the remaining journeys need.

### Choose the complete delivery slice

Choose the smallest system that completes the agreed journey and keep independently changing parts replaceable. Agree on examples of successful delivery and important rejection or recovery cases whose meaning survives a replacement implementation. Identify the real application boundary, outside-world arrangements, and observable deliverables.

Work from that acceptance example through the missing behavior. Use fixtures to arrange unavailable outside systems and run the real application to produce and observe the outcome. Let the slice expose the need for lower-level contracts and technical tests. Inspect the assembled result before expanding. When a stage fails, repair the smallest responsible boundary and exercise the whole journey again.

## 2. Establish the gate

Locate the project's agent instructions, `bonsai.json`, executable bindings, and existing Bonsai command or CI invocation. Identify the effective policy, maintained inventory, checker version, and base revision used for acceptance.

For first-time adoption, read [Set up a project](adoption.md). Finish that branch with a passing baseline and a demonstrated rejection before returning here.

Check the installed version with `bonsai version` and `bonsai --help`. Use the [supported scope](usage.md#limits-and-next-steps) and [Python adapter](usage.md#native-python-projects) to select a supported boundary. TypeScript uses named handlers; `.py` bindings select the bounded native Python adapter. The Rust TypeScript backend does not imply support for authored Rust. `check` executes application code; use the project's approved execution environment.

**Done:** you can name the exact command, inventory, and policy governing this change. Record any gap between the requested project scope and what the adapter can analyze.

## 3. Measure the starting point

Run the project's gate with JSON output. If no wrapper exists, run the installed Bonsai release from the consuming project's root:

```sh
bonsai check --json
```

Preserve any `--root`, `--base`, `--intent-base`, or `--policy` arguments required by the project's acceptance command. Read the exit status and the report: normal results contain `decision` and `snapshot`; setup errors report `status: incomplete` with a string `error` and actionable metadata on stderr.

Record retained size, ceiling, required reduction, contract surface, violations, and individual required-check outcomes, including every configured supporting runner and quality floor. A pre-existing failure remains a blocker to claiming acceptance.

**Done:** the starting result and every reported blocker are accounted for. If execution is unavailable, record the concrete missing prerequisite and continue work that does not depend on its result.

## 4. Specify, implement, and prune

Refine the selected journey into the fewest stakeholder rules and examples needed for this slice. Safety and rejection cases qualify when users depend on them. Gherkin, public JSON, actual application execution, and red/green alone do not establish BDD.

Put those rules and expected outcomes in executable contracts connected to actual application handlers. Explain context in feature prose; fixture identifiers alone cannot carry the requirement. Keep canonical public actions and domain observations. Do not replace technical fields with friendly aliases or an opaque `scenarioPassed` oracle. See [the adoption example](adoption.md#4-connect-one-real-behavior) for the supported invocation/response grammar; arbitrary `Given` steps do not execute.

For new or changed behavior, write or reuse the acceptance example before implementation. Run it and identify a failure caused by the missing or incorrect product behavior; a broken fixture, missing binding, or unavailable checker does not establish that red step. Implement the smallest passing change, then refactor under the same observations. Use the project's focused acceptance runner when available, followed by the complete Bonsai gate.

When specifying behavior that already works, establish a green control and use an isolated, reversible product fault or rejection probe to show that the intended observation detects the violation. Restore and rerun the control. Report this as retrospective coverage rather than claiming a spec-first failure. Fault sensitivity establishes detection of that fault, not BDD quality. Fixtures arrange, execute, and observe domain facts; they must not calculate expected verdicts or manufacture passed checks.

Keep implementation identities, incidental report layout, compiler diagnostics, protocol details, and performance proofs in technical tests. A public compatibility promise can warrant a product feature. Preserve product promises and technical regression assertions during migration. Record the tests receiving moved assertions and run them.

Bonsai counts every maintained `.feature` file, including one placed under `test/`. Keep technical cases in test-source data or disposable generated projects rather than moving them to another maintained `.feature` path. The technical tests and support themselves remain charged.

For a refactor or technical regression with no product behavior change, say so and use the relevant tests. Do not invent a new product feature for that work.

Keep names as short as the application domain permits without ambiguity about a component's role. Use domain verbs and objects when both are needed. Reuse canonical public action names across examples; a new label does not establish a new product capability.

Choose a consistent level of abstraction for the application. Within that level, split responsibilities as far as each resulting piece remains a meaningful capability and the split benefits a caller, maintainer, or future replacement. Apply the same test to the smaller pieces. A function or file boundary alone does not justify another component, public action, or wrapper.

Keep independent concerns independently replaceable. Give components explicit inputs, results, and dependencies; keep orchestration separate from the domain decisions it coordinates. Put a responsibility where it can be understood and changed with the fewest unrelated assumptions. Judge a split by the total burden on its users, including glue, configuration, tests, and documentation.

When reviewing a replacement, ask a maintainer to explain the component's responsibility, which public obligations depend on it, and which callers or data would need to move. Use existing contract paths and exercise the same user journey after the change. Review those concrete findings alongside retained size and any configured structural policy. [Dan North on replaceability and comprehension](https://dannorth.net/talks/#microservices-software-that-fits-in-your-head)

**Example:** In an order application, `price-order` can communicate more than `price`. Pricing and fulfillment may deserve separate components when each is useful and changes independently. A private formatting helper may remain inside either component. These are domain judgments, not required component names or a prescribed decomposition.

Retain code through contract ancestry. Before adding an abstraction, inspect the existing dependency path for a smaller extension. For an unnecessary layer, rewire its callers, preserve meaningful assertions, and remove the obsolete code and exclusive support together.

Review each added action–observation pair for its stakeholder rule and authorized scope. Projects in intent review mode can trace stories and see plan fingerprints without changing capacity. In enforce mode, reviewed executable scenarios supply a single deduplicated action–selector surface. For protected changes and transitions, use the [scope approval workflow](adoption.md#authorize-product-scope). Reviewers still decide which promises serve a user job. [BDD](bdd.md#review-what-earns-allowance)

Read `decision.capacity` to see which share of that ceiling remains backed by lasting promises after temporary work is withdrawn. When a trial or migration concludes, review the surviving commitments and check the complete candidate again. Measure the capacity change and retained-code deletion separately.

Every required observation still needs fresh verification, including when its pair is shared. Technical tests grant no product scope and cannot justify otherwise unrooted production code. Inspect ancestry as a structural connection and use verification to establish observed behavior.

Keep the governing inventory and policy intact while implementing ordinary features or compaction. Treat a requested rule change as an explicit policy change, with its effect reported separately. Never manufacture external promises or remove required assertions to obtain a pass.

**Done:** the stakeholder rule and examples meet that review bar, meaningful red/green or control/probe evidence is recorded, moved regression assertions retain verified destinations, and added retained components have contract connections. Report surface/allowance changes separately from actual code savings; moving assertions can lower allowance without reducing retained code.

## 5. Resolve the verdict

Rerun the same gate against the changed candidate. Use its result to choose the next action:

| Result | Action | Completion criterion |
| --- | --- | --- |
| `reject`: size | Reclaim at least `requiredReduction` through actual deletion, inlining, consolidation, or a smaller implementation. Whole-file retained totals determine savings. | A fresh measurement fits the ceiling. |
| `reject`: ancestry | Run `explain` for each reported component. Delete unsupported scope, repair its real executable connection, or restore a contract required by the authorized behavior. | Every retained component has contract ancestry. |
| `reject`: assertion, supporting verification, quality floor, or feedback time | Repair the behavior or required verification while preserving every obligation and reviewed floor. | All required checks pass within the configured deadline. |
| `incomplete` | Resolve the reported missing binding, unsupported syntax, analysis error, interrupted execution, changed files, or missing evidence. | A complete report evaluates the current candidate. |
| `pass` | Run the project's other required checks. | The gate and those checks pass for the final candidate. |

For a component investigation, use the project's wrapper or:

```sh
bonsai explain 'src/orders.ts#placeOrder'
```

Substitute an actual reported component or file. `explain` performs static analysis; it does not verify behavior. Its ancestry and relationship references guide inspection, while a fresh `check` establishes acceptance. Recheck after every subsequent change to the candidate.

If the remaining blocker requires a new adapter, a product decision, or a policy decision outside the task's authority, report the exact gap and the decision needed. Keep rejection and incompleteness visible until resolved.

### Verify parallel work together

When work runs in parallel, one steward coordinates intent and resolves conflicts across changes. Give each worker an outcome, the promises to preserve, and any dependencies on another change. Review potential overlap before integrating work. Treat cost estimates as advisory. Everyone works under one global ceiling without agent or feature quotas or reservations. Shared code counts once at its full retained cost. The steward runs the same gate on the exact integrated candidate and uses that result for acceptance. Recheck after the integrated tree changes before relying on its measurements or evidence.

## 6. Report the result

Report the final verdict, retained size versus ceiling, measured change from the baseline, required checks passed, and other project checks run. State unresolved violations and unsupported scope explicitly. When scope changes or an experiment is reviewed, record the product evidence and resulting decision alongside the verification results. Exit **0** means pass, **1** reject, and **2** incomplete or invalid input. Claim a pass only with fresh evidence for the final candidate.

Unit-test ancestry remains a static association. Preserve the project's required suites. For releases with supporting runners, read [supporting verification](verification.md) and configure its concrete Vitest JSON, Cucumber Messages, or Stryker JSON adapter; coverage and mutation floors remain explicit policy requirements. Missing, stale, skipped, failed, or insufficient required results block acceptance and earn no allowance. Regenerate old evidence when its schema or execution context changes. Checker/toolchain content identities bind local facts; they do not authenticate hostile execution. Trusted merge enforcement still requires a separate protected deployment.
