# Design baseline

Derived from the supplied “Define Complexity Budgets” discussion, dated 2026-10-20. This records the final direction rather than the alternatives explored earlier in that discussion.

## Principles

Code is a maintained liability. Product behavior, implementation ancestry, and verified outcomes together justify retention; raw activity and additional abstractions do not. The tool should give the existing coding agent a concrete constraint and evidence it can inspect. It should itself stay small.

1. Use one global ceiling derived from the current contract set. Do not introduce feature allocations, accumulated grants, budget reservations, or a negotiation service.
   In enforce mode, show how much of that ceiling the lasting commitments support. Calculate the temporary contribution as the increase from applying the same capped policy to the union of all authorized pairs. The distinction does not change the retained inventory or introduce another threshold.
2. Count unique external action–observation pairs across executable specifications. File boundaries, prose, concrete values, and extra examples earn no extra allowance.
3. Keep every individual behavioral obligation. Deduplicating surface must never deduplicate required verification.
4. Establish production ancestry from contracts first. Lower-level tests inherit that ancestry; they cannot grant product scope to otherwise unused code.
5. Measure retained material independently of ancestry, counting shared material once at its full cost. A popular wrapper can still be removed.
   The reviewed weighted cost policy prices classified material separately
   from raw tokens. Exact derived Markdown copies retain their inventory and
   fingerprint while their canonical source carries the authored cost.
   The protected model limits role declarations to exact eligible Markdown
   paths. It can recognize a required governing document under a custom name.
   Executable code, code-owned resources, required verification and proof
   carry their full charge.
6. Compaction only creates capacity after an actual candidate change demonstrates lower retained cost while preserving required behavior.
7. Keep authored inputs to executable `.feature` files, ordinary bindings and registrations, and one project policy with optional product intent. Generate the inventory, graph, evidence associations, ancestry, and decisions.
8. Missing analysis or verification blocks acceptance. Spare size allowance never overrides failed quality requirements.
9. Trust acceptance rules independently of the candidate, and evaluate the combined merge candidate before merging.
10. Product judgment still decides whether a new external promise is warranted. No deterministic counter can settle that question.

## Development contract

Use the [BDD workflow](bdd.md) to agree on stakeholder rules and distinguish
product observations from technical proofs. The engine counts literal normalized
action–selector pairs, so review their semantic eligibility before adding them.

Intent review traces existing code ancestry through scenario commitments and
jobs. Enforcement matches exact scenario fingerprints, including duplicates,
against the effective reviewed plan before rooting production or counting pairs.
It preserves scenario order under serial verification and step order in both
profiles. Every authored check still runs.
A protected replacement plan can take effect only at the reviewed transition,
identified by the actual Git base's plan. [Adoption workflow](adoption.md#authorize-product-scope)

Keep specification support outside published runtime sources. Behavioral
evidence, structural ancestry, retained size, and trusted admission remain
separate claims.

## Internal boundaries

One package, with six principal modules:

| Module | Responsibility |
| --- | --- |
| `contracts` | Compile Gherkin into unique surface pairs and individual required checks. |
| `source` | Inventory maintained material, measure retained size, resolve TypeScript symbol references and literal handler registrations. |
| `evidence` | Execute required checks and report candidate-bound outcomes and feedback time. |
| `retention` | Generate contract ancestry and expose unsupported components and relationship sources. |
| `policy` | Pure evaluation of candidate facts under the configured ceiling and admission requirements. |
| `cli` | Collect facts, compare a base, explain components, and return actionable output. |

`model.ts` defines their shared facts. `project.ts` joins collection, `inventory.ts` supplies filesystem scope and fingerprints without loading the compiler, `binding-target.ts` validates the configured registry target against its measured snapshot, `timing.ts` retains monotonic phase durations, and `worker.ts` hosts application invocation; assertions and evidence construction remain in the verifier process. A private native message port connects a separate application heap without exposing expected outcomes, evidence records, or signing keys to handlers. `compiler-options.ts` defines the native and development oracle's shared options. `features/support/` owns development acceptance arrangements and actual CLI launches; `test/compiler.ts` and `test/reference.ts` own the separate JavaScript compiler oracle. Neither belongs to the published runtime. There is no database, persistent daemon, LLM call, or external service.

## Standalone check reports

