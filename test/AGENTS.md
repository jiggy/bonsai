# Purpose

Verify acceptance rules and observable CLI behavior.

## Ownership

This subtree owns gate and subprocess CLI tests. `self-host.test.ts` owns the
checkout and archive acceptance regressions described below. `reference.ts` and
`compiler.ts` own the unpublished TypeScript oracle and bounded compiler-session
regressions. Build the reference inventory from oracle facts before comparing
the full native decision and recorded measurement.

`cli.ts` launches the fixed CLI entry and supplies environment defaults.
`runCli` returns raw results and uses an explicit `env` as supplied.
`project.ts` owns disposable directories. `createFixture` writes only the
supplied files. `createProject` also writes a config and exposes `config` and
`save` for edits. `terminal.ts` supplies PTY probing, quoting, and ANSI state.
Keep specialized async, copied-checker, and PTY lifecycle handling local.

`report-browser.test.ts` uses isolated, pinned Playwright with `BONSAI_BROWSER_QA=1`.
Generate the report through the CLI and check that handlers run once. Open just
the HTML bytes in Chromium with HTTP(S) blocked. Check the three embedded fonts
and mobile keyboard selection and focus in the specification inspector. Archive
screenshots separately and inspect them before making visual claims.

`html-report-timeout.test.ts` dispatches the registered command deadline during actual report delivery, checking first-failure exit status, matching structured diagnostics, and preservation of the prior artifact. Keep its uninstrumented verdict controls, independent named-filesystem-import preload control, and positive dispatch marker; a failed setup or a timeout before evaluation does not establish the delivery regression.

Use the HTML CLI, metadata, model, renderer, and client tests for delivery,
input protection, flag completion, fact projection, escaping, and interaction.
`html-report-facts.ts` owns synthetic reports. `html-report-project.ts` owns
disposable projects, scenarios, and expected exit codes.

`native/` owns development-only comparison and benchmark tools. Keep their real production dependencies traceable; test classification does not grant ancestry to unrelated production. `native-session-owner.ts` is the maintained child entry for owner-death tests, taking the consuming root, JSON file list, and descriptor destination as arguments. Optional `--ready <path>` arguments signal completed warmup and enable graceful SIGTERM cleanup for reuse probes; ordinary owner-death callers retain their existing behavior. Its real collector/session imports stay visible to the source graph rather than embedded in generated script strings.

## Local Contracts

Retained cost regressions exercise the real CLI with the same inventory under
raw accounting, weighted admission, and checkpoint replay. Preserve exact
report bytes, Git and policy provenance, strict and budget-only replay, legacy
imports, and the original verdict. Distinguish custom governing Markdown from
executable and required verification inputs. Verify stale copies separately. The
offline HTML must embed the same file charges and inventory as the JSON.
Check the nested settings in human and plain output as well as JSON.
Exercise automatic instruction scope, passive font pricing, and fresh
classification requirements with the real CLI under weighted-v3.

`one-pages.test.ts` checks an unimported native TSX route with the real CLI and
explicit measured roots. Keep controls for missing or unmeasured compiler and
Bun settings, a contradictory manifest, a test-only production import, and
typed JSX that does and does not depend on a maintained augmentation.
Rendered page outcomes require independent browser verification.

Use the real CLI for outputs, streams, exits, and candidate behavior. Use real
PTYs for semantic foreground and dim states, wrapped continuations, and
independent stream redirection. Clean up isolated fixtures.

`explanation-human.test.ts` checks static paths, output limits, and amber warnings across wrapped intent findings. Verbose explanations preserve recorded evidence through graduation, while ordinary explanations remain concise. Enforcing explanations retain authored paths, selected observations, and the read-only exit status even when the reviewed plan rejects the scope. `html-report-client.test.ts` checks effective intent, authority and lifecycle findings, and escaping in saved settings.

`intent.test.ts` owns the trial-to-pruning checkout and Product review,
objective lookup, withdrawal, and scope-plan regressions. Preserve complete
machine evidence under human limits, prior output compatibility, wrapped amber
findings, live direct dependents and shared flags, recorded migration, and
continuing obligations. Replay preserves compiled values, repeated occurrences,
order under both profiles, and full cost under one ceiling. Lifecycle tests
cover authored states, UTC boundaries, dependencies, and supported bets awaiting
a decision. `contract-numbers.test.ts` preserves exact authored and observed
values across approval and execution.

## Work Guidance

Queued-application drift regression in `evidence-parallel.test.ts` changes a maintained input in one scenario and requires the next fresh loader to reject before importing or calling its handler, independently of final snapshot integrity.

