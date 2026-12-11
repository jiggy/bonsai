# Purpose

Verify acceptance rules and observable CLI behavior.

## Ownership

Core gate tests, subprocess CLI tests, and `self-host.test.ts`, which checks the complete maintained root and an archived copy through the native CLI. `reference.ts` and `compiler.ts` own the independent development TypeScript oracle and bounded compiler-session regressions; neither ships in the npm package.
The native decision parity test builds the reference inventory from oracle source facts before comparing the full decision and its recorded measurement.
The checkout regression saves the actual CLI JSON for CI. Both root forms
require complete observations and ancestry, match the effective budget unit,
and reconcile the actual decision and exit with the measured overage. Size is
the only allowed rejection during stabilization.

`cli.ts` supplies fixed-entry CLI launches and environment defaults. `runCli` returns raw results; an explicit `env` replaces defaults. `project.ts` writes provided fixture sources and policy. `terminal.ts` supplies PTY probing, quoting, and ANSI state. Keep specialized async, copied-checker, and PTY lifecycle handling local.

`report-browser.test.ts` is an opt-in browser technical test, skipped by the ordinary suite unless `BONSAI_BROWSER_QA=1`, and outside the published package. It generates reports through the actual CLI, verifies that HTML creation does not replay handlers, then opens only the report bytes with Chromium `setContent`. Load the isolated pinned Playwright tool through its temporary package context, block HTTP(S) requests, and archive actual screenshots separately from assertion results. Do not claim visual quality without reviewing those captures.

`html-report-timeout.test.ts` dispatches the registered command deadline during actual report delivery, checking first-failure exit status, matching structured diagnostics, and preservation of the prior artifact. Keep its uninstrumented verdict controls, independent named-filesystem-import preload control, and positive dispatch marker; a failed setup or a timeout before evaluation does not establish the delivery regression.

`html-report-cli.test.ts` covers default and explicit destinations, `--no-report`, unchanged JSON and quiet streams, single handler execution, and effective maintained-scope protection. Metadata and wrapped conflict diagnostics remain in the CLI metadata and presentation tests.

`native/` owns development-only comparison and benchmark tools. Keep their real production dependencies traceable; test classification does not grant ancestry to unrelated production. `native-session-owner.ts` is the maintained child entry for owner-death tests, taking the consuming root, JSON file list, and descriptor destination as arguments. Optional `--ready <path>` arguments signal completed warmup and enable graceful SIGTERM cleanup for reuse probes; ordinary owner-death callers retain their existing behavior. Its real collector/session imports stay visible to the source graph rather than embedded in generated script strings.

## Local Contracts

Retained cost regressions exercise the real CLI with the same inventory under
raw accounting, weighted admission, and checkpoint replay. Preserve policy
provenance, strict and budget-only replay, legacy imports, and the original
verdict. Verify stale copies and ineligible weighted roles separately. The
offline HTML must embed the same file charges and inventory as the JSON.
Check the nested settings in human and plain output as well as JSON.

Assert outputs, streams, exit codes, and candidate behavior. Check presentation regressions use real PTYs and inspect ANSI foreground/dim state on meaningful text, including wrapped continuations and independently redirected streams. Use isolated fixtures and remove them in cleanup. CLI tests must exercise the executable rather than duplicate its parser.

`explanation-human.test.ts` checks static paths, output limits, and amber warnings across wrapped intent findings. Verbose explanations preserve recorded evidence through graduation, while ordinary explanations remain concise. Enforcing explanations retain authored paths, selected observations, and the read-only exit status even when the reviewed plan rejects the scope. `html-report-client.test.ts` checks effective intent, authority and lifecycle findings, and escaping in saved settings.

