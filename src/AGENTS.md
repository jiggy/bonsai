# Purpose

Implement Bonsai’s CLI and contract-rooted budget gate.

## Ownership

`cli.ts` owns invocation and lifecycle. `cli-interface.ts` defines flags, command metadata, help, and shared presentation rules. `cli-completion.ts` generates command-aware shell completions from that metadata. Keep both independent of project analysis so metadata commands remain fast. `init.ts` creates local configuration and unfinished contract starters from filesystem discovery. `exclusions.ts` compiles saved ignore rules and scopes initialization's Gitignore patterns. `project.ts` joins contracts, source, retention, and evidence. `collector.ts` validates native semantic responses and manages the worker and compiler lifecycle. `native-install.ts` resolves checker-local prebuilt binaries and gives distribution-aware installation repairs. `native-session.ts` owns invocation-scoped native worker sharing, its private local transport, and cleanup. `tsrs-worker.ts` runs the Bun asynchronous SDK; `tsrs-adapter.ts` maps native semantics onto the shared source graph rules without a JS compiler program. Query identifiers only when their name can match an owned declaration in its own file, shared script global, public export, import/destructuring binding, primitive subprocess path alias, loader parameter, or the URL/process adapter globals. Always query the exact dynamic binding target; retain native resolution for all possible matches, aliases, and shadows. Query identifier symbols at exact token positions, retaining native node queries for whole expressions. Preserve exact native/local text equality and every diagnostic category. Materialize native AST wrappers only along required expression spans; keep full source text and required local value declarations; symbol-key memoization is scoped to one fresh analysis, never shared source facts. `timing.ts` records monotonic phase durations, including partial and skipped work. `binding-target.ts` validates the effective project binding target before execution. `policy.ts` decides acceptance. `check-diagnostics.ts` explains analysis blockers. `check-report.ts` groups human check reports by cause and file, bounds details with `--limit`, and selects cause-specific recovery while preserving raw machine facts. Development acceptance arrangements live in `features/support/`, outside the published runtime sources.

`worker.ts` imports the measured application and returns selected values; it never receives assertions or owns evidence. `action-process.ts` supplies the ordered plan without assertions, authenticates the completed result, and owns deadlines and process-group cleanup. `evidence.ts` evaluates every observation and constructs receipts and evidence in the verifier process.

`inventory.ts` owns filesystem scope and content fingerprints without loading the TypeScript compiler. Verification workers use this lean boundary; `source.ts` reexports its existing inventory API for compatibility. Inventory resolves the root once per synchronous walk while individually checking every maintained path and freshly hashing all selected bytes; no cross-walk fingerprint cache is allowed.

`retained-cost.ts` owns versioned file facts and the evaluator's per-file cost
measurement. Keep raw tokens, role and reason, weight, exact thousandths, and
the canonical digest for each verified direct copy. Sum charges before rounding
once for the single active allowance. `retained-inventory-v2` preserves frozen
v1 aggregates and records per-file eligibility for replay. `weighted-v2`
requires disjoint exact Markdown paths for governing instructions and passive
content. A custom governing document requires versioned passive Markdown facts.
`weighted-v3` also charges eligible recognized governing names automatically.
Record `instructionScope` on each v3 instruction charge, including a declared
custom name. Keep the legacy instruction list and its existing scopes.
Protect executable and known verification inputs, including proof files, before
granting a role. Use explicit executability where the collector classifies by
scope. Code-owned resources carry full weight unless an exact v3 content
declaration has the embedded-font proof. Keep its file and graph facts intact.

`retained-font.ts` verifies the bounded canonical base64 WOFF2 subset with
one CFF OpenType font and supported font tables. Verify declared container and
table boundaries, full Brotli consumption, and basic font table structure.
Keep collections, arbitrary tables, metadata and private payloads outside that
proof. Decode only on Bun 1.4.4 or newer for the Brotli security fix. Inventory
requires a canonical regular file and records its original byte digest as
`woff2Digest` only when protected source/verification roles allow it. Declared
fonts use the content weight and remain ineligible for Markdown copy treatment.
Bind `retained-roles-v2` and `retained-roles-v3` and their input facts to their
respective fingerprints. V3 also binds font canonical status and executable
mode. Missing role proofs leave the gate incomplete and the row at full weight.
Archive projections use captured eligibility. V3 replay requires a v3 inventory,
and the existing aggregate-only v1 and per-file v2 replay remain available.
`history.ts` preserves v1 checkpoints and extracts v2 checkpoints with
versioned retained measurement, verification and authorization identities.
Keep observed verdicts, including archive-derived classifications, separate
from advisory budget fit. Full-config replay matches the saved non-budget
configuration. Budget-only replay prices each record's own surface, scope,
inventory and role evidence. Keep metric, scope, classification, policy and
verification changes visible. Only carry immutable Git provenance when known.
The history CLI keeps `--policy` for full-config replay and accepts a separate
`--budget` file for budget-only replay. Evaluated check JSON records UTC observation
time and can identify the pinned `bonsai.json` it read with Git replacement
disabled. Exact main CI supplies the checked-out revision, source tree and
effective policy locator. Hash the exact saved report bytes. Leave missing
historical provenance unknown and reject a conflicting explicit revision.
Version lexical rules and role classification independently and retain readers
for earlier identities. Compact history carries advisory authority.