`evidence-authenticity.test.ts` covers handler attempts to rewrite genuine evidence using process IPC, raw descriptor frames, prototype setters, heap-key recovery, event-dispatch hooks, port-start replacement during binding import, and forged public parent-port messages, through both verification profiles and the real CLI. Its direct action-plan probe verifies genuine selected values without compiler or broker setup and requires deadline rejection when a raw-descriptor attacker never settles. Result authentication belongs to the subprocess main heap, after the candidate thread stops; no verifier descriptor may remain in candidate reach. Preserve public evidence schemas, failure previews, every observation, state profiles, cancellation, and descendant cleanup.

`github-action.test.ts` exercises the real action entry point against independent Git consumers. Preserve strict base policy and inventory, over-budget growth and pruning, failed or incomplete verification, serial invocation, missing history, actual metrics, and rejection of missing, malformed, or contradictory reports. A malformed UTF-8 policy blob must surface the pinned-base diagnostic without budget outputs. Preserve the enduring and temporary amounts in the enforce-mode summary under one global ceiling. Hosted composite smoke checks live in `.github/workflows/action.yml`. Setup failures do not establish the intended gate behavior.
`trusted-review.test.ts` checks the reference resolver with a local API stand-in and compares fresh full reports from disposable consumers. Exercise moved subjects, crossed and stale report bindings, and separate integration eligibility and gate rejection. Keep independent signing and live deployment qualification outside the suite.

`skill-references.ts` generates the installable skill from fixed canonical maps
and inventory enumeration. Check exact regenerated bytes and output inventory
without extra notices or checksum manifests. The technical tests cover portable
links, examples, drift repair, exact CI patch export, and independent branch
merges. Reference generation belongs in the read-only job.

Preserve regression coverage for budget, ancestry, evidence identity, worker deadlines, base policy, and interrupted runs. `verification-policy.test.ts` checks schema and malformed serialized evidence rejection; `fingerprint.test.ts` checks excluded root lockfile presence, content, and removal as evidence inputs.

`retention-state.test.ts` preserves distinct runtime/production traversal states, ordered individual observation membership, supporting-helper cycles, registry initialization, and fresh results after graph edits. Retention refactors may reduce repeated work without changing these facts or adding product allowance.

`identity.test.ts` and `snapshot-schema.test.ts` cover content identity, relocation,
runtime options, and nested facts. Use an independently computed digest spanning
small and streamed files. `identity-fixture.ts` supplies assumed identities only
to pure evaluator fixtures. In an ES-module consumer `runner-cli.test.ts`
carries the completed native analysis receipt through both actual profiles
with the unused compiler unavailable. A direct call without that receipt must
capture fresh context and reject before loading the handler.

`runner-adapters.test.ts` checks report correlation, counts and floors, staleness,
containment, and command cancellation. `runner-real.test.ts` is the opt-in
pinned-framework smoke. Ordinary tests skip network installation.

`rust-backend.test.ts` is the `BONSAI_RUST_PROBE=1` Cargo semantic experiment.
Native CLI controls preserve the TypeScript checker's incomplete Rust and
mixed-scope boundary. `standalone-rust.test.ts` owns separate real-CLI experimental
bindings under the same opt-in, with a positive TypeScript-load guard for
compiler-free check and explain, exact literal costs, no candidate tool execution,
measured timeouts, final identity deadlines, reaping, and disposable analyzer
drift probes. Ordinary technical tests skip cases needing the Rust toolchain.
Full self-host verification requires the installed pinned Rust components.
Keep the consuming test contract as technical data without product allowance.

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