`src/report/` serializes the evaluated check into the
[offline HTML report](usage.md#save-an-offline-check-report). It uses the recorded
verdict and recovery facts, the same effective intent and advisory product review
as the terminal, and the same charge measurement as the decision. File graphs
use raw tokens. Exact inventory rows display recorded charges before rounding,
and file details show the role, reason, weight and verified canonical copy when
available. Missing file charges stay unavailable. The overview compares the
recorded total with the evaluated ceiling.

The file workspace uses the collected ancestry and exact observation IDs.
It reconstructs static paths with the graph's runtime and production eligibility.
Recorded observations, supporting verification and structure retain their own
context and completeness. The renderer never recollects facts or runs handlers.

Delivery follows candidate integrity, policy feedback and recorded command
elapsed time. The command deadline covers rendering and the atomic write.
Generated output requires an unmaintained or effectively excluded destination.
Delivery failures preserve the decision and the previous complete artifact.

## Initial adapter choices

TypeScript was selected because the repository had no existing language stack and its compiler supplies symbol resolution. Gherkin uses the official Cucumber parser and pickle compiler; Bonsai deliberately supports a small executable grammar instead of implementing a second general test runner.

A literal `export const actions = { 'external-action': namedHandler }` is both executable registration and static connection. Generic response observations are implemented by Bonsai. This avoids a handwritten feature manifest and makes every supported assertion visible to the collector.

Production traversal precedes test association. Edges out of the action registry do not root every registered handler: only actions actually referenced by the contracts supply production roots. Lower-level test associations propagate into test support, without opening a second traversal into production.
Subject discovery follows test-helper references to already rooted production,
independently of ancestry granted to supporting tests. A shared assertion helper
cannot pass its inherited ancestry back to unrelated callers.

`pass`, `reject`, and `incomplete` remain distinct. Incomplete takes precedence when both missing analysis and measured violations exist; all violations remain in the report.

Initialization captures project Gitignore patterns and proposed exclusions in the
configuration, including boundaries around nested Bonsai projects. Inventory uses
those saved rules from the effective policy source. Candidate ignore-file edits
or new nested project markers cannot silently narrow a trusted base inventory.

## Verification execution profiles

The [verification profiles](usage.md#concurrent-and-serial-verification) map
default concurrency to `isolated-scenarios-v1` and `check --serial` to
`in-process-v1`. The invocation profile is validated separately from the
candidate fingerprint. The same evaluator requires matching profile and
[execution identities](verification.md#versioned-facts), all observations, and
every configured [supporting result](verification.md).

## Optional structural quality

`policy.structural` can require the versioned `control-depth-v1` source metric.
The collector uses its existing lexical AST to measure lexical module regions
and independent function-like bodies; no compiler loads in policy evaluation.
Snapshots expose validated additive facts, not execution observations.
Only an explicit depth limit affects acceptance: missing required facts are
incomplete, and an established excess rejects. Legacy configurations and
whole-file retained costs are unchanged. See
[counting and supported syntax](usage.md#optional-control-flow-nesting-limit).

## Timing boundaries

Preserve the [command and candidate timing endpoints](usage.md#measure-check-duration)
and nested source phases, including partial measurements after interruption.
Final integrity and report delivery follow candidate feedback. Timing facts
remain independent of verification evidence.

## Self-verification

Root `.feature` files specify observable Bonsai behavior; executable bindings run
the real CLI against isolated projects. The root uses the same automatic concurrent
execution as consuming projects; its actions own separate temporary projects.
The native root check measures the complete
committed inventory and requires every observation under the saved feedback
policy. Nested check/explain commands use the same sole native engine. A copied
archive fixture checks the same full inventory under the saved feedback window.
Both preserve the budget and must reject genuine retained-size violations. The retired prototype was deleted, without exclusions or a claim of
Rust source ancestry support.

The root's size overage is deferred during stabilization. Both regressions require
ancestry for every retained component and allow only that budget violation.
Development comparison and benchmark tools live under `test/native/`: their
actual references to already-contracted production establish test ancestry,
without allowing tests to justify unrelated production code. Maintained test
subprocess entries expose their real dependencies to the same graph collector.
The maintained `native/README.md` migration note preserves the directory selected
by historical policies while the tools remain measured under `test/`.

The internal binding loader matches its installed implementations by module
contents and symbol linkage, including in archives. It requires the matching
adapter, binding path, and effective fingerprint receipt before accepting
runtime evidence. A declarative registry outside retained inventory stays in
analysis and the fingerprint. [Computed import boundary](usage.md#limits-and-next-steps)

Static `entry-point` edges connect the self-host CLI, evidence worker, and
native lexical worker without additional manifests or runtime receipts.
`module-initialization` edges track effectful runtime imports separately.
A later runtime path can revisit a component first reached with
`runtime: false` without duplicating obligations. Registry initialization never
opens ordinary registry edges. Test subject admission still uses explicit
references. [Child entry points and initialization](usage.md#fixed-child-entry-points)

The full-root regressions require exact observation IDs, candidate fingerprints,
binding receipts, and all three executable boundaries. CI archives the native
regression report for evidence and timing comparisons without running another check.
The root's saved feedback ceiling and retained-code limits remain in
force; passing the regression does not assert full root acceptance.

The [literal text resource adapter](usage.md#literal-text-resources) attaches
static read references to whole-file data components. Retained inventory owns
file cost regardless of how many recognized readers remain.

## Native semantic backend

`check` and `explain` use the pinned tsrs compiler for
program construction, all compiler diagnostic categories, and symbol resolution.
The existing Bun frontend launches a Bun semantic worker using tsrs's asynchronous
SDK. `--engine rust` remains a compatibility spelling; other engines are rejected.
No TypeScript reference compiler ships in the runtime sources. TypeScript's lexical
scanner and source parser still supply the exact metric and local ASTs; shared
Bonsai rules consume native semantic facades. Batched symbol and type queries
avoid a request for each identifier. Owned and imported declarations are resolved
back to source locations without granting unused exports ancestry.

The native CLI parent defers compiler dependencies to its semantic worker.
Standard JSON configuration objects use equivalent native parsing; JSONC,
malformed input, and unusual property keys retain the reference parser and exact
diagnostics. Contract compilation loads inside its measured phase. These startup
changes do not cache action results. Concurrent verification isolates scenarios;
`--serial` preserves ordered scenarios with shared modules in a fresh process.

Native verification opens a private local broker scoped to that invocation.
The isolated profile owns a broker per execution lane, avoiding contention between
its concurrent scenarios. Matching nested CLI processes reuse that lane's Bun
lexical worker, which starts lazily.
Each request creates and closes its own SDK and native compiler process, using
fresh programs, file reads, diagnostics, and source maps. Application modules and
runtime evidence remain isolated in fresh verification processes. The broker
does not cache source facts or action responses. Simple projects without nested
native requests never start another semantic worker.

Worker reuse requires the same installed checker, selected binary, and compiler
environment, including runtime preload options. Private CLI settings and cosmetic
output controls do not change the compiler context. Lazy startup uses the captured
environment rather than later mutations in the owning process.
An explicitly busy worker permits concurrent callers to use their ordinary fresh
native path; broken matching sessions fail explicitly. Request identities and
collector validation acknowledgments prevent stale or malformed output from
becoming another request's facts. Cancellation retires the active worker and its
compiler; owning verification closes the broker and sockets before completing.
The existing command and feedback deadlines include this work. The session is
private execution context, not a user configuration or a persistent cache.

The adapter supplies the same explicit root files and preserves the reference's
ambient type discovery. TypeScript 5.9 and tsrs's pinned TypeScript 7 compiler are
not universally equivalent. Known default-library directive differences and local
parser gaps produce explicit incomplete analysis, never a fallback pass. Compiler
diagnostics, unsupported inputs, and interrupted analysis prevent verification.

The parent validates protocol identity, complete diagnostic categories, source
facts, and timing shapes. It bounds output and deadlines, requests graceful worker
cancellation so the compiler is killed and reaped, and forces process-group cleanup
if necessary. Missing or broken installations use the existing CLI error path.
Native metadata records the backend, pinned version, native diagnostic validation,
and completion state. Base and candidate both use the native checker.

Development comparisons run the TypeScript reference separately on identical
inputs, comparing diagnostics, token costs, graph facts, ancestry, and policy
results. Real CLI tests require candidate-bound observations. Fresh-process
benchmarks record completed checks and actual evidence as well as timings; an
incomplete run cannot establish a completed-gate speedup. Native benchmark protocol 3
records repeated-run consistency and completion without comparing identical runtime
aliases as different engines. See [native scope and commands](native-prototype.md).

## Deliberate gaps

The original design calls for broader evidence and trusted CI integration than this first adapter provides. The [usage guide](usage.md#limits-and-next-steps) documents the executable scope. Keep unsupported capabilities incomplete or explicitly outside the configured deployment scope; do not manufacture passing coverage, mutation, unit-runner, or framework evidence.

A policy change is an explicit change to the rules. Loading base policy is useful but does not make a candidate-controlled executable trustworthy. A production merge gate must obtain its checker and effective policy independently, review scope and inventory changes, and run candidate code in suitable isolation.

## Application and verifier boundary

The verifier owns required observation IDs, expected values, assertions, binding
receipts, identity, and evidence serialization. It never imports candidate handlers.
Each application subprocess hosts a separate worker runtime. Only the subprocess's
main runtime receives the action plan and a fresh result-authentication key through
bootstrap input. It closes that input and replaces it with a null descriptor before
starting the candidate runtime. No verifier IPC channel is inherited. Once every
action finishes, the main runtime terminates the candidate thread, then opens an
exclusive result file and writes the authenticated plan. The verifier waits for
successful process exit and validates its MAC, size, action order, and selectors.
Raw descriptor writes cannot impersonate this completed result.
The candidate runtime receives a private transferred native message port before
binding import. Its public parent port is unused after bootstrap. No signing key
or evidence record enters the candidate heap, including heap snapshots.

The invocation bridge captures native channel and cloning operations before
application import and uses envelopes without prototypes. The verifier validates
action IDs, order, selectors, and every returned value before evaluating assertions.
Unsolicited or mismatched frames stop verification. Non-transferable selected
values fail their observations. Unrelated accessors, proxies, and non-transferable
fields do not run merely to render a diagnostic preview. All observations and both
execution profiles retain their obligations and deadline. The subprocess still
provides process-group cleanup; this runtime boundary does not sandbox OS
privileges, filesystem access, or native debugger access.