`intent.test.ts` also covers objective metadata, human Product review grouping and ordering, effective policy selection, amber wrapping, and the contextual withdrawal command. Withdrawal output checks distinguish live direct dependents from retired and indirect ones, preserve complete machine records under a human limit, and show the recorded migration plan.
Objective history checks cover effective reviewed intent, optional evidence and guardrails, plain record compatibility, wrapped warning color, empty and missing objectives, and complete machine records under a human limit.
Product review checks cover guardrail validation and reviewed-policy selection, wrapped amber findings, and independent executable verification.
Keep the same effective objective and guardrail facts in the complete machine report. Scope plan comparisons preserve concrete compiled values and repeated occurrences in both profiles, with order changes reported for serial review.
Withdrawal flag checks cover effective-policy selection, other live declarations, complete machine records, and amber wrapped alerts.

`intent.test.ts` checks scope fingerprints, isolated and serial order, replacement-plan replay, ongoing obligations, and full retained cost for parallel changes integrated under one ceiling. The disposable checkout links trial, graduation, implementation replacement, withdrawal preview, protected retirement, and pruning while preserving shared behavior. Keep the impact warning amber through wrapped text. `intent-lifecycle.test.ts` checks authored lifecycle validation, UTC review boundaries, dependency findings, and supported bets awaiting a decision. `contract-numbers.test.ts` exercises lossless authored numeric input and expected values, including native Python approval and execution profiles.

## Work Guidance

Queued-application drift regression in `evidence-parallel.test.ts` changes a maintained input in one scenario and requires the next fresh loader to reject before importing or calling its handler, independently of final snapshot integrity.

`evidence-authenticity.test.ts` covers handler attempts to rewrite genuine evidence using process IPC, raw descriptor frames, prototype setters, heap-key recovery, event-dispatch hooks, port-start replacement during binding import, and forged public parent-port messages, through both verification profiles and the real CLI. Its direct action-plan probe verifies genuine selected values without compiler or broker setup and requires deadline rejection when a raw-descriptor attacker never settles. Result authentication belongs to the subprocess main heap, after the candidate thread stops; no verifier descriptor may remain in candidate reach. Preserve public evidence schemas, failure previews, every observation, state profiles, cancellation, and descendant cleanup.

`github-action.test.ts` exercises the real action entry point against independent Git consumers. Preserve strict base policy and inventory, over-budget growth and pruning, failed or incomplete verification, serial invocation, missing history, actual metrics, and rejection of missing, malformed, or contradictory reports. A malformed UTF-8 policy blob must surface the pinned-base diagnostic without budget outputs. Preserve the enduring and temporary amounts in the enforce-mode summary under one global ceiling. Hosted composite smoke checks live in `.github/workflows/action.yml`. Setup failures do not establish the intended gate behavior.
`trusted-review.test.ts` checks the reference resolver with a local API stand-in and compares fresh full reports from disposable consumers. Exercise moved subjects, crossed and stale report bindings, and separate integration eligibility and gate rejection. Keep independent signing and live deployment qualification outside the suite.

`skill-references.ts` synchronizes selected canonical documentation into the installable skill, using the inventory collector for source and output enumeration.
Its fixed source maps identify the maintained sources. Freshness compares regenerated bytes and exact output inventories without generated checksum manifests. Generated pages carry no maintenance notices.
`skill-references.test.ts` verifies portable references, unchanged examples, drift repair, bounded output ownership, the real CI patch export, and independent Git branch merges without checksum conflicts.
These tooling regressions grant no product allowance and keep reference generation in the read-only job.

Preserve regression coverage for budget, ancestry, evidence identity, worker deadlines, base policy, and interrupted runs. `verification-policy.test.ts` checks schema and malformed serialized evidence rejection; `fingerprint.test.ts` checks excluded root lockfile presence, content, and removal as evidence inputs.

`retention-state.test.ts` preserves distinct runtime/production traversal states, ordered individual observation membership, supporting-helper cycles, registry initialization, and fresh results after graph edits. Retention refactors may reduce repeated work without changing these facts or adding product allowance.