Use the [BDD workflow](../docs/bdd.md#put-each-assertion-at-the-right-level) to
choose between executable product promises and technical regressions. Keep
technical coverage here even when it uses the real CLI, and record destinations
when moving assertions out of features.

`accounting-contracts.test.ts`, `source-contracts.test.ts`, `check-contracts.test.ts`, `project-contracts.test.ts`, `ux-contracts.test.ts`, and `evidence-contracts.test.ts` preserve technical assertions migrated out of product features. These are ordinary integration/schema regressions, not another product-contract manifest. `accounting-fixture.ts` arranges invalid contract files without assertions or test-runner side effects; acceptance bindings must not import it.

`ux-contracts.test.ts` preserves exact wrapping, timing headings, and quoted retry execution separately from the product examples. `explanations-cli.test.ts` preserves raw check completeness and verifies order-independent requirement observations without hiding wrong values or duplicates; a real-check control proves the application-load marker works. `evidence-contracts.test.ts` checks interruption observations with non-prefix active IDs and later starts. Compaction regressions preserve exact token charges and passing evidence before and after pruning.

Follow the [focused and full BDD verification loop](../docs/bdd.md#implement-and-verify-the-agreed-rule).
The optional Rust sensitivity check proves that a rejected handler fails the
retrospective Rust-team example and that restoration passes. Keep the four
original product-rule sensitivity checks separate from the grouped grammar
guard's technical control/fault/restoration proof.

Isolated verification regressions use actual evidence processes and CLI contracts.
Verify shared serial state, per-scenario isolation, sequential steps, bounded
overlap of synchronous handlers, CPU and scenario worker bounds, and every
observation after assertion failures. Held handlers prove priority by action
count with authored ties, newly idle groups ahead of busy groups, single-file
progress, and stable report order. Use live start barriers for initial and
continued progress between files. Verify shared deadlines, peer and descendant
cancellation, invalid shards, and suppression of queued work after infrastructure
failure. Publish complete PID readiness records by atomic rename and require
positive PIDs before probing them. Profile mismatch stays incomplete, execution
settings remain invocation-only, and independent lane brokers cannot close
inherited owners or each other.

Contract compilation regressions preserve every outline row and exact observation IDs/source lines when features are duplicated or split. Use the production Gherkin path; generated AST IDs stay local to each feature file.

Source-analysis and CLI regressions must exercise the production Rust collector or actual CLI; pure-module tests call the corresponding production functions directly. Use the independent TypeScript oracle as an additional comparison, never as the only execution path for a source behavior. Reference-only compiler/session tests may verify the oracle itself. Source conformance includes repeated literal imports, dot and quoted selections, ordinary strings/property references, and unused-export ancestry.

Explanation regressions cover actual reference paths, cycles, registry boundaries,
test subject discovery, and inherited support without granting ancestry to
unrelated tests. Pair pure graph tests with real CLI JSON and read-only checks;
structural explanation facts never claim test execution. Deep single-target explanations retain state-aware predecessor links and reconstruct only requested paths.
Check route-name foreground and dim state after narrow wrapping, plus independently
bounded human details and complete machine facts.

`package-install.test.ts` checks prebuilt selection without the network.
`bun run test:package` exercises the actual npm payload (pack with npm or use
`BONSAI_PACKAGE_TARBALL`). Verify archived lockfile and licensing bytes. Install
that archive in a fresh Bun cache and disposable consumer with production
dependencies, scripts disabled, and default binary discovery. Exercise help
and version without a server and `bunx` through missing config, init without
a README, unfinished starters, a connected native check, repeat-init preservation,
and actionable dependency and unsupported-target repairs. Prove host-selected
installation before using `--libc=*` for both Linux variants. Bun filters
optional packages by libc. Check compiler digests against binary bytes.
CLI and package parity tests validate observation timestamps separately.
Registry access belongs to explicit package, supporting-runner, and Jig smokes.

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

Both native root regressions use the actual CLI, full committed inventory, and
saved feedback policy. Require exact observation IDs, fingerprints, loader
receipts, CLI/evidence/native-worker entry edges, and ancestry for every retained
component. Match the effective budget unit and reconcile the decision and exit
with the actual measured overage. Log feedback even for incomplete runs.
Only the deferred size violation is acceptable during stabilization.
`BONSAI_SELF_CHECK_REPORT` is a test-only CI setting that saves checkout JSON
before assertions. The archive fixture links installed dependencies outside
authored inventory. Keep unsupported Rust measured and incomplete in separate
consuming fixtures after removing the obsolete prototype.

Native runtime guards trap JS compiler factories while permitting lexical parsing/scanning. Require all diagnostic categories. Known native default-library directive gaps must produce a specific incomplete result for owned and imported declarations, never a missing-diagnostic pass. Preserve full fact parity for supported valid syntax; malformed lexical ASTs may be provisional only with blocking diagnostics and no evidence.

`tsrs-collector.test.ts` compares selective native span indexing with a full walk over the maintained lexical trees, including Unicode, zero-width boundaries, and unknown or inconsistent-range fallbacks. These traversal tests complement real native/reference parity; a lexical facade does not qualify native execution.

Lazy project startup regressions compare configuration values, object prototypes, validation, and exact syntax diagnostics with the reference parser. A runtime module-load guard must reject TypeScript in standard-config native CLI parents while allowing and observing its semantic-worker load. Prove the guard with a direct compiler-module load and JSONC fallback controls; metadata-only configuration inspection remains compiler-free for standard JSON.

Native session regressions prove lexical-worker reuse without sharing action results or application modules. Compare warm source facts against fresh reference analyses through edits to owned source, external declarations, import targets, and maintained roots. Exercise actual repeated stateful actions, separate owner scopes, caller-relative binary overrides, and changed runtime options; context changes must retain the fresh-worker behavior.

Use asynchronous child invocations while a test owns the broker, so its event loop can serve requests. Protocol regressions cover busy-worker fallback through the real CLI, per-request diagnostic bounds, malformed identities and facts, worker death before acknowledgment, cancellation, and owner death after warm startup. The active-compiler owner-death regression deliberately withholds stdin EOF and still requires compiler reaping and scope cleanup within the existing bound. A delayed native proxy must prove successful requests wait for process exit and cancellation still reaps it after the SDK clears its process field. Keep application call counts and process identities observable without changing compiler module contents.
The lifecycle suite shares broker environment restoration and the atomic
compiler PID probe. The hard owner-death case owns its broker in a separate
process.

`identity-cli.test.ts` mutates only a disposable installed-checker copy after actual native analysis to prove identity changes block before handler execution. `native-session-content.test.ts` checks frozen cached-code keys and real fresh-worker fallback after copied checker/SDK changes, with unchanged candidate files. `native-session-ux.test.ts` proves that ordinary, verbose, and machine checks reuse one matching lexical process while retaining fresh source analysis. These probes never modify the installed dependency tree. Report-path overlap tests preserve authored input bytes before any command can run.

`python-language.test.ts` owns real Python CLI analysis, evidence, and transport
in both profiles. Keep supported/dead helper, initialization, encoding, import,
resolved identity, numeric fidelity, and unsupported-behavior coverage. Verify
source-only execution against a live stale-bytecode control and require identity
drift to block before handler execution. Preserve provisional inventory on
timeouts, isolated and serial state, descendant cleanup, and failure despite
protocol-looking output. Use trusted interpreter hooks for process and source
probes. Share driver setup, keep raw controls distinct from CLI verdicts, and
dispose projects at test or loop scope. Executable Python in a TypeScript-bound
project stays charged and incomplete regardless of structural policy.

Keep Rust compiler-free inventory and payload charges on deadline and
cancellation. Verify context handoff and final freshness through the trusted
compiler shim. Use that harness for lifecycle, read-only explanation, and drift
probes without granting candidate writes. Exercise unsupported transport cases
through `runEvidence`, requiring actual flushed output and a blocked completion
in both profiles. Preserve capability rejection before execution, exact selected
integers, successful native exit before collection, and verifier artifact cleanup.
Use the shared `ready` project and minimal compiler-free or stalled inventories.

## Verification

Retention regressions preserve every obligation through cycles, runtime/type
paths, registry initialization, and test support; graph reuse is confined to a
single snapshot.

Preserve the Python boundary controls for eager annotation ancestry without
runtime bindings, exception clauses and alias cleanup, safe container deletion,
initializer capture, wildcard import replacement, and mapping selectors. Keep
the raw execution controls that prove the fault is live and representative
real-CLI rejection checks in both profiles. Resolve permitted helper calls by
identity. Keep reflection, runtime callable escapes, and external writes blocked.

`bun run test` includes the executable product contracts and gives each test file a fresh module/global scope with Bun's `--isolate`; tests remain sequential. This prevents compiler-oracle and worker lifecycle state from being shared across files. It does not extend any product feedback deadline. `bun run test:features` runs the product contracts alone.

`coverage-scope.test.ts` covers independent expected-file reconciliation, scoped denominator recomputation, aliases, unsupported report mappings, legacy compatibility, and native/reference emitted runtime classification. Preserve actual Bun controls for namespaces, ambient values, local type exports, and imported class aliases; real evidence-worker probes verify default import elision and empty module loads. A positive macro expansion control proves its marker works before source collection and explain must leave it absent. Unsupported context and transform failures must remain unknown, blocking scoped coverage without changing legacy aggregate requirements. `runner-cli.test.ts` pairs the omitted-module product example with a complete real-CLI control. Pinned runner smoke separately checks upstream Vitest output.

Malformed native-batch controls cover missing/surplus identifier-position, node-symbol, and type responses. Every corruption must fail before producing a source report.

Python test-module controls classify root/package-local/case-variant conftest.py, test.py, and tests.py as test support, keep their bytes charged, and block production/binding imports before initialization. A live raw-runner mutation and trusted initializer marker prove the attack probe before requiring no marker or evidence from the actual CLI in either profile.

Keep each public skill's license notices intact. The experience-design bundle
has its own MIT notice and no checker or runtime dependencies.

## Child DOX Index

- [native/AGENTS.md](native/AGENTS.md): development-only native comparisons, fixtures, and fresh-command benchmarks.
