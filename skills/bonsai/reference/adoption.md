# Set up a project

Use this guide when the project has no established Bonsai gate. First choose a useful end-to-end delivery slice. Finish setup with a verified baseline and rejection probe. [Choose the complete delivery slice](agent-workflow.md#choose-the-complete-delivery-slice)

## 1. Check applicability

Inspect the consuming project's language, module resolution, product entry points, and verification commands. Read the [adapter limits](usage.md#limits-and-next-steps) before deciding the scope of adoption.

TypeScript uses named handlers and a literal exported `actions` registry. [Native Python projects](usage.md#native-python-projects) use `.py` bindings with a literal `actions` dictionary and installed CPython within the documented version range. That adapter supports a bounded standard-library slice, not third-party Python frameworks or mixed-language applications. Bun remains the CLI runtime.

For a literal file-based TypeScript HTTP route, check whether the [named method adapter](https://github.com/jiggy/bonsai/blob/main/docs/integrations.md#connect-a-literal-file-based-http-route) can verify the connection. Exercise the framework's actual routing and middleware separately. For queues, dependency injection, side-effect registrations, general assets, or another language, identify the missing connection explicitly. Authored Rust is not supported by the production adapter. An in-process pilot can cover a real supported behavior, provided its report states that limited scope.

For a handler launching a Bun/Node child, read the [fixed child entry-point syntax](usage.md#fixed-child-entry-points). Literal module-relative URLs and immutable path aliases can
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

Run `bonsai init` to create `bonsai.json` without writing the schema by hand. It discovers maintained paths, reuses conventional registries and contracts, and creates commented starters when absent. Existing files are preserved and project code never runs. The result lists exclusions and draft settings. Use the [configuration guide](usage.md#configuration-and-environment) and `bonsai config show` to inspect them. Include production code, contracts, bindings, relevant tests, fixtures, and maintained configuration within the declared adoption scope.

Compare the inventory against the actual tree. Every scoped maintained artifact must be accounted for; local dependencies must be included. Identify generated outputs and external dependencies deliberately. Rooting a symbol does not erase its file's retained cost, and excluding a troublesome directory narrows the gate's guarantee.

Review the initializer's saved `exclude` patterns as part of that scope. They
capture project Gitignore rules and default cache, lockfile, and nested-project
exclusions. Checks use the saved configuration, including the base version under
`--base`; later candidate ignore-file edits do not change the trusted scope.

Choose project-wide coefficients and a feedback deadline from the measured baseline and the project's intended constraint. The initializer's defaults and example numbers are starting points, not calibrated acceptance rules. Record the calibration rationale; keep the resulting acceptance policy stable during ordinary implementation work.

For releases with supporting runners, use [supporting verification](verification.md) to configure the concrete adapters and reviewed coverage or mutation floors under `runners`. Pin framework dependencies and define their test and coverage scope deliberately. Commands share the existing feedback deadline with product verification. Put fresh reports outside maintained inputs; report paths cannot overlap authored inventory. Supporting results grant no ancestry or allowance, and a configured requirement cannot be replaced by an unintegrated passing suite.

**Done:** each maintained path exists, the binding file is included or qualifies as a [shared TypeScript registry](usage.md#set-the-constraint), the scope has no unexplained exclusions, required verification is explicit, and the policy's initial allowance and deadline have a recorded rationale.

## 4. Connect one real behavior

Use the [contract and TypeScript binding example](usage.md#describe-behavior-once), or the [Python binding example](usage.md#native-python-projects), as the syntax reference. Adapt the example to a real product behavior and its actual named handler.

The literal `actions` registry serves both static resolution and runtime execution. Keep action identifiers and response selectors explicit. Put cases and expected outcomes in `.feature` files; Bonsai expands each example and owns the response assertions. Check the [supported grammar](usage.md#describe-behavior-once) before introducing other Gherkin forms.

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
`bet.hypothesis`. Put the review condition and a decision record reference in
`bet.review`. Keep the intended outcome, measurement definition or link, and
decision rule in that record. Add a UTC `bet.reviewBy` date in `YYYY-MM-DD` form
if the team has agreed on a deadline. Use `bet.dependsOn` for the commitment
IDs the experiment builds on.

If exposure uses a feature flag, set `bet.flag` to its stable key or URL, such
as `checkout-production/pickup-receipts`.
Use the same reference for commitments sharing the control and qualify keys
when the same name can occur in multiple environments. Keep rollout settings
and live usage in the feature management system.

When several commitments pursue the same outcome, give it a stable ID in
`intent.objectives` and link to the metric definition. For example, inside
`intent`:

```json
{
  "objectives": {
    "pickup-completion": {
      "outcome": "Fewer missed pickups",
      "metric": "docs/metrics.md#missed-pickups"
    }
  }
}
```

Set `objective` to `pickup-completion` on each participating commitment. Keep
each experiment's rule and evidence in its own decision record. The human
Product review groups the commitments and shows the shared metric reference.
Use `bonsai explain objective pickup-completion` to see current trial and
retirement records alongside established and retired
experiments for that outcome before designing a new trial. The lookup includes
saved product and operational findings. Follow the links for the full decisions.

A commitment can outlast several trials. Give each trial a stable identity in
the linked decision record and append its findings, limitations, and resulting
decision before updating the current `bet`. When a trial depends on an earlier
one, record what it relies on, such as a prior finding, a deployed capability,
an operating guarantee, or an authorization decision. A supported hypothesis
can coexist with an unmet operating limit.

At review, add the observed result, its origin, and its limits to that record.
Set `bet.evidence.status` to `supported`, `contradicted`, or `inconclusive`,
use `bet.evidence.source` to point to the record, and summarize relevant
limitations in `bet.evidence.limitations`.

Use the optional `bet.guardrail` when an operational finding matters to the
decision. Give it a `status` of `met`, `breached`, or `inconclusive`, a short
`summary`, and a `source` pointing to the existing record. For example, a trial
can support a pickup-completion hypothesis while breaching the agreed cost per
pickup. Record both findings so the maintainer can decide whether to revise the
trial. Keep measurements and other guardrails in the existing record.

A supported result informs the decision to make an `established` commitment.
Keep the evidence and its limits with the record. Use
`bonsai explain <target> --verbose` to read the linked commitment’s recorded
hypothesis, evidence status, source, and any limitations before or after
graduation. Use `bonsai config show --json` to find the effective intent when
starting from a commitment ID. Run `bonsai check` to verify the executable
scenarios independently.

Use `obligation` to record a continuing responsibility independently of
experimental results. Set `state` to `retiring` and describe the migration in
`retirement` while users are still owed the behavior. Mark it `retired` after
resolving the active obligation and withdrawing its scope through review.
Keep the retired intent entry, objective link, and decision record so the
finding stays discoverable after pruning.
A commitment shared with another live promise can still be traced through that
promise. A due date calls for review, and the approved checks remain in force.

Each explicit obligation needs an authorized scenario tagged to its commitment
until a reviewed policy change records that the obligation is resolved. An exact
replacement plan alone cannot withdraw the last scenario covering it. The review
report identifies unresolved dependencies and experiments with supporting evidence
that still await a graduation decision.

#### Example: review a pickup receipt pilot

In this illustrative trial, the pickup team wants customers to finish checkout
without resubmitting their order. Use the existing handoff to shape both
versions of the journey before choosing the executable examples.
[Shape the user experience](agent-workflow.md#shape-the-user-experience)
Show the items, total, and pickup location before asking customers to place the
order. Confirm acceptance and show where to find the receipt before offering
the next step. Both paths must accept valid orders and preserve access to the
correct receipt in order history. The pilot also displays it immediately. Give
that temporary promise its own commitment, `legacy-pickup`, alongside the
established order behavior.

- **Before implementation.** In one decision record, name the pickup maintainer
  as reviewer and define the metric as the share of accepted orders followed by
  a repeat submission for that order within ten minutes. Limit the two-week
  pilot to signed-in customers at two locations and keep each customer's
  assignment stable across visits. Plan to review after at least 200 accepted
  orders per variant. Continue investing only if the observed reduction is at
  least two percentage points. Separately assess whether the comparison can
  distinguish a meaningful effect from noise, accounting for repeat customers
  and unreliable exposure records. Monitor receipt retrieval failures and
  switch new orders to the existing path if they breach the agreed limit. Verify
  the shared obligations, exposure recording, and recovery before opening the pilot.
- **At review.** Stop new enrollment and check that exposure matched the plan.
  Use the order records to establish which orders were accepted. Match each to
  the confirmation actually shown and wait for the full ten-minute follow-up
  before tallying repeats. Suppose there was a repeat for 24 of 220 accepted
  orders on the existing path and 21 of 219 on the pilot. The improvement is
  1.32 percentage points, below the threshold for continued investment. The
  observed difference still leaves substantial uncertainty about the effect.
  Save the counts, uncertainty, and two-location limit beside the continuation
  rule. Set `bet.evidence.status` to `inconclusive`, summarize the limits in
  `bet.evidence.limitations`, and point `bet.evidence.source` to the record.
  Suppose retrieval failures stayed within the agreed limit. Record the `met`
  finding, summary, and source in `bet.guardrail`. In the check's human
  **Product review**, the maintainer reads both findings from the effective
  intent and records the decision to pursue withdrawal under the continuation rule. The gate verdict
  follows the executable obligations and configured policy.
- **After the decision.** If customers still rely on immediate receipts for
  in-progress pickups, record the obligation and keep the commitment `retiring`
  with its approved checks until those pickups finish. Verify continued access
  in order history. Run `bonsai impact legacy-pickup --json` with the gate's
  settings to review lost and shared observations and ancestry, declared
  dependents, other live flag declarations, and the projected global allowance.
  Check actual flag use. If email receipts share that flag, close the pilot
  treatment to new orders and retain the control and settings those receipts
  need. Once the obligation is resolved, withdraw the pilot's scope through the
  [reviewed plan transition](#authorize-product-scope) where required. Mark the
  commitment `retired` and remove the pilot path, obsolete flag settings, and
  exclusive tests and support. Keep the ordinary order contract and shared
  receipt path.
- **After cleanup.** Use `bonsai check --base REVISION` from the Git root to
  compare with the reviewed revision that still contains the pilot. Use the same
  checker version, inventory rules, and budget coefficients for both snapshots.
  Confirm deletions in the diff and report the measured retained-token change
  separately from the change to the single global ceiling. If the comparison
  differs from the project's authorized check, run that check fresh on the final
  candidate. Keep the retired intent entry, decision record, and any objective
  link. With the link, `bonsai explain objective pickup-completion` can recover
  the finding from the effective intent before a related trial.

For a protected check using `--serial`, pass `--serial` to `impact` to preview
against the same ordered approval. Read-only `explain` uses the isolated plan
when labeling approvals.

One scenario can establish structural coverage for an active obligation. Review
each promised outcome independently and give independently withdrawable
obligations distinct commitment links.

### Authorize product scope

Begin with a reviewed baseline of the existing executable promises. Use a
review-mode `check` to verify behavior and inspect the complete scenario plan.
Keep the report outside the maintained inventory.

```sh
review_report=$(mktemp)
bonsai check --json --no-report > "$review_report"
jq '.snapshot | {contracts: .contracts.cases, intent: .intent.cases}' "$review_report"
```

Review every scenario's commitment tags and ordered steps, including concrete
action inputs, selectors, and expected values. In enforce mode every authored
scenario, including each expanded outline row, needs approval in the reviewed
plan and at least one linked commitment that is still live. Every tag must
resolve to a defined commitment whose jobs exist. Use `bonsai explain` on a
component to trace its authored paths and review the reported authority findings.

Set `intent.mode` to `enforce` and store the reviewed scenario fingerprints in
`intent.approved`. Extract the list with
`jq '.snapshot.intent.cases | map(.fingerprint)' "$review_report"`.
Keep identical entries for repeated scenarios so each occurrence remains
required. Under default isolated verification, a file move or rename can reorder
independent scenarios without changing approval. Choose `--serial` in the
protected invocation for scenarios that share ordered state. In that profile,
the reviewed scenario order also applies to the historical and replacement plans.
Every scenario keeps its own step order in both profiles.

Changes to inputs, expected results, or commitment links change the fingerprint.
Run `bonsai explain --scope-plan isolated --intent-base REVISION --json` to
review exact changes on the candidate. Choose `serial` for the
`check --serial` profile. Use the resulting comparison during protected review.
Review stronger examples and equivalent rewrites within an existing promise as
engineering changes, then use the protected plan transition to record any new
fingerprints. A new or withdrawn promise needs a material scope decision.

Use `bonsai check --intent-base REVISION` to select the historical scenario
plan for scope authorization. `bonsai check --base REVISION` also analyzes the
historical inventory and reports retained-cost and allowance comparisons. Both
use the reviewed revision's `bonsai.json` by default. An explicit `--policy`
supplies the effective configuration in either invocation, and the historical
plan is compiled with that configuration. Use one base flag and point the
command at the Git repository root. In protected automation, select
the policy and revision outside the candidate and require fresh trusted reviews
of changes to `bonsai.json`. [Protect policy changes](github-action.md#protect-the-reviewed-policy)

For any change to the approved plan, review the replacement and add its
list to `intent.transition` in the protected policy while the current plan is
still live. When the selected Git base matches `approved`, a candidate can
keep that plan or supply the exact reviewed transition. Once the selected base
matches `transition`, the gate requires that plan. Reconcile the policy by
moving the transitioned list to `approved` and removing `transition` through
review. A check without a Git base uses the explicit `approved` list.

Authorized scenarios supply production ancestry and count each normalized pair
once toward the existing ceiling on the full retained inventory. The gate
verifies all authored examples, including those outside approved scope, and
rejects missing or changed approved scenarios. Fix an unapproved link or restore
the existing promise when review finds the change was accidental. Review the
exact integrated candidate again after merges or migration edits.

In enforce mode, `decision.capacity` shows the enduring surface and its ceiling,
plus the difference between that ceiling and the full authorized ceiling.
Established and retiring commitments and active obligations supply enduring
capacity. Approved temporary work, such as a trial or separately scoped migration
check with a review condition, contributes only the additional capacity supported
by pairs shared with no enduring commitment. An approved trial carrying an active
obligation still protects the obligation. Graduation, consolidation, and withdrawal
recompute capacity from the resulting approved plan. Code is charged once at its
full retained cost throughout.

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
npx skills add jiggy/bonsai --skill bonsai
```

Use the skill's actual installed location and the real project command in the instruction pointer. The installer includes `SKILL.md` and its local `reference/` directory. To install the standalone router independently, use `npx skills add jiggy/bonsai --skill experience-design`. Installing skills and installing the Bonsai executable are separate steps.

Point agents to the reviewed product promises and effective gate. Keep the project's design and verification guidance available for consequential choices. Use [BDD](bdd.md) to decide which observations express product obligations and verify them at the actual boundary. Record changes in allowance separately from retained-code savings.

For initial adoption, run without `--base` until the base revision contains the project-root configuration and contracts. Subsequently, `--base <revision>` requires `--root` to be the Git repository root and uses the base's policy and inventory by default. Ensure that revision is available in local and CI checkouts. Treat additions to the maintained inventory as explicit scope changes; a candidate edit alone does not change the base inventory.

A local or CI command establishes a development loop. Production admission additionally requires an independently controlled checker and effective policy, isolated candidate execution, checking the combined merge tree, and required status enforcement. Read the [GitHub Action guide](github-action.md) for supported integration and enforcement requirements. Preserve the project's other verification commands alongside Bonsai.

**Done:** agents can find the skill, the project command preserves failure, the first usable base is identified, and the deployment's actual enforcement guarantees are stated accurately.