`identity.test.ts` and `snapshot-schema.test.ts` cover content identity, relocation, runtime options, and nested serialized facts. A fixed independently computed digest spans both small and streamed files to preserve the identity byte format during I/O changes. `runner-cli.test.ts` exercises completed analysis receipts through both actual verification profiles with an unavailable unused compiler, and requires fresh context capture when no receipt is supplied. `identity-fixture.ts` supplies explicitly assumed identities only to pure evaluator fixtures. `runner-adapters.test.ts` checks concrete report correlation, counts/floors, stale files, containment, and actual command cancellation. `runner-real.test.ts` is the opt-in pinned-framework consumer smoke; ordinary tests skip its network installation. `rust-backend.test.ts` offers a `BONSAI_RUST_PROBE=1` semantic/backend experiment against a disposable Cargo consumer; ordinary tests require no Rust toolchain. Existing native CLI regressions retain the TypeScript checker’s Rust/mixed-scope incomplete boundary. The Cargo probe does not establish standalone Rust acceptance. Native Rust regressions additionally preserve actual literal payload costs, read-only explanation, candidate-tool nonexecution, process reaping, and changes to a disposable analyzer copy without modifying the installed toolchain. `standalone-rust.test.ts` separately exercises compiler-free parent checks/explanations with a positive TypeScript-load guard, measured timeout reports, post-collection identity deadlines, and analyzer/tool reaping, plus actual experimental native bindings through the real CLI under `BONSAI_RUST_PROBE=1`; ordinary technical tests skip toolchain-dependent cases without installing Rust; complete repository self-host tests require the explicitly installed pinned Rust components for the authored Rust-team outcome. Keep its consuming contract as technical compatibility data, without additional root allowance.

`domain-steps.test.ts` checks literal metadata extraction and compilation with
the production parser: preserved context and captures, individual obligations,
canonical surface, outline isolation, ambiguity, and unsupported syntax.
`domain-integration.test.ts` compares native facts with the independent reference,
checks provenance and selected ancestry, and verifies real application results
and wrong consequences in both execution profiles. Explanation and malformed
metadata controls must leave registry and handler execution markers absent.

`jig-routes.test.ts` covers the bounded literal route forms, native/reference
ancestry, selected child methods, inert exports, unsupported or unmeasured
selection, and read-only explanation. Its type-only fixtures do not qualify
installed Jig. `jig-evidence.test.ts` independently checks FLOW-Package/0 bytes,
complete maintained package scope, inspected approval shape and selection,
stale source, unstable approval, bounded output, deadlines, and descendant cleanup.

`jig-real.test.ts` is the explicit `bun run test:jig` consumer smoke, skipped
unless `BONSAI_JIG_SMOKE=1`. It installs exact Jig `0.1.0-alpha.42` and Flow
`0.1.0-alpha.15` with generated then frozen locks, uses the actual named CLI,
and requires a qualified host. An opted-in setup or execution failure must fail,
not skip. Preserve the passing application control, selected child-method
ancestry, no-execution explanation, stale-review rejection before wrapper
initialization, and wrong-result rejection after explicit re-review. The publisher
Given must reach the real Flow as input; its Then independently requires the
sample status and practice materials for that explicit reader problem. A faulty
sample must fail while the material/context observation still passes. Control and
fault use the same declared policy. Ordinary tests do not install these packages;
the dedicated read-only CI job owns host provisioning and residue checks.

`cli-base-paths.test.ts` exercises real Git roots and aliases through config, check, and explain, including worktrees and actual-subdirectory rejection. Preserve the caller's root spelling, invocation-relative policy paths, and historical plan traversal of saved directory exclusions. The macOS native platform job runs this file with installation regressions so canonical-path bugs stay covered beyond Linux.

`observation-diagnostics.test.ts` preserves actual returned failure context without changing application error semantics. Cover a real nested CLI failure, grouped human details, bounded safe previews and visible truncation, expected error-valued responses, and thrown actions. Isolated evidence regressions validate the optional diagnostic field and continue accepting legacy records without it.