The configured TypeScript registry may be outside the maintained paths. Keep it
in analysis and every fingerprint. Only a declarative registry earns zero file
cost, and its local dependencies still require inventory membership. Reuse
`binding-registry.ts` for current and historical declaration checks.

`identity.ts` captures relocation-safe checker/toolchain content, Bun version,
and preload-option digests without loading the compiler. Read fresh bytes on
every capture. Use directory entry types, direct reads for small files, and
streaming for large files. Preserve ordering, framing, regular-file/symlink
guards, and exact digests. Capture before native analysis, recapture after it,
and block drift before verification. When `runEvidence` receives completed
analysis, the parent and verifier recheck checker/runtime content with
`applicationIdentity` and carry the validated compiler receipt. Direct calls
capture the full identity.
Final integrity always recaptures the full context including SDK/binary bytes.
Content identity attests the recorded context. See the
[authentication limits](../docs/verification.md#versioned-facts).

`snapshot-schema.ts` validates versioned shapes, including response previews,
before worker results or policy evaluation. Require matching fingerprint and
identity for product (`bonsai-evidence-v2`) and supporting evidence. Structural
`bonsai-snapshot-v1` may omit identity. Acceptance always needs it. Fingerprint
v2 binds regular root Bun/npm/Yarn/pnpm lockfile presence and bytes even when
excluded.

`control-depth.ts` owns the versioned source-level control-flow metric and its pure validators. Reuse the collector's lexical AST and pass its TypeScript API explicitly; policy and ordinary JSON CLI parents must not load a compiler. Keep module lexical regions separate from function-like bodies, including independent closures. Facts do not establish runtime execution or necessity. Only explicit `policy.structural` enables the depth guard; existing configurations and token accounting remain unchanged. Missing or partial required measurements are incomplete; an established excess is a rejection. The producer and validator share the bounded TypeScript capability check: require a nonempty TypeScript scope and report partial diagnostics for recognized unsupported language files or adapter-declared executable files. Never satisfy a required metric with an empty Python/Rust fact set; ordinary data files stay charged without blocking the metric.

`runners.ts` owns concrete Vitest JSON, Cucumber Messages, Stryker JSON, and Istanbul summary readers plus configured command/report lifecycle. Keep supporting evidence separate from observations, static ancestry, and allowance. Commands share the existing feedback deadline; stale, malformed, skipped, empty, or insufficient results block configured acceptance. Reports must be fresh regular files within the project with no symlinked path components and at most 16 MiB. Bound and escape command diagnostics; cancel/reap descendants. Never install runners during a check.

`subprocess.ts` recognizes fixed Bun/Node child entry points for the shared graph collector. Follow named `node:child_process` imports, literal module-relative URLs, and immutable `node:url` path aliases by symbol identity. Connect launch locations to executable startup components with static `entry-point` relationships. Inert exports receive no entry ancestry. Shells, runtime overrides, mutable URL aliases, computed paths, and opaque wrappers receive no inferred entry relationship; recognized targets outside maintained TypeScript inventory block verification. Fixed child entries include class definition effects: static blocks, effectful static fields, computed member names, heritage evaluation, and decorators. Dormant methods, constructors, and instance initializers do not create startup ancestry. Classes remain atomic once rooted. `module-initialization.ts` separately follows runtime imports and re-exports to effectful module startup. Type-position references retain structural ancestry with `runtime: false`; retention tracks runtime eligibility separately, preserving later runtime paths and preventing type-only loading. The registry admits only explicit initialization edges, never every action; entering test support cannot grant production ancestry. Shared zero-token startup nodes keep direct module-load facts linear; complete files remain charged. Never connect unrelated test registrations through implicit module initialization. Default Bun elision is supported; ambiguous preserved/inherited/legacy/decorator modes and tsconfig overrides block rather than guess the evidence worker's import context. Transitive loads are static possibilities, not execution coverage or a simulated ESM evaluation order. General computed imports and resource reads beyond the literal UTF-8 adapter still need concrete adapters.

`resources.ts` recognizes production/binding reads through resolved named `node:fs`
`readFileSync` imports, a direct unshadowed global module-relative URL literal,
and literal UTF-8 encoding. Validate supported text formats and bytes, URL bounds,
canonical regular inventory membership, and symlink-free paths before creating
one full-file `<resource>` component. Keep read provenance and file-data ancestry
separate from executable declarations. Test fixture ownership, URL aliases,
other filesystem APIs, and ordinary runtime inputs remain outside this slice;
recognized computed module-relative URL reads block analysis. Removing the last
recognized reader does not discover an orphan resource, but full file cost stays.

Keep project orchestration independent of eager compiler and Gherkin imports. Standard JSON object configurations use the equivalent native JSON parser; JSONC, malformed input, non-object roots, and keys beginning with `__` retain the reference parser and its exact diagnostics. After initial identity capture, load the trusted contract parser while fresh source analysis runs; settle load failures immediately and rethrow them in the contracts phase. Compile requirements only after source metadata and its integrity check, inside the measured contracts phase. Load fallback source measurement only after interrupted native collection. A successful CLI parent using a standard configuration must not load TypeScript; its semantic worker still loads the lexical parser.

`compiler-options.ts` owns the exact compiler options shared with the development oracle. `source-cost.ts` supplies compiler-independent plain-text inventory cost for native adapters; `source.ts` supplies lexical accounting and graph collection without a JavaScript compiler program. `runtime-scope.ts` classifies emitted default-Bun syntax for optional coverage-file scope without loading candidate modules. The independent compiler session and analyzer live in `test/compiler.ts` and `test/reference.ts`; production imports must never reach them.

Maintained `.tsx` files activate the native collector's bounded standalone mode.
Require one regular, measured, nearest `tsconfig.json` with `react-jsx`, ESNext
target and module, Bundler resolution, `allowImportingTsExtensions`, and
`"~/*": ["./*"]`. Also admit the native `lib: ["dom", "esnext"]`, `types: ["bun"]`,
`allowArbitraryExtensions: true`, `esModuleInterop: true`, and
`strictFunctionTypes: false` options, and a top-level `typeAcquisition` object
with only a boolean `enable`. Pinned tsrs parses the measured JSON and uses its
compiler options with `noEmit` for the static program. Inventory supplies the
explicit roots, including maintained files omitted by config discovery. Preserve
native config, library, and program diagnostics. The SDK uses the configuration
directory for relative options. Alias imports must resolve within that measured
scope, and runtime alias targets must agree with Bun. Accept a maintained regular
`bunfig.toml` containing only `env = false`. Conflicting configs, executable
Bun settings, resolution overrides, unsupported compiler options, and missing
facts leave analysis incomplete.

Collect TSX modules with the ordinary `file#name` declarations, explicit JSX
references and separate structural and runtime edges. Support simple tag names
and fragments inside functions with explicit attributes. Block JSX directives,
spreads and unsupported names. Keep the action registry in TypeScript, preserve
ordinary production-root rules and charge every TSX and asset file under the
effective inventory policy. TSX emitted-file coverage classification stays
unknown. `typescript-files.ts` shares lexical file selection with control-depth
and module initialization. `runtime-options.ts` shares the Bun argument and
environment guard with the CLI parent without loading the compiler there.

`contracts.ts` uses Gherkin's public parser/compiler API with one local incrementing ID callback per feature file, shared by its AstBuilder and pickle compiler. Preserve IDs and source locations across outline rows and split files. Avoid loading the separate Cucumber Messages schema barrel solely for its trivial ID generator; Gherkin supplies its own compatible transitive Messages dependency.

`domain-steps.ts` inspects literal exported TypeScript step metadata without candidate execution. Keep its compiler import type-only, capture templates bounded, context scenario-local, canonical action identities intact, and every observation independently required. Unsupported or ambiguous definitions block rather than guess. `steps` receives ancestry only from observations using its definitions; it must not root all registered handlers.

`http-routes.ts` checks opt-in literal method and path actions against one effective route root and file suffix. Require a unique named method export in the expected maintained production file. Match the maintained action function's direct awaited call to a named import from that exact file, using native symbol resolution through re-exports. Failed connections make source incomplete and remove that action's root. The ordinary registry and graph retain execution, observations, and ancestry. Framework routing and middleware remain separate verification boundaries.

`one-pages.ts` connects a registered action to named default functions in a
maintained TSX page and its declared literal ancestor layouts. Use the exact
built One manifest and path table. The selected page is the production root;
its registered browser callable inherits ancestry only as test support. Require
both build and source facts in inventory. On a missing or contradictory
connection, remove the action root and report incomplete source analysis.

Share lexical JSX names and binding-pattern identifiers in `typescript-syntax.ts`.
Within the measured TSX program, resolve member tags through native symbols,
follow spread values, and retain top-level destructuring as one component.

`jig-routes.ts` recognizes the literal local Jig binding subset by imported symbol identity and explicit project cwd. Connect only selected package startup and reviewed configuration declarations; unrelated packages remain unrooted. `jig-evidence.ts` computes the official FLOW-Package/0 digest over complete maintained package bytes and reads installed Jig approval before application import and after all verification. Require matching selected package/settings/digest and stable approval/revision under the existing deadline. Never run review, use editable lock metadata as approval evidence, or run Jig during explain. Runtime eligibility determines required route receipts; type-only ancestry and test support cannot activate routes. These receipts establish freshness and selection, not hostile-executable authenticity or runtime coverage.

Run the full preprocessor when current source contains a case-insensitive
`no-default-lib` attribute. Preserve the unsupported-directive blocker.
Native span indexing may skip subtrees without requested UTF-16 start positions.
Use inclusive ranges, disable pruning for unknown ranges, and retry the full
walk for any missing required span. Preserve native queries, mapping diagnostics,
and fresh per-analysis source comparison.

## Local Contracts

Preserve published check/explain JSON keys and gate codes (0 pass, 1 reject,
2 incomplete). Help/version skip project loading and candidate execution.
Keep diagnostics on stderr and machine data on stdout. Explain and config
inspection never execute candidates. Formatting stays in CI.

Evaluated checks save `.bonsai/report.html` by default. `--report PATH` selects
another destination. Check-only `--no-report` skips generation and destination
work. Reject their combination before project work and input overlap before
cleanup. Preserve console formats and suppress hints in quiet mode.

Compare canonical filesystem paths when validating a Git root for `--base`. A symlink or macOS temporary-directory alias can identify the same checkout. Preserve the caller's root spelling in reports and recovery commands, retain invocation-relative policy resolution, and reject actual subdirectories of the checkout.

Deadlines include startup, stdin waits, and stdout delivery; await report writes before clearing them. Cancel blocked output on timeout or signal, and preserve the first failure status through late stream errors. Expired commands cannot succeed. File targets normalize against the project root. Recovery commands preserve effective project options and shell quoting. Bound human check details and explanations with `--limit` (20 by default, 0 for all); machine reports stay complete. Human failed check reports go to stderr, successful reports to stdout; JSON/plain gate records stay on stdout. Carry semantic roles through wrapping: red critical alerts, amber incomplete/provisional states, primary values, neutral detail, muted structure, and cyan whole commands. Quiet mode keeps errors and repairs while suppressing progress, metrics, and next-step hints. Terminal rendering uses stream-specific capabilities; canonical redirected help and generated documentation stay unstyled.

Human check summaries include elapsed time; verbose reports add measured phases. JSON includes command timing and candidate timing even without complete evidence; early errors retain partial timing on stderr. Skipped phases use null durations and interrupted phases remain explicit. Keep command setup/base work separate from candidate feedback, whose measurement and limit preserve policy semantics. Command elapsed runs from runtime clock origin through report preparation; final serialization, delivery, and cleanup are outside the normal report. Quiet suppresses timing metrics, explicit JSON retains data, and plain TSV columns stay stable.

Source timings nest retained-size measurement, compiler setup, full type checking, and dependency graph collection beneath source analysis. The native diagnostics phase includes independent lexical AST/name preparation while the complete diagnostic batch runs; both tasks settle before reporting native errors or accepting lexical facts. Rust adds measured worker overhead after the same four source phases. Child measurements survive parent reports and interruptions without exposing mutable internal arrays.

Static identifier and quoted registry keys identify the same action names. Computed keys, spreads, and inline handlers remain unsupported.

Test subject discovery may follow test-helper references to already rooted production. Discover subjects independently of support ancestry, then attach supporting tests without traversing into production. Shared assertions must not justify unrelated callers. Retained inventory cost is independent of these relationships.

`retention.ts` tracks four independent runtime/production traversal flags when finding reachable components. Reuse ordered reachability for the same handler or registry within one snapshot, and for the current supporting test while attaching its observations. Record each observation's membership separately and in attachment order. Supporting-subject discovery attaches each observation once per test and may stop after all observations are attached. Preserve every individual observation, traversal state, ancestry order, and test/production boundary. Graph facts never carry across analyses.

Explanation JSON includes shortest static `contractPaths` per obligation and
`verificationSubjects` separating references to subjects from inherited support.
Use neutral static labels for human contract, registry, reference and support
paths. Bound each path, subject and verbose relationship list through `--limit`
while preserving machine records. Static paths cannot establish execution or
ancestry for unrelated registry actions.

`intent.ts` validates the optional effective product intent and traces a component's existing observation ancestry to Gherkin `@intent:<id>` commitments, user jobs, and the product purpose. Keep inherited tags on concrete scenarios without changing check identities or dropping obligations. Review mode displays unknown and unlinked intent without blocking read-only explanation. Human intent paths obey `--limit`, and machine output preserves their associated checks. Verbose human explanations show the recorded hypothesis, evidence status, source, and available limitations through graduation. These details come from the commitment record and leave static ancestry and independent verification intact.

Enforce mode roots and counts only concrete scenarios in the effective approved plan with live commitment ancestry. Keep `surface.ts` pair normalization shared with the compiler. Match exact scenario fingerprints and their multiplicities under isolated verification. Preserve the approved scenario order under serial verification and the step order within every scenario under both profiles. Use the same execution profile for the historical plan, candidate, and evaluator. A protected Git base selects the active plan during a reviewed transition, and an old plan cannot be replayed after its replacement becomes the base. Missing approvals never remove the candidate's authored observations from execution or reduce retained cost. `intent-lifecycle.ts` validates bet, obligation, retirement, and dependency records. UTC dates and findings inform review while approvals and all live obligations stay in force.

`impact` projects withdrawal from the current static graph without running handlers. Match the effective roots and selected approval profile in enforce mode. Preserve observations another live commitment still supports, and report withdrawn observations and production components whose affected observations are all withdrawn alongside shared components. List live commitments that directly declare the target in `bet.dependsOn` separately from ancestry, using the effective policy. Show the recorded migration plan with the obligation in human output. Keep current retained cost and calculate only the projected global allowance. Unresolved analysis, action bindings, or scope do not produce a withdrawal projection.

For optional `bet.flag`, list other live commitments with the same exact
reference. These are effective intent declarations independent of gate,
ancestry, and verified usage.

Every explicit obligation needs an authorized scenario with its tag while the obligation is active. Show supported experiments awaiting a decision and unresolved dependency conditions alongside scheduled reviews. `policy.ts` calculates the enduring allowance from the union of pairs rooted in established commitments, retiring commitments, or obligations. Temporary allowance is the difference from the same capped policy applied to the full authorized surface. Shared pairs contribute once, so this explanation of the ceiling creates no second budget.

`product-review.ts` projects advisory review facts from effective intent and the available lifecycle assessment. Reuse it for check JSON, the human check report, and the Action summary. Preserve recorded sources, limits, and guardrails for ungrouped commitments. Show direct upstream lifecycle states and findings as recorded and leave readiness to the decision owner. Keep the legacy snapshot assessment intact and the projection outside snapshot validation and gate evaluation. Check JSON also carries the evaluator's per-file `Decision.retainedMeasurement` when available. Keep machine facts complete and preserve check and objective plain columns.

Human Product review selects open decisions ahead of pending details and established experiment history under `--limit`, then groups the selected entries by objective. Show the UTC assessment date when available. Keep unknown objective references advisory and use lifecycle findings for unresolved dependencies. Experimental guardrails can prompt review alongside product evidence. Established findings retain their sources, limitations, and guardrails as history. Expose metric references as authored text and preserve effective policy in withdrawal previews.

`explain objective <id>` reads terminal experiment history and current experimental or retiring commitments from effective intent before source collection. Human and JSON output include recorded product and operational findings. Preserve terminal history and existing plain records, bound only the human entries with `--limit`, and report an unknown objective with exit 4. Product review links to the lookup with the same policy context.

`historical-contracts.ts` compiles the protected Git revision’s maintained features and literal binding metadata for `--intent-base`. Apply the live inventory's exclusion checks at each directory before descending. Keep archived project dependency installation and handler execution out of this path. The current candidate still requires full analysis and independent evidence. Existing `--base` retains its source and budget comparison semantics.

`explain --scope-plan` requires an explicit `--intent-base` and the protected
check's isolated or serial profile. Use canonical historical compilation,
current source analysis, and `intent.ts`'s authorization fingerprints. Preserve
duplicates, exact compiled values, step order, commitment links, and relative
order changes in the serial profile. In enforce mode the base must match a
reviewed plan in that profile. Incomplete source or contracts produce exit 2.
This read-only comparison grants no approval and runs no handlers.

Initialization never executes project code or overwrites existing files. Capture root/nested Gitignore rules, standard generated/lock/cache exclusions, symlinks, and nested project boundaries in optional `config.exclude`; report skipped paths. Keep directories as inventory entries so future authored files count. Runtime inventory uses the effective configuration's exclusions, never mutable candidate ignore files or newly added project markers. Required starters must not be excluded. Starter contracts remain commented and draft policy defaults require calibration; initialization never manufactures passing evidence.

Missing maintained files or directories remain incomplete, with their project-relative path and a concrete repair. Local configuration errors offer restoring the path or updating `maintained` in `bonsai.json`; explicit and piped policies name their selected source instead. An inherited base policy requires restoring its declared path. If the missing input belongs to the selected historical base, identify that revision and recommend selecting a base that contains it; restoring the current working tree cannot repair an archive. Recovery inspects the selected configuration with the same quoted root, base, and policy arguments. Never silently skip a required input or change inventory to make a check pass.

Incomplete human reports lead with deduplicated blockers, distinguish unrun checks, and label budget/ancestry consequences as provisional. Full JSON/plain facts remain compatible. Resolve literal dynamic imports to their selected exports; preserve unused sibling accounting. Computed module paths and computed namespace selections remain incomplete with source locations and expressions. Inventory membership covers measured JSON modules as well as TypeScript; data imports remain charged and fingerprinted without treating computed module paths as resolved.

Failed observations may add a diagnostic `response` preview when the action returned normally. Bound its representation to 512 Unicode code points and 2 KiB, with depth two, eight object fields, five array slots, and 32 field visits; mark truncation and avoid getters, custom inspection hooks, and proxies. Bound property names before formatting and use placeholders for Symbols and BigInts. Own-key enumeration still scales with the response object; these are representation limits, not a constant-work guarantee. Cache the preview per action occurrence and display it once for dependent failures. Keep every observation, existing error, and verdict intact. Returned `error` or `status` fields remain ordinary application data; thrown action errors retain their own cause without a stale response preview. Validate the optional field in isolated evidence shards, and preserve legacy records without it.

The internal `project-bindings-v1` adapter recognizes only the known application worker's `loadActions` import of `target.url`, where a const target comes directly from `projectBindingTarget` with the loader's own project/config/fingerprint parameters. Match both modules' contents to the installed checker implementation, including in archives; symbol linkage alone or filenames never authorize a loader. Validate maintained membership and fingerprint before loading; require a matching binding-import receipt in evidence. Record source provenance without granting registry-export ancestry. Other computed imports, including lookalike helpers, remain unsupported. Pass the effective configuration through the worker; never substitute candidate-local scope for trusted policy input.

TypeScript `check` and `explain` use pinned tsrs diagnostics and semantics. Native binding suffixes select the explicit Python or standalone Rust adapter and their own exact analysis receipts. Keep `--engine rust` as a compatibility spelling and reject other engine values with actionable usage guidance. Never run a reference JS compiler program, binder, or checker in production. TypeScript scanning and local lexical AST parsing are permitted for exact accounting. Keep complete diagnostic categories, original ambient type discovery, source locations, binding receipts, and shared graph rules. Known default-library directive differences and lexical parser gaps must remain explicit blockers. Native metadata records backend/version, `native-diagnostics`, and `complete` or `unsupported`. Base and candidate use the native checker.

Prefetch symbols for the graph's consumed nodes: identifiers, literal dynamic-import specifiers, component declaration names, and binding-loader target expressions. Retain whole property-call callees only for direct variable initializers, the form required by the binding loader; ordinary calls use their property-name identifiers. Preserve unsupported-declaration facts and loader expression exceptions when narrowing requests. Group dynamic module identities before asynchronous export lookups so repeated imports issue one lookup per module within that fresh analysis.

Native semantic batches must return exactly one result per requested location;
truncated or surplus batches fail before source facts can be admitted.

Keep the shared frontend, streams, styles, deadlines, and recovery options.
Resolve native dependencies from the checker. Select static-musl when the Linux
GNU loader is absent. Only `BONSAI_NATIVE_BINARY` selects an explicit API server.
Clear `TSRS_BINARY` in workers. `native-install.ts` uses the shipped lockfile
for installed repairs, and the checkout lockfile and development-only
`tsconfig.json` for checkout repairs. Unpublished targets get matching compiler
source and local override guidance. An unavailable override asks for a valid
local path. Checks and metadata commands never compile missing backends,
download packages, or auto-install prerequisites. Help/version never start a
server. Bound worker output and reap the compiler before worker exit, forcing
group cleanup after the grace period. Missing or malformed workers are runtime
failures. Interrupted source analysis stays incomplete with measured inventory
and no evidence.

Verification workers use the native path without engine-selection IPC or a private self-host engine override. Application handler arguments and evidence obligations stay unchanged. Authored Rust remains measured and unsupported unless selected by the experimental standalone .rs binding adapter. `standalone-rust.ts` owns pinned read-only inline-project semantic facts; `rust-process.ts` owns exact Rust toolchain identity, compile-once private harness artifacts, and completed framed native action plans. This boundary rejects Cargo, generated/conditional/trait/macro/FFI and mixed-language semantics rather than claiming workspace support. Reject semantic references into std::fs and std::thread, including aliases, before execution: candidate code must not gain capabilities to race or replace its completed-result file. The file is not independently authenticated by Rust; the bounded capability restriction is required until an isolated execution adapter exists. Standalone Rust collection never imports the TypeScript graph collector in the CLI parent. Disable eager analyzer cache priming for short-lived standalone checks; perform fresh semantic queries on demand and bind the shared setting in the toolchain receipt. Batch independent semantic definition queries with at most 64 in flight and consume their facts in source order; preserve the total request bound and cancellation. Interrupted post-collection/final Rust identity captures also preserve the report and block verification. Interrupted toolchain/analyzer collection conservatively adds a whole-file byte payload charge to plain Rust tokens so unavailable syntax cannot hide literal cost; completed collection replaces this bound with exact lexical-v1 costs. It returns the complete initial measured inventory with no partial graph, identity, or evidence. `explain` never compiles or imports candidates; checks reuse the existing parent-owned assertions. The parent passes the compiled-program receipt and ordered requests through bootstrap. Rust exhausts input before handlers run; stdout/stderr are sinks. It opens an exclusive unsigned result file only after the entire plan returns; Bun reads it only after successful native exit. The authenticated outer result path and key remain in Bun. Native result directories live under the verifier-owned compiled-artifact directory for cancellation cleanup. Rust JSON decoding marks nonfinite or unsafe integer-valued numbers as non-transferable, so selection rejects rounded values (including nested aggregates) while unrelated fields remain independent. All authored harness template bytes remain checker cost. Rust lexical-v1 measures actual analyzer tokens and literal payload bytes for both files and components; comments stay charged and formatting whitespace is free. The immediate post-analysis Rust toolchain capture is passed within the same snapshot invocation into compilation, avoiding a duplicate capture with no intervening candidate execution. Direct verifier calls capture their own context, and final integrity always recaptures fresh bytes; never cache this context across checks. Fresh toolchain captures read small files directly, stream large files through shared scratch space, and use directory entry types for traversal; preserve framing and fresh regular-file checks without caching content or source/evidence facts. Tools resolve outside the candidate root, candidate PATH entries are removed, and the receipt includes versioned compiler shared libraries. All candidate Rust files retain full cost. Retiring the unused prototype deletes its authored sources rather than excluding them.

Native verification gives descendants a private `BONSAI_NATIVE_SESSION`
broker descriptor. Protocol 2 binds checker realpath, loaded checker/SDK/lexical
content, captured absolute binary override, and compiler environment. Only
private CLI context and explicit cosmetic exclusions can vary. Borrow matching
scopes by validating and forwarding the descriptor. Defer byte comparison
until an actual request, before contacting the owner. Only the creator closes
the scope. Start the lexical worker on the first matching request, validating
the loaded-code context. Changed context/content and a busy worker use the
fresh Rust path. A matching failed session reports failure.

Share only lexical module initialization. Every request freshly reads source
and declarations, creates an SDK/native process and program, collects complete
diagnostics, and closes it before returning. Validate request identities and
complete facts before acknowledging reuse. Bound frames and per-request
diagnostics. Retire the process after invalid frames, unaccepted results,
disconnect, or death. Close sockets and reap workers at verification end.
On owner death, stdin EOF and a session-scoped parent-liveness watch abort
active compiler work even if EOF is delayed. Clear the watch at shutdown.
Normal cleanup removes the socket directory. A hard kill before lazy startup
can leave an inert directory. Transport, waiting and cleanup share existing
deadlines. Application loaders still inventory and fingerprint before import
even after the isolated verifier validates the frozen binding receipt once.

`evidence.ts` defaults to `isolated-scenarios-v1`, with one worker per runtime-reported available CPU, bounded by scenario count. Each scenario gets fresh application modules in its own process with sequential steps; external resources remain the project's responsibility. Round-robin feature files, preferring groups with no active scenario before overlapping busy groups. Fall back to busy groups to fill every available lane, including single-feature projects. Queue descending action count within each file, preserving authored ties there and all reported observations. This private schedule does not grant cross-scenario execution-order semantics. `check --serial` selects `in-process-v1` with one fresh process and shared modules across ordered scenarios. Execution mode is CLI invocation state; reject obsolete `config.verification` settings. Each scheduling lane owns a non-inherited native broker, reusing only lexical initialization across scenarios. Bound active scenarios, retain original observation order, validate every shard's exact checks, profile, fingerprint, and binding receipt, and execute all obligations even after assertion failures. Infrastructure failures cancel peers and stop queued work. One shared deadline includes startup, queueing, and broker cleanup; Unix process groups terminate ordinary descendants, with bounded graceful cancellation before forced cleanup. Snapshots record the selected runtime plan, and policy accepts only its matching evidence profile.

Application code never runs in the runtime that owns assertions, required IDs, identity, binding receipts, or evidence serialization. Each application subprocess hosts a separate worker heap with no verifier IPC descriptor. Drain and close bootstrap input, replace it with a null descriptor, and keep the fresh authentication key in the main heap before starting the candidate thread. Terminate that thread before opening the exclusive result file; authenticate the bounded complete result after successful process exit. Pass only the selected compiler receipt into application execution; keep the authentication key and authenticated outer result path in Bun. Python uses its completed external process plan below instead of a JavaScript candidate thread. Preserve cleanup on cancellation, malformed results, and worker death. Transfer and start the private native message port before candidate import and ignore the public parent port. Do not put signing keys or evidence in the candidate heap. Capture native channel/cloning operations before import; never call mutable port methods afterward. Establish envelopes without prototypes before invoking candidate code. Accept only private-port responses matching the requested action, order, and every selector. Candidate-supplied evidence, malformed frames, replays, and interrupted calls cannot pass. Keep non-transferable selected values failed; unrelated accessors, proxies, and non-transferable fields must not execute merely to render a diagnostic preview. This JavaScript/process boundary does not sandbox OS privileges or filesystem access.

`python.ts` owns the bounded installed-CPython transport, interpreter receipt, AST/tokenize source validation, and completed action-plan transport. `python-program.ts` embeds its standard-library program as charged checker source; this is not Python per-function self-analysis. Analysis never imports candidate code. Actions verify per-module analyzed digests and freeze all owned bytes before initialization; source-only loaders compile the same validated UTF-8 text used by analysis; reject alternate encoding cookies before any initializer. OS exports are limited to getpid, and all builtin open calls are unsupported: mutation or creation/truncation success can reveal excluded path state. Resolve reflection checks by builtin identity so allowlisted re.compile remains supported. Resolve relative from-list members without inventing a leading dot. Reject explicit deletion of Python names and module-level exception aliases that implicitly delete statically resolved bindings, because stale static bindings can otherwise fall back to forbidden builtins. Keep ordinary container-item deletion separate. Reject all dunder import aliases before resolving imports so module metadata cannot redirect Python package loading. Explicit scalar math/string data exports may be read; keep escaped callables/modules blocked and validate fully qualified calls by their allowlisted identity. Loaders compile frozen content and bypass existing bytecode caches. Missing or mismatched bytes block before any candidate code. Startup/analysis interruptions preserve measured inventory, interrupted timings, and no fabricated identity/evidence. Keep startup flags isolated/site-free and hash actual interpreter/configured and mapped libpython plus preloaded standard-module source/cache/extension bytes. Module initializers resolve against prior bindings, including defaults and annotations; defer ordinary function bodies to the stable final module scope. Check transitive initializer dependencies and preserve annotation-only declarations as non-binding metadata and reject compound name rebinding, cyclic module initialization, and wildcard imports. Resolve external-call restrictions by identity so maintained functions named read/system remain callable. Restrict candidate standard-library imports and attributes to explicit exports; block escaped builtin/stdlib values, subprocess launchers, and module metadata mutation. Later installed stdlib imports remain available through validated stdlib package paths; the receipt is analyzer context, not complete transitive application dependency attestation. Do not require Python on TypeScript paths or install backends during checks. Unsupported syntax/imports/mixed executable languages and missing required metrics remain incomplete. Python workers share the existing verifier's profiles, deadlines, selected-value protocol, parent assertions, fingerprint receipt, and process-group cleanup; never add a second evidence evaluator. Registry initialization must use the shared module-initialization edge and never root all handler values. Source.actions remains the actual production handler. Omit implicit startup hubs/edges for test files; explicit test references may inherit already supported production but cannot grant production ancestry. Classify conftest.py, test.py, and tests.py (including package-local and case variants) as test support before resolving imports. Production and binding imports of test modules remain unsupported. Eager module annotation expressions participate in initialization ancestry. Resolve from-list members as potential maintained submodules before kind/test checks. Generators and unresolved local attributes (including coroutine/frame traversal) are unsupported; only explicit scalar data fields are admitted. Recursively reject selected integers outside the JavaScript safe range before JSON transport, without rejecting unrelated fields. Pass selector plans to Python and serialize each selected value independently. Close bootstrap input before candidate import; stdout/stderr are non-authoritative sinks. Open the exclusive completed-result file only after every handler returns and consume it only after successful process exit. Keep signing keys and assertions in Bun. Capture codec/file operations before candidate import; directly supported attribute mutation and descriptor/device writes remain incomplete. This is not a hostile-Python sandbox. Optional Source.files executable/kind facts describe source independently of coverage. Python fingerprints additionally bind root uv/Poetry/Pipenv/pylock lockfile presence and bytes.

Supporting coverage may opt into `coverage.scope: "maintained-production"`.
The collector supplies file `kind` and optional `executable` independently of
report selection. Reuse one built-in TypeScript transpiler for the Bun target
per collection. Match default import trimming without tree shaking or dead-code
elimination. Inspect emitted lexical syntax, ignoring empty statements and
local empty exports. After context, parse, and macro guards, definite runtime
function/class/variable declarations and direct call statements can skip duplicate
emission. Ambiguous forms still go through Bun.
Preflight macro attributes and specifiers before transforming any candidate.
Keep graphs and full-file charges unchanged.

Classify only the default context. Unmeasured or inherited configs,
import-preservation/legacy/decorator flags, Bunfig files, transform/preload
overrides, unavailable transpilers, and parse/transform failures leave
classification unknown. Preserve unknown separately from nonexecutable.
Missing facts or required report entries leave scoped coverage incomplete.
Legacy aggregate coverage needs no file-set facts. Normalize reported paths
against canonical maintained files, reject aliases and foreign paths, and
recompute floors from required production entries. See the
[file-set assurance limits](../docs/verification.md#require-maintained-production-file-scope).

## Work Guidance

Failed isolated action plans allow up to 250 ms for graceful shutdown, then kill
the process group. Continue cleanup immediately after confirmed process close;
do not spend the rest of that grace period waiting for an already closed worker.
Always reap the worker and kill remaining group descendants before returning.

The standalone Rust analyzer uses exactly two internal threads with cache priming
disabled. This fixed, bounded analyzer parallelism reduces semantic resolution
latency without increasing the number of isolated application scenario lanes,
which remain CPU-bounded. Share these fixed options between LSP initialization
and the fresh toolchain digest. Preserve every semantic query, diagnostic,
source check, and final integrity capture when tuning resource use.
Within collection, reuse one UTF-8 buffer and line index per freshly read file.
Reuse the exact lexical cost of each top-level syntax item for both its component
and the full file total, including standalone top-level trivia.

Python builtin and standard-library type names may appear inside supported nested annotation expressions, including subscriptions, tuples, qualified names, and unions. Builtin exception classes may be referenced directly or in tuples in an except clause, or directly as a raise exception/cause; calls, lists, and non-exception builtin values remain subject to callable-escape checks. Selected mappings admit only exact dict, Counter, and defaultdict types, check membership before indexing, and recursively validate selected keys and integers without visiting unrelated fields. Annotation context stops at calls and other executable expressions; reflection restrictions and ordinary callable-escape checks still apply.

Follow the root BDD loop before changing acceptance, ancestry, accounting, or verification behavior. Exercise the public promise through a real CLI feature; keep exhaustive compiler/protocol cases in lower-level tests. Specification support must observe the implementation rather than reimplement its policy. Use sandboxed product faults to demonstrate sensitivity when adding contracts for existing behavior.

Use the repository CLI skills for changes to the command contract and presentation. Keep policy overrides explicit and preserve trusted base rules.

## Verification

`bun run check`, `bun run test`, and `bun run demo`

## Child DOX Index

- [report/AGENTS.md](report/AGENTS.md): offline dashboard projection, browser interaction, embedded assets, and artifact delivery.
