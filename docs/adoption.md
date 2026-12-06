# Set up a project

Use this guide when the project has no established Bonsai gate. First choose a useful end-to-end delivery slice with the [development workflow](agent-workflow.md#1-choose-the-complete-delivery-slice). Finish setup with a verified baseline and rejection probe.

## 1. Check applicability

Inspect the consuming project's language, module resolution, product entry points, and verification commands. Read the [adapter limits](../README.md#limits-and-next-steps) before deciding the scope of adoption.

TypeScript uses named handlers and a literal exported `actions` registry. [Native Python projects](../README.md#native-python-projects) use `.py` bindings with a literal `actions` dictionary and installed CPython within the documented version range. That adapter supports a bounded standard-library slice, not third-party Python frameworks or mixed-language applications. Bun remains the CLI runtime.

For HTTP routing, queues, dependency injection, side-effect registrations, general assets, or another language, identify the missing connection explicitly. Authored Rust is not supported by the production adapter. An in-process pilot can cover a real supported behavior, provided its report states that limited scope.

For a handler launching a Bun/Node child, read the [fixed child entry-point syntax](../README.md#fixed-child-entry-points). Literal module-relative URLs and immutable path aliases can
connect maintained TypeScript startup code without retaining unused exports.
Computed paths, shells, and arbitrary wrappers still need tracing support. Do not
add contracts merely to hide an unsupported connection.

**Done:** list the supported maintained scope and every unsupported boundary. A limited pilot is described as a pilot; whole-project adoption requires the intended scope to be analyzable.

## 2. Establish a reproducible checker

Reuse the project's installed checker when available. Otherwise install it once:

```sh
bun add --global @jigging/bonsai
bonsai --help
```

Run subsequent commands from the consuming project's root. Record `bonsai version`
and select an exact package version for CI. Supported TypeScript prebuilt platforms need
no Cargo or Rust compiler; see the [platform guide](native-prototype.md#install-and-run) for other targets.

TypeScript analysis uses the Rust TypeScript backend. Existing `--engine rust` commands work for TypeScript; `--engine typescript` is unsupported. Python selects its adapter from the `.py` binding file without an engine flag. Repair missing prerequisites within the documented platform support before adopting the gate.

**Done:** the checker runs independently of the consuming project's package scripts and its version is recorded.

## 3. Define the maintained inventory

Run `bonsai init` to create `bonsai.json` without writing the schema by hand. It discovers maintained paths, reuses conventional registries and contracts, and creates commented starters when absent. Existing files are preserved and project code never runs. The result lists exclusions and draft settings. Use the [configuration guide](../README.md#configuration-and-environment) and `bonsai config show` to inspect them. Include production code, contracts, bindings, relevant tests, fixtures, and maintained configuration within the declared adoption scope.

Compare the inventory against the actual tree. Every scoped maintained artifact must be accounted for; local dependencies must be included. Identify generated outputs and external dependencies deliberately. Rooting a symbol does not erase its file's retained cost, and excluding a troublesome directory narrows the gate's guarantee.

Review the initializer's saved `exclude` patterns as part of that scope. They
capture project Gitignore rules and default cache, lockfile, and nested-project
exclusions. Checks use the saved configuration, including the base version under
`--base`; later candidate ignore-file edits do not change the trusted scope.

Choose project-wide coefficients and a feedback deadline from the measured baseline and the project's intended constraint. The initializer's defaults and example numbers are starting points, not calibrated acceptance rules. Record the calibration rationale; keep the resulting acceptance policy stable during ordinary implementation work.

For releases with supporting runners, use [supporting verification](verification.md) to configure the concrete adapters and reviewed coverage or mutation floors under `runners`. Pin framework dependencies and define their test and coverage scope deliberately. Commands share the existing feedback deadline with product verification. Put fresh reports outside maintained inputs; report paths cannot overlap authored inventory. Supporting results grant no ancestry or allowance, and a configured requirement cannot be replaced by an unintegrated passing suite.

**Done:** each maintained path exists, the binding file is included, the scope has no unexplained exclusions, required verification is explicit, and the policy's initial allowance and deadline have a recorded rationale.

## 4. Connect one real behavior

Use the [contract and TypeScript binding example](../README.md#describe-behavior-once), or the [Python binding example](../README.md#native-python-projects), as the syntax reference. Adapt the example to a real product behavior and its actual named handler.

The literal `actions` registry serves both static resolution and runtime execution. Keep action identifiers and response selectors explicit. Put cases and expected outcomes in `.feature` files; Bonsai expands each example and owns the response assertions. Check the [supported grammar](../README.md#describe-behavior-once) before introducing other Gherkin forms.

Start with the complete useful journey: for example, a buyer places an available order and receives the correct items and payable total in a usable order record. Connect acceptance to the real handler and inspect that result before building ancillary validation infrastructure. Then add examples for boundaries that matter to the buyer. The following syntax example covers only the quantity rule; it supplements, rather than replaces, the successful order journey:

```gherkin
Feature: Place orders only for valid quantities
  Scenario Outline: Decide whether an order quantity is valid
    When I invoke "place-order" with {"quantity": <quantity>}
    Then response "status" equals "<status>"
    Examples:
      | quantity | status   |
      | 1        | accepted |
      | 0        | rejected |
      | 1.5      | rejected |
```

Register `place-order` to the actual application handler. Context belongs in explanatory prose and inputs; arbitrary domain `Given` steps are not supported by this DSL. The same product rule should survive a replacement implementation. Running application code, asserting public JSON, or putting a test in Gherkin does not by itself meet that bar.

Choose canonical external operation names and domain observations. Reuse them across fixture contexts and examples; do not relabel technical bookkeeping as product facts or introduce an opaque `scenarioPassed` flag. These examples earn one `place-order`/`status` pair while retaining every concrete obligation. The engine counts literal normalized pairs, so review every pair for product significance; semantic eligibility is not automatically enforced. Technical proofs and helper aliases must not create headroom.

Keep incidental schema layout, backend identities, exact compiler diagnostics, and similar proofs in technical tests. Preserve those regression assertions when moving them out of features, with recorded destinations and verified results. Public compatibility, safety, and rejection promises can warrant features when users depend on them. Report any resulting allowance reduction separately from actual code savings; all maintained tests and support still consume retained space.

For a new behavior, demonstrate its intended failing acceptance example before implementation. For existing behavior being adopted, begin with a green control and show a controlled violation is rejected. Keep that retrospective evidence distinct from a spec-first red step. Arrange data and invoke real handlers in bindings; leave expected outcomes and assertions in the contracts.

Run `bonsai check --json`. Resolve every unrooted component within the declared scope by connecting it to required behavior or removing unsupported material. Expand contracts to the intended adoption scope before claiming the entire inventory is justified.

**Done:** the baseline has a complete `pass`, all required observations executed, and the scope identified in step 1 matches the implemented contracts and inventory.

### Link contracts to product intent

Start with one promise that helps a user do a job. Add an `intent` section to
`bonsai.json` and give the promise and job stable lowercase IDs.

```json
{
  "intent": {
    "mode": "review",
    "purpose": "Let customers order the items they need for pickup",
    "jobs": { "order": "Submit an accurate order" },
    "commitments": {
      "checkout": {
        "title": "Accept orders only for positive quantities",
        "jobs": ["order"],
        "state": "established"
      }
    }
  }
}
```

Add `@intent:checkout` before the `Feature` or the individual `Scenario` that
specifies the checkout behavior. Run `bonsai explain` on the bound handler to see
its required examples and their product reasons together. Review mode leaves
the allowance and every verification obligation in force, including when a link
is missing or names an unknown commitment.

### Review experiments and retire commitments

Set a commitment's `state` to `experimental` for a bounded bet and record its
`bet.hypothesis` and `bet.review` condition. Add a UTC `bet.reviewBy` date in
`YYYY-MM-DD` form if the team has agreed on a deadline. Use `bet.dependsOn` for
the commitment IDs that the experiment builds on. Record the observed result
in `bet.evidence`, with a `status` of `supported`, `contradicted`, or
`inconclusive`, a `source`, and any `limitations`. A link to an actual review,
study, or decision record gives readers the context for the claim.

A supported result informs the decision to make an `established` commitment.
Keep the evidence and its limits with the record. Use `obligation` to record a
continuing responsibility independently of experimental results. Set `state`
to `retiring` and describe the migration in `retirement` while users are still
owed the behavior. Mark it `retired` after resolving the active obligation and
withdrawing its scope through review. A commitment shared with another live
promise can still be traced through that live promise. A due date calls for
review, and the approved checks remain in force.

### Authorize product scope

Begin with a reviewed baseline of the existing executable promises. Use a
review-mode explanation to inspect the effective plan without running handlers.
The ordered fingerprints are available in the JSON report.

```sh
bonsai explain src/checkout.ts --json | jq '.intent.cases | map(.fingerprint)'
```

Review the tags, concrete action inputs, selectors, expected values, and
execution order. Set `intent.mode` to `enforce` and store the reviewed ordered
list in `intent.approved`. Keep identical entries for repeated scenarios so
each occurrence remains required. Moving or renaming a feature keeps its
fingerprint when the executable plan and order are preserved. A change to an
input, expected result, or commitment link changes the reviewed scope that the
machine recognizes. Review equivalent rewrites as engineering changes and
record any changed fingerprints.

Select the policy from a reviewed Git base with `bonsai check --base REVISION`
or supply an independently reviewed `--policy` file. In protected automation,
select these inputs outside the candidate. A local configuration is convenient
for review. A protected check also requires an independently controlled
workflow and checker. [GitHub Action boundary](github-action.md#policy-and-execution-boundaries)

For a material scope change, review the replacement plan and add its ordered
list to `intent.transition` in the protected policy while the current plan is
still live. When the selected Git base matches `approved`, a candidate can
keep that plan or supply the exact reviewed transition. Once the selected base
matches `transition`, the gate requires that plan. Reconcile the policy by
moving the transitioned list to `approved` and removing `transition` through
review. A check without a Git base uses the explicit `approved` list.

The gate counts each normalized pair from authorized scenarios once and applies
the existing ceiling to the full retained inventory. It verifies all authored
examples, including those outside approved scope, and separately rejects missing
or changed approved scenarios. Fix an unapproved link or restore the existing
promise when review finds the change was accidental. Review the exact integrated
candidate again after merges or migration edits.

## 5. Demonstrate rejection and recovery

Use an isolated copy or a reversible edit outside existing user changes. Demonstrate both boundaries separately:

- Change one real handler's response for a specified input while preserving a runnable, analyzable program. The gate must reject the violated observation; an unrelated setup or compiler failure is not evidence of assertion sensitivity.
- Add an unused top-level function to an inventoried production module. The gate must exit 1 and identify its missing ancestry, including when the module's other symbols are retained.

If supporting runners are configured, also show that a skipped required result or a command that leaves no fresh report blocks the check. With a quality floor, demonstrate rejection when the suite passes but measured coverage or mutation detection falls below that floor. Restore the passing arrangement and demonstrate recovery without lowering the requirement; a pre-existing passing report must not satisfy it.

Restore each probe and rerun the original candidate. Do not weaken expected results, change scope, or enlarge policy to recover the pass.

Record the baseline fingerprint, retained size, ceiling, surface count, check results, and the rejection/recovery outcomes. Keep generated reports outside maintained paths.

**Done:** the installed gate distinguishes a measured pass from both a behavioral violation and unsupported retained code; every temporary probe is removed and the restored candidate passes.

## 6. Make the loop discoverable

Add a project command that preserves the checker's exit status and an agent-instruction pointer such as:

> Bonsai: read `.agents/skills/bonsai/SKILL.md` when implementing changes under the gate or resolving its failures. Run `<project gate command>` before claiming acceptance.

Install the skill with the standard installer:

```sh
npx skills add jiggy/bonsai
```

Use the installed skill's actual location and the real project command in the instruction pointer. The installer includes `SKILL.md` and its local `reference/` directory. Installing this skill and installing the Bonsai executable are separate steps.

State the governing BDD rule in the project's agent instructions: choose a complete user journey and its smallest useful delivery slice before decomposing it; drive implementation from its acceptance examples and inspect the assembled result before expanding. Reviewed product promises determine the allowance. Test mechanics and supporting test counts do not qualify promises. Require meaningful failure evidence, preservation of technical regressions in the appropriate tests, full verification after refactoring, and separate reporting of allowance changes and code savings. Keep existing product promises unless the task authorizes their change. A failing budget calls for code reduction, not invented promises.

For initial adoption, run without `--base` until the base revision contains the project-root configuration and contracts. Subsequently, `--base <revision>` requires `--root` to be the Git repository root and uses the base's policy and inventory by default. Ensure that revision is available in local and CI checkouts. Treat additions to the maintained inventory as explicit scope changes; a candidate edit alone does not change the base inventory.

A local or CI command establishes a development loop. Production admission additionally requires an independently controlled checker and effective policy, isolated candidate execution, checking the combined merge tree, and required status enforcement. Read the [GitHub Action guide](github-action.md) for supported integration and enforcement requirements. Preserve the project's other verification commands alongside Bonsai.

**Done:** agents can find the skill, the project command preserves failure, the first usable base is identified, and the deployment's actual enforcement guarantees are stated accurately.