Product promises belong in executable `features/*.feature` contracts when they meet the stakeholder, context, observable-consequence, and redesign-stability bar in the root BDD workflow. Detailed technical assertions stay here even when they exercise the real CLI. A refactor or technical regression does not require a new BDD scenario. When reclassifying an assertion, preserve its regression and record the destination; test counts and internal report fields do not establish additional product allowance.

`accounting-contracts.test.ts`, `source-contracts.test.ts`, `check-contracts.test.ts`, `project-contracts.test.ts`, `ux-contracts.test.ts`, and `evidence-contracts.test.ts` preserve technical assertions migrated out of product features. These are ordinary integration/schema regressions, not another product-contract manifest. `accounting-fixture.ts` arranges invalid contract files without assertions or test-runner side effects; acceptance bindings must not import it.

`ux-contracts.test.ts` preserves exact wrapping, timing headings, and quoted retry execution separately from the product examples. `explanations-cli.test.ts` preserves raw check completeness and verifies order-independent requirement observations without hiding wrong values or duplicates; a real-check control proves the application-load marker works. `evidence-contracts.test.ts` checks interruption observations with non-prefix active IDs and later starts. Compaction regressions preserve exact token charges and passing evidence before and after pruning.

Focused specification runs select authored cases and execute their real command bindings; they are development feedback, not a replacement for complete root verification. Controlled product-fault checks must use disposable copies, establish a passing control, and fail the intended observation without accepting fixture/setup errors as proof. The optional authored Rust sensitivity check proves a real rejected handler fails the retrospective Rust-team example, then restoration passes. Keep the four original authored product-rule sensitivity checks distinct from the grouped grammar guard's technical control/fault/restoration proof and from a general mutation score or coverage guarantee.

Isolated verification regressions use actual evidence processes and CLI contracts. Preserve shared scenario state with explicit `--serial`, fresh processes per default isolated scenario, sequential steps, bounded overlap of synchronous handlers, deterministic check order, and every observation after assertion failures. Verify scenarios with more actions enter the isolated queue first, regardless of assertion count, while equal-action scenarios and reported checks retain authored order, using held handlers rather than timing thresholds. Verify automatic worker selection from available CPU capacity and scenario count. Prove shared deadlines, peer cancellation, descendant shutdown, invalid shard rejection, and unscheduled queued work after infrastructure failure. Publish handler/descendant PID readiness records only after complete writes using atomic rename, and require positive PIDs before liveness probes; a file's existence alone must not admit an empty PID record. Runtime profile mismatches must remain incomplete; execution settings must not enter project configuration. Independent lane brokers must not close inherited owners or each other.

Contract compilation regressions preserve every outline row and exact observation IDs/source lines when features are duplicated or split. Use the production Gherkin path; generated AST IDs stay local to each feature file.

Source-analysis and CLI regressions must exercise the production Rust collector or actual CLI; pure-module tests call the corresponding production functions directly. Use the independent TypeScript oracle as an additional comparison, never as the only execution path for a source behavior. Reference-only compiler/session tests may verify the oracle itself. Source conformance includes repeated literal imports, dot and quoted selections, ordinary strings/property references, and unused-export ancestry.

Explanation regressions cover actual reference paths, cycles, registry boundaries,
test subject discovery, and inherited support without granting ancestry to
unrelated tests. Pair pure graph tests with real CLI JSON and read-only checks;
structural explanation facts never claim test execution. Deep single-target explanations retain state-aware predecessor links and reconstruct only requested paths.
Check route-name foreground and dim state after narrow wrapping, plus independently
bounded human details and complete machine facts.

`package-install.test.ts` checks prebuilt target selection without network access. `bun run test:package` packs with npm or uses `BONSAI_PACKAGE_TARBALL` for the exact archive to publish. Verify the archive's lockfile and licensing bytes before installing that same file with Bun in an isolated consumer with a fresh cache and scripts disabled. Exercise the installed `bunx` command through missing configuration, initialization without a README, honest unfinished-setup diagnostics, a real connected contract, and repeat-init preservation, as well as missing-dependency recovery. First prove the ordinary host-selected installation works, then explicitly request both libc variants with `--libc=*` for the GNU/musl comparison. Bun filters optional dependencies by libc. Validate each report's own execution identity so different selected binary bytes change the compiler content digest. Package-registry access is confined to the explicit package, supporting-runner, and Jig smoke checks.

`cli-inventory.test.ts` covers actionable missing-maintained-input diagnostics, preserved scope and candidate files, repair by supplying the real input, and copied inspection commands with quoted roots and effective base/explicit policy. Distinguish missing historical inputs from candidate files and keep declared-input errors independent of report preflight. Verify wrapped alert colors and no-color parity through a real PTY.

`subprocess-ancestry.test.ts` compares complete native source facts with the development oracle and exercises real child execution plus read-only explain. Preserve unused-export, uncontracted launch, test-to-production, builtin/global shadowing, launch-option, and missing-inventory regressions. Test-helper subject discovery must handle chains and cycles without propagating inherited support ancestry into unrelated tests or dead production.

`control-depth.test.ts` covers source-level decisions, transparent formatting/blocks, else-if chains, closures, destructured parameter defaults, lexical module regions, metric validation, legacy compatibility, and the optional boundary. `control-depth-cli.test.ts` checks genuine native behavior/ancestry/size separately from structural rejection, including parameter defaults, and proves protected-base limits survive candidate relaxation. Keep syntax permutations here; the product examples describe the reviewed quality rule.
`module-initialization.test.ts` checks real native CLI startup, read-only explanation, native/oracle parity, erased and explicit type-only imports, re-export loading, cycles, mixed runtime/type traversal, registry isolation, and test-to-production barriers. Actual evidence-worker Bun execution independently probes import and re-export erasure in default and candidate-preserved configs; unsupported worker-context modes block analysis. Preserve type-only subprocess startup rejection, unrelated same-file test isolation, direct shared startup routing, and the original sensitivity mutation after traversal changes. Syntax and traversal permutations remain technical regressions.

`resource-dependencies.test.ts` compares native and oracle facts for literal UTF-8
resource reads, deduplication, provenance, and source-as-data boundaries. Exercise
actual native verification and read-only explain with independently observed
handler execution. Missing/unmaintained, computed, malformed, binary, and symlink
cases must block without running handlers; lookalikes, tests, and runtime input
paths must not manufacture resource ancestry. These are technical regressions
under the existing dependency-scope promise and grant no product allowance.

`class-startup.test.ts` checks definition-time class effects against dormant bodies and compares native/oracle child ancestry while preserving inert sibling rejection. Its real native CLI regression preserves successful exit, passing decision, independently observed handler execution, and complete product evidence in a disposable consuming project. Class-syntax cases remain technical regressions rather than additional product specifications.

Compiler-session regressions compare fresh diagnostics and source facts after changes to source, external declarations, package resolution, missing dependencies, and project roots. Reusing syntax must never authorize stale diagnostics or relationships. The lean-worker regression runs a real handler in a fresh evidence subprocess and checks that inventory validation alone does not load the TypeScript compiler.

Native CLI regressions compare default commands with the `--engine rust` compatibility spelling, preserving real pass/reject reports, evidence, streams, and presentation after normalizing measured durations. Reject `--engine typescript` without running handlers. Compare source facts independently with the development oracle; production never runs a reference pass. Cover interpolated templates, compiler errors, unsupported maintained source, native server failures, base analysis, package discovery outside the candidate directory, and cancellation of both the collector and its compiler server. CLI help and enum validation must work without starting a native server; CI installs the pinned tsrs package before real-native tests.

`native-installation.test.ts` uses the real pinned SDK in an isolated checker without platform packages, preserving actual host detection. Cover supported missing-package versus unsupported-platform repairs, checkout repair with the development config, installed-package repair with the shipped lockfile, ignored upstream overrides, invalid explicit overrides, JSON/human/quiet streams, and blocked handler execution. CI runs these on Intel and Apple Silicon macOS. A configured `BONSAI_NATIVE_BINARY` also requires real native analysis and passing evidence with the matching compiler version. The multi-command case has an explicit 30-second test timeout, and targeted CI uses the same isolation and timeout as the full suite.

Timing regressions exercise real CLI work and delayed handlers, retained measurements after feedback/command timeouts, skipped verification, and base analysis outside candidate feedback. Check nested source measurement, compiler setup, diagnostics, and graph phases recursively against their enclosing duration. Assert finite nonnegative durations and tolerant relationships to wall time rather than exact timings. Normalize only elapsed values when comparing presentation across separate runs; verify primary compiler and command duration colors, muted structure, and semantic interruption states through PTYs.

The native root regression measures the full committed inventory and verifies every declared observation through the actual CLI under the saved feedback policy. Both root regressions require exact observation IDs, fingerprints, loader receipts, the CLI/evidence/native-worker entry-point relationships, and ancestry for every retained component. They log the actual feedback measurement for both checkout and archive forms, including incomplete runs. During stabilization the root may reject only its deferred size overage; a failed observation, missing ancestry, or incomplete analysis must fail the regression. CI sets the test-only `BONSAI_SELF_CHECK_REPORT` path to save the real native report before assertions, including failed assertions' data; it is not a CLI configuration option. A copied archive fixture selects the same complete inventory and uses the saved root deadline, with the checker's installed dependencies linked locally outside the authored inventory. Neither exclusions nor fabricated evidence may hide authored code. Separate consuming-project fixtures keep unsupported Rust measured and incomplete after the obsolete prototype's deletion.

Native runtime guards trap JS compiler factories while permitting lexical parsing/scanning. Require all diagnostic categories. Known native default-library directive gaps must produce a specific incomplete result for owned and imported declarations, never a missing-diagnostic pass. Preserve full fact parity for supported valid syntax; malformed lexical ASTs may be provisional only with blocking diagnostics and no evidence.

`tsrs-collector.test.ts` compares selective native span indexing with a full walk over the maintained lexical trees, including Unicode, zero-width boundaries, and unknown or inconsistent-range fallbacks. These traversal tests complement real native/reference parity; a lexical facade does not qualify native execution.

Lazy project startup regressions compare configuration values, object prototypes, validation, and exact syntax diagnostics with the reference parser. A runtime module-load guard must reject TypeScript in standard-config native CLI parents while allowing and observing its semantic-worker load. Prove the guard with a direct compiler-module load and JSONC fallback controls; metadata-only configuration inspection remains compiler-free for standard JSON.

Native session regressions prove lexical-worker reuse without sharing action results or application modules. Compare warm source facts against fresh reference analyses through edits to owned source, external declarations, import targets, and maintained roots. Exercise actual repeated stateful actions, separate owner scopes, caller-relative binary overrides, and changed runtime options; context changes must retain the fresh-worker behavior.

Package-install regressions must pack the actual npm payload and verify native checks outside the checkout with production dependencies, scripts disabled, a fresh Bun cache, and no native override. Help/version must remain usable without starting a server; missing optional packages and unsupported targets need actionable repairs.

Use asynchronous child invocations while a test owns the broker, so its event loop can serve requests. Protocol regressions cover busy-worker fallback through the real CLI, per-request diagnostic bounds, malformed identities and facts, worker death before acknowledgment, cancellation, and owner death after warm startup. The active-compiler owner-death regression deliberately withholds stdin EOF and still requires compiler reaping and scope cleanup within the existing bound. A delayed native proxy must prove successful requests wait for process exit and cancellation still reaps it after the SDK clears its process field. Keep application call counts and process identities observable without changing compiler module contents.

`identity-cli.test.ts` mutates only a disposable installed-checker copy after actual native analysis to prove identity changes block before handler execution. `native-session-content.test.ts` checks frozen cached-code keys and real fresh-worker fallback after copied checker/SDK changes, with unchanged candidate files. `native-session-ux.test.ts` proves that ordinary, verbose, and machine checks reuse one matching lexical process while retaining fresh source analysis. These probes never modify the installed dependency tree. Report-path overlap tests preserve authored input bytes before any command can run.

`html-report-model.test.ts` covers pure fact projection and context compatibility; `html-report-output.test.ts` covers maintained-input protection and atomic delivery; `html-report-cli.test.ts` covers actual command outcomes and single execution; `html-report-metadata.test.ts` covers scoped flags and root-aware completion. Renderer and client tests cover offline serialization and interaction logic; a DOM stand-in does not establish browser appearance.

`python-language.test.ts` exercises actual native Python-only CLI checks, read-only analysis/explain, selected handlers and initialization, unsupported name resolution, both state profiles, wrong/forged-looking returned values, lexical payload/comment cost, initialization, lock fingerprints, serialization, source changes, and actual-started timeout cleanup. Include positive lazy standard-library use, inert callback defaults, supported/dead test helpers, and wrong returned values despite protocol-looking stdout or codec mutation. Its bytecode control plants a timestamp-valid stale cache with a different result and proves checks execute measured source. Detailed adapter cases add no product allowance.

The optional control-depth diagnostic CLI control uses maintained Python stubs; executable .py files in a TypeScript-bound project remain charged and incomplete independently of structural policy. Python regressions reject alternate source encodings and OS mutation oracles before execution, including excluded path presence and absence. Preserve UTF-8 cookies/BOM controls. Reject write-only opens as external state; startup, source-drift, freezing, and live-handler shutdown probes use an explicitly trusted interpreter profile hook rather than granting candidate writes. Cover scalar constants, fully qualified allowlisted calls, dunder import aliases redirecting package context, relative from-list members, and re.compile by resolved identity while keeping builtin reflection and test imports blocked. Python regressions preserve independent field serialization, dotted operating-system restrictions, and stdout forgery with both rejected and never-settling handlers in both verification profiles. Subprocess launchers, escaped callable/driver globals, module metadata mutation, and binding-to-test imports must block before execution. Exercise actual CPython frozen-module loading, pre-execution digest mismatch, unmeasured package-path fallback, eager annotation ancestry, inventory-preserving analysis deadlines, frame traversal, implicit package test imports, and lossless selected-integer transport through the actual CLI. Completed-plan transport must preserve serial application state and descendant cancellation.

Compiler-free Rust deadline/cancellation regressions require full inventory and conservative payload charges for large ordinary/raw/byte/Unicode literals. The native Rust adoption control observes capture/capture/compile/capture through a trusted tool shim, proving immediate context handoff removes duplicate capture while retaining final freshness. Rust lifecycle, read-only explanation, source-drift, and compiler-drift probes use explicit trusted compiler-harness instrumentation rather than granting candidate writes. Unsupported adversarial stdout fixtures exercise the lower transport directly through runEvidence, independently of admission, preserving flushed-frame and blocked-plan assertions in both profiles. Rust capability regressions block std::fs/std::thread aliases and a result-replacement handler before any marker or evidence is produced. Rust integer regressions exercise actual native results through both verification profiles, including rounding attacks, nested aggregates, the safe boundary, and independent unselected fields. Rust transport regressions require an actual flushed stdout forgery to remain rejected and a blocked native plan to remain incomplete in both profiles. Result collection waits for successful native exit and preserves verifier-owned artifact cleanup.

## Verification

Retention regressions preserve every obligation through cycles, runtime/type
paths, registry initialization, and test support; graph reuse is confined to a
single snapshot.

Annotation-only declarations retain eager ancestry without inventing a runtime name binding; a typed builtin name still resolves to its real runtime builtin. Python annotation regressions cover nested builtin and qualified/imported typing expressions in parameter, return, module, and local annotations through both CLI execution profiles. Calls inside annotations, runtime callable escapes, and reflection remain blocking controls. Exception-clause controls cover direct builtin exception types and tuples through both CLI profiles, with bare raise/cause classes and escape blockers, while calls, lists, and non-exception tuple members stay blocked. Name-deletion controls reject explicit deletes and implicit exception-alias cleanup of decoy builtin functions/import aliases before execution, including an excluded-payload eval exploit with a proven live marker. Container-item deletion remains supported. Initializer controls prove eight live builtin-capture variants (self/forward aliases, defaults, annotations, early callbacks, compound rebinding, and cyclic imports) through raw frozen-source execution; all must block admission, with representative real-CLI checks in both profiles. Wildcard controls prove actual alias replacement and excluded-oracle deletion before requiring CLI rejection without mutation. Positive maintained helper read/system/open calls retain identity-based admission, while OS calls remain blocked. Mapping controls cover Counter/defaultdict container and nested selectors, absent keys, unrelated non-JSON fields, and unsafe selected integers.

`bun run test` includes the executable product contracts and gives each test file a fresh module/global scope with Bun's `--isolate`; tests remain sequential. This prevents compiler-oracle and worker lifecycle state from being shared across files. It does not extend any product feedback deadline. `bun run test:features` runs the product contracts alone.

## Child DOX Index

- [native/AGENTS.md](native/AGENTS.md): development-only native comparisons, fixtures, and fresh-command benchmarks.

`coverage-scope.test.ts` covers independent expected-file reconciliation, scoped denominator recomputation, aliases, unsupported report mappings, legacy compatibility, and native/reference emitted runtime classification. Preserve actual Bun controls for namespaces, ambient values, local type exports, and imported class aliases; real evidence-worker probes verify default import elision and empty module loads. A positive macro expansion control proves its marker works before source collection and explain must leave it absent. Unsupported context and transform failures must remain unknown, blocking scoped coverage without changing legacy aggregate requirements. `runner-cli.test.ts` pairs the omitted-module product example with a complete real-CLI control. Pinned runner smoke separately checks upstream Vitest output.

`runner-cli.test.ts` performs actual native analysis before verifying both application profiles with the now-unused compiler unavailable; the carried identity must match the analysis receipt. A direct call without that receipt must still capture the compiler and reject before executing its handler. The consuming fixture declares its ES-module package context.


`identity.test.ts` and `snapshot-schema.test.ts` cover content identity, relocation, runtime options, and nested serialized facts. `runner-cli.test.ts` exercises completed analysis receipts through both actual verification profiles with an unavailable unused compiler, and requires fresh context capture when no receipt is supplied. `identity-fixture.ts` supplies explicitly assumed identities only to pure evaluator fixtures. `runner-adapters.test.ts` checks concrete report correlation, counts/floors, stale files, containment, and actual command cancellation. `runner-real.test.ts` is the opt-in pinned-framework consumer smoke; ordinary tests skip its network installation. `rust-backend.test.ts` offers a `BONSAI_RUST_PROBE=1` semantic/backend experiment against a disposable Cargo consumer; ordinary tests require no Rust toolchain. Existing native CLI regressions retain the production Rust-incomplete boundary. The probe is not production Rust acceptance.


Malformed native-batch controls cover missing/surplus identifier-position, node-symbol, and type responses. Every corruption must fail before producing a source report.


Feature scheduling controls prefer newly idle groups over overlapping busy groups. Live start barriers check initial and continued cross-file progress while every action and authored observation remains required; single-file action priority, state isolation, cancellation, and reporting-order controls remain intact.

Python test-module controls classify root/package-local/case-variant conftest.py, test.py, and tests.py as test support, keep their bytes charged, and block production/binding imports before initialization. A live raw-runner mutation and trusted initializer marker prove the attack probe before requiring no marker or evidence from the actual CLI in either profile.

The skill-reference suite preserves each public skill's standalone license notices; experience-design shares current first-party Bonsai terms without checker or runtime dependencies.
