# Performance

The pinned tsrs compiler supplies TypeScript semantics. The Bun frontend
uses the shared token metric, graph rules, and verification path. The
independent TypeScript oracle runs only in development. [Native checker](native-prototype.md)

## Measure a complete check

```sh
bun run ./src/cli.ts check --root examples/checkout --verbose
bun run ./src/cli.ts check --root examples/checkout --verbose --json
bun run native:bench --runs 5 --root examples/checkout --output work/checkout-benchmark.json
```

Compare equivalent inventories, policies, contracts, and timing endpoints.
Record compiler versions and hold them constant unless comparing compilers.
Record decisions and completed observations alongside time. A completed-gate
speedup requires full diagnostics, completed verification, and matching
outcomes. Acceptance also requires ancestry and budget compliance.

JSON preserves command and candidate phase timings, including partial phases.
Source timings distinguish measurement, program construction, diagnostics,
and graph work (lexical AST mapping and semantic transfer). Worker overhead
records startup, transport, and cleanup separately. Policy feedback, command
elapsed time, and external wall time have different endpoints. Nested timings
overlap their parent, and phase medians need not sum to the wall-time median.
[Timing boundaries](design.md#timing-boundaries)

Protocol 3 records each fresh native sample, fact consistency, and
verification completion under the saved policy. The default and its
`--engine rust` compatibility spelling select the same engine. Historical
comparisons include the retired TypeScript engine and temporary 60-second
comparison fixtures. Fresh-process comparisons retain OS filesystem caches.
Timings apply to the measured workloads and hardware, including the one-CPU
stress runs. [Benchmark commands and protocol](native-prototype.md#measure-fresh-checks)

## Current profiling priorities

The first two root checks evaluated 332 observations each and the third
evaluated 334. All completed under the same saved policy and rejected on
retained size.

| Revision | Raw tokens | Ceiling | Feedback | Actual report |
| --- | ---: | ---: | ---: | --- |
| `021427f` | 696,864 | 24,307 | 17.25 s | [Root artifact](https://github.com/jiggy/bonsai/actions/runs/48545964987/artifacts/16405438713) |
| `ff86ed9` | 705,168 | 24,307 | 17.82 s | [Root artifact](https://github.com/jiggy/bonsai/actions/runs/48564608023/artifacts/16414517666) |
| `354de5b` | 709,347 | 24,371 | 17.77 s | [Root artifact](https://github.com/jiggy/bonsai/actions/runs/48730633941/artifacts/16493758500) |

The first two checkpoints were reclassified for weighted replay using recorded
source roles and archived bytes, without running historical handlers. Each
archived inventory fingerprint and fresh lexical file count matched its
original report. The third retains classification captured by the check.
All preserve the observed verdict. [Saved checkpoints](retained-history.json)

Copied router license and pricing records account for 7,714 of the 8,304
tokens added between the first two checkpoints. For later comparisons, draft
weighted replay, and root transition review, see [retained history](retained-history.md).

After test-harness compaction, the saved root profile completed all 117
observations under its 15-second policy. Of 6.39 seconds of feedback, 4.47
seconds went to verification and 1.81 seconds to source analysis. Source
analysis included 1.28 seconds of graph transfer, 340 ms of worker overhead,
62 ms of native program setup, and 99 ms of diagnostics.

Target measured startup or transport costs while preserving every handler
call and fresh compiler program. The next two profiles isolate symbol requests
and contract compiler startup.

## Prune unused semantic requests

On 2026-10-27, an external preload traced SDK requests and nested CLI reports
without changing handlers or the reporting format. At baseline, 28 nested
CLIs accounted for 4.64 seconds (about 92%) of 5.06 seconds in verification.
Two lexical workers (initial and shared) served 20 fresh native programs.
Across the 19 nested programs, snapshots took 826 ms and symbol-query windows
totaled 166 ms. The root symbol-query window took 639 ms of its 1,483 ms graph
phase. Concurrent request waits overlap.

The adapter queries identifiers (including property names), literal
dynamic-import module names, component declaration names, and conservative
binding-loader target and callee expressions. Ordinary strings and whole
property expressions need no lookup for normal graph references. Grouping by
module identity deduplicates asynchronous export lookups within each analysis.
Results are fresh for every analysis.

Root symbol locations fell from 40,240 to 30,966 including the added regression
fixture, and identical nested fixtures fell from 513 to 357. Diagnostics,
metadata requests, worker counts, and all 116 root observations were preserved.
The trace adds overhead. Its after-run slowed unrelated contract compilation
and file transfer, making those elapsed samples unsuitable for timing conclusions.

Uninstrumented median durations came from alternating fresh processes on
Linux x64 with Bun 1.4.3 and an Intel Xeon Platinum 8573C, comparing baseline
`906f6bf` with the updated implementation.

| Workload or phase | Samples per revision | Before | After |
| --- | ---: | ---: | ---: |
| Complete checkout check | 5 | 554 ms | 548 ms |
| Complete root check | 3 | 7,158 ms | 6,955 ms |
| Root source analysis | 3 | 2,098 ms | 1,830 ms |
| Root graph transfer, within source analysis | 3 | 1,529 ms | 1,261 ms |
| Root verification | 3 | 4,922 ms | 4,909 ms |

Checkout source facts, decisions, ancestry, contracts, and evidence matched.
Each root measured its own complete 94-file inventory, including its changed
implementation and tests. Contracts and executed observations matched. All runs
completed under the saved 15-second policy and both roots rejected on retained
size and ancestry.

A separate frozen-root comparison matched source facts, derived ancestry, and
policy results across the baseline Rust collector, optimized Rust collector,
and TypeScript oracle (94 files, 530 components, 1,245 relationships). This
source conformance probe ran no handlers and produced no runtime evidence.

Median graph time fell about 18% and median complete-root time about 3%.
Root wall-time ranges overlapped (7.07–14.13 seconds before, 6.63–7.25 seconds
after), and checkout variation exceeded its median shift. Verification remained
the larger phase, with fresh native programs and required CLI executions intact.

## Reduce repeated contract compiler startup

The verification profile attributed 538 ms to contract compilation across
18 nested checks. Each CLI loaded Gherkin's Messages 31 and Bonsai's Messages 32,
which Bonsai used only for `IdGenerator.incrementing()`.

Gherkin's public AstBuilder and pickle compiler now share an equivalent local
callback reset per feature file. This leaves only Gherkin's transitive Messages
version. Parsing, matching, outline expansion, and compilation are unchanged,
including outputs, IDs, locations, example rows, and unsupported-input diagnostics.

On 2026-10-27, alternating fresh Bun 1.4.3 processes on Linux x64 and an Intel
Xeon Platinum 8573C compared baseline `cbd4ecf` with this change. Each revision
used its own dependency installation to preserve the baseline. Median times
follow.

| Workload or phase | Samples per revision | Before | After |
| --- | ---: | ---: | ---: |
| Complete root check | 3 | 8,850 ms | 8,085 ms |
| Root verification | 3 | 6,056 ms | 5,296 ms |
| Root source analysis | 3 | 2,296 ms | 2,069 ms |
| Complete checkout check | 5 | 752 ms | 820 ms |
| Checkout contract compilation | 5 | 56 ms | 39 ms |

Root verification improved about 13% and total time about 9%. Each revision
measured its full 94-file inventory. Contracts and all 116 observation results
matched, and both roots completed under the saved 15-second policy and rejected
on retained size and ancestry. At these revisions, nested commands and handler
calls still ran sequentially with fresh application modules and native programs.
Compiler, application, and verification results were uncached.

Checkout source facts, ancestry, contracts, decisions, and evidence matched.
The checkout median rose despite lower compilation time. Its ranges overlapped
widely (579–1,251 ms before, 574–1,493 ms after), leaving a checkout regression
unproven. Root ranges were 8.40–9.98 seconds before and 7.20–8.25 seconds after.
Dependency-load microbenchmarks also varied with CPU scheduling.

A Rust-server reuse probe compared 31 edits to source, declarations, imports,
package resolution, ambient types, and roots. Independent snapshots with full
filesystem-cache invalidation matched fresh-process facts. Program creation
still dominated and startup savings were noisy, around 10 ms per analysis.
Production kept fresh compiler processes.

## Execute independent scenarios concurrently

The current default uses concurrent isolated scenarios, with one worker for
empty-contract validation. `--serial` selects ordered scenarios sharing modules
in a fresh process. Execution mode is an invocation choice. [Worker sizing, order, and state](usage.md#concurrent-and-serial-verification)

Each isolated lane has its own broker, so lanes reuse lexical initialization
without competing for that worker. The scheduler validates each shard's exact
check IDs, complete report, fingerprint, and binding receipt before emitting
profile-bound evidence.
One deadline covers queueing, startup, execution, and broker cleanup.
Infrastructure errors stop queued scenarios and cancel peers. Ordinary Unix
descendants receive bounded graceful shutdown followed by forced
process-group cleanup.
[Native worker lifecycle](design.md#native-semantic-backend)

The 2026-10-27 comparison used the since-removed verification configuration,
before automatic concurrency and `--serial`. Fresh Bun 1.4.3 processes used
one updated Linux x64 working tree on an Intel Xeon Platinum 8573C with five
CPUs in its affinity mask. The first sequence alternated sequential and
two-worker checks. Later four-worker samples included a two-worker control.
Each sample used the same 98 maintained files, 28 scenarios, 124 observations,
and saved 15-second policy. The table shows medians.

| Execution profile | Samples | Verification | Complete command wall time |
| --- | ---: | ---: | ---: |
| Then-default sequential profile | 3 | 6,064 ms | 9,467 ms |
| Isolated, two workers | 4 | 4,472 ms | 7,195 ms |
| Isolated, four workers | 3 | 3,051 ms | 5,424 ms |

All observations passed. Source facts, contracts, ancestry, check results,
and policy decisions matched while profile metadata and configuration
fingerprints intentionally differed. All runs rejected the same size and
ancestry violations. The equivalent outcomes apply to this audited independent
suite. The revision added eight observations, making the earlier
116-observation benchmark a different workload.

Four workers reduced median verification about 50% and wall time 43%.
Sequential wall times ranged from 8.02–11.39 seconds and four-worker times
from 5.30–7.99 seconds. One isolated worker took 9.38 seconds in verification,
illustrating the cost of fresh per-scenario processes.

That revision selected four workers because actions that mutate state owned
separate temporary projects and discovery commands only read metadata. The
benchmark preceded final docs, root opt-in edits, and native installation
recovery. The samples measure fixed worker counts, leaving the automatic
default and optimal sizing untested. Feedback limits, size coefficients,
maintained scope, and observations remained in force.

In a subsequent one-CPU stress run of that root and all descendants, four
workers passed all 124 observations in 11,019 ms of feedback against 15,000 ms.

## Historical compiler profile

An instrumented local source profile before optimization took 6,587 ms for
79 maintained files, 414 components, and 838 relationships. TypeScript took
1,447 ms to construct the program (including 1,225 ms of parsing), 672 ms to
bind, and 3,982 ms to check. Inventory, token counting, and graph traversal
were smaller targets. The instrumented timing identifies bottlenecks in
source analysis. Full-command measurements also include any CLI processes
launched during verification and their required observations.

## Rust TypeScript checker research

On 2026-10-24, research from official project sources identified tsrs as the
strongest Rust port of the TypeScript compiler, checker, and LSP. Cloudflare
and VoidZero announced it on October 20 with plans to consolidate tsc-rs.
The compatibility report documents conformance and gaps against a pinned
TS7 compiler, leaving equivalence with Bonsai's TS5.9 compiler unproven.
[tsrs](https://github.com/oxc-project/tsrs) ·
[Announcement](https://blog.cloudflare.com/typescript-rust-port/) ·
[tsc-rs](https://github.com/pingdotgg/ts-rust) ·
[Compatibility report](https://github.com/oxc-project/tsrs/blob/main/docs/COMPATIBILITY.md)

| Other candidate | Relevant limit |
| --- | --- |
| [tsz](https://github.com/tsz-org/tsz) | Real Rust checker; pre-release and explicitly not a drop-in replacement. |
| [Ezno](https://github.com/kaleidawave/ezno) | Real Rust checker; does not yet support enough features to check existing projects. |
| [STC](https://github.com/dudykr/stc) | Older Rust checker, archived March 12, 2025. |

Oxc parsing and lexical binding lack full type checking. At the time of review,
Oxlint's type-aware engine used Go's TypeScript compiler, SWC handled
transpilation, and Biome inferred a subset for lint rules. Bonsai requires
compiler diagnostics. [Oxlint](https://oxc.rs/docs/guide/usage/linter/type-aware.html) ·
[SWC](https://swc.rs/docs/migrating-from-tsc) ·
[Biome](https://biomejs.dev/blog/vercel-partners-biome-type-inference/)

## Isolated tsrs feasibility spike

The spike used Linux x64 GNU, Bun 1.4.3, Node 24.19.0, and an isolated archive
of Bonsai commit `93e57551740239b3906ec5d57fc40d732c0b7b97`. The npm
`tsrs@0.18.0-ts7.1.0-dev.20260929` tarball and matching Linux binary tarball
were downloaded to that isolated directory and matched their npm SHA-512
integrity metadata. The package targets TypeScript commit
`b85298b6a81f772d080b0455de0ca9d744cd6fd6`. Metadata says TS7.1.0-dev.20260929
and the binary prints TS7.1.0-dev.20260930.4.

Three fresh Bun processes per engine ran sequentially, alternating engines.
The endpoint was compiler CLI completion, including startup, before Bonsai
collection or runtime evidence.

| Workload | TypeScript 5.9.3 median | tsrs median | Result |
| --- | ---: | ---: | --- |
| Strict two-file import/alias fixture | 699.84 ms | 55.35 ms | Identical TS2322 diagnostic text and location. |
| Archived Bonsai with explicit Node typings | 3,105.42 ms | 98.28 ms | Both exit 0 with no diagnostics. |

Bonsai samples were 3,105/2,973/4,060 ms for TS5 and 98/100/95 ms for tsrs.
Both listed 259 files, including the same 47 checkout sources. These
compiler-only samples cover two workloads and leave wider diagnostic parity open.

Both compilers used `types: ["node"]`. With implicit discovery, TS5 found
Node declarations and tsrs reported 415 diagnostics. Explicit types restored
the intended workload. TS5-to-TS7 migration needs to account for that gap.

The published SDK exports `tsrs/unstable/sync` and `tsrs/unstable/async`.
The source docs use `tsrs/sync` and `tsrs/async`, names absent from the pinned
release. The SDK's snapshot API is incompatible with TS5 `createProgram`
objects. [Node API documentation](https://github.com/oxc-project/tsrs/blob/main/docs/NODE_API.md)

Both SDK variants under Node 24 created snapshots and projects, collected
semantic diagnostics, traversed remote ASTs, resolved imported aliases across
files, queried and formatted their types, and resolved declarations. Bun 1.4.3
sync failed at `syncChannel.js:131` with undefined `stdout._handle.fd`. Async
initially reported a closed connection in the managed sandbox. The same probe
passed under Bun 1.4.3 with IPC allowed, covering ASTs, diagnostics, aliases,
types, and declarations. The production worker uses the asynchronous SDK on Bun.

For an independent CLI trial, install the prerelease in an isolated directory:

```sh
mkdir -p work/tsrs-trial
cd work/tsrs-trial
cat > package.json <<'JSON'
{"name":"bonsai-tsrs-trial","private":true,"type":"module"}
JSON
bun add --exact tsrs@0.18.0-ts7.1.0-dev.20260929
bun ./node_modules/tsrs/bin/tsrs --noEmit --pretty false --project /absolute/project/tsconfig.json
```

With the research tool in ignored `work/`, compare the same configuration with
the project's `tsc --noEmit`. Preserve and compare all diagnostics before
timing. Bonsai's runtime tests trap JavaScript compiler factories. The pinned
tsrs ignores directives disabling default libraries, so those directives and
local lexical-parser failures produce incomplete analysis.
[Native analysis and verification](native-prototype.md#analysis-and-verification)

## Earlier internal optimizations

Moving inventory and fingerprinting to a compiler-independent module let fresh
evidence workers skip TypeScript unless the application needed it. Receipts,
fingerprint checks, deadlines, and fresh application module caches still applied.

The retired TypeScript engine used DocumentRegistry to reuse the preceding
request's unchanged parsed documents within one process, capped at 4,096
documents and 64 MiB of text. Base and candidate could share library documents.
Every request reread source and declarations, built a fresh host and program,
resolved imports, and ran all diagnostics. Fresh CLIs began with an empty
registry. The optimization wrote no diagnostics, source facts, or evidence
to disk. It helped repeated analysis and base comparisons, while lighter workers
helped checks that reached verification. Compiler work still dominated fresh
root commands.

On 2026-10-24 on Linux x64 with Bun 1.4.3, the same checkout example alternated
baseline `93e5755` and the optimized tree for five fresh samples each. A second
workload copied the example into Git and compared against unchanged `HEAD`.
All three observations passed per check. Decisions, fingerprints, contracts,
source facts, ancestry, and evidence matched after excluding timings. The
table reports external wall-time medians.

| Complete check | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| `check --root examples/checkout --json` | 1,599 ms | 1,354 ms | 15% |
| Same project with `--base HEAD --json` | 2,202 ms | 1,537 ms | 30% |

Separate five-sample probes of that fixture measured evidence-worker round
trips falling from 242 ms to 27 ms. Repeated source analysis in one process
fell from 867 ms to 88 ms after one unrecorded warmup per implementation.
These probes explain different costs from the native compiler spike.

Fresh compiler controls compare diagnostics, symbols, and source facts through
source edits and repairs, changes to external declarations and package resolution,
module creation and deletion, ambient type packages, and root-set changes.
Worker tests check complete evidence without loading the compiler. CLI tests
cover timings, deadlines, streams, and semantic colors.

## Native complete-check measurements

The native engine compiles TypeScript once through tsrs. The Oxc prototype,
Cargo metadata, and Rust sources were deleted from the measured project.
Unselected Rust source in other projects remains measured and incomplete.
[Native checker scope](native-prototype.md#scope) ·
[Experimental standalone Rust bindings](standalone-rust.md)

The historical harness alternated fresh TypeScript and Rust CLIs on the
same inventory and policy, comparing decisions, source facts, and runtime
evidence. It recorded all observations and completion states, writing
structured mismatches before exiting 1. Nested CLI checks used the selected
engine, so root times include that engine's nested work.

On 2026-10-24, Linux x64, Bun 1.4.3, an Intel Xeon Platinum 8573C, and 5
available logical CPUs produced the external wall-time medians below.
All timed facts and runtime evidence matched.

| Complete check | Samples per engine | TypeScript | Rust/tsrs | Reduction |
| --- | ---: | ---: | ---: | ---: |
| Checkout example, all 3 observations | 5 | 1,501 ms | 774 ms | 48% |
| Full Bonsai inventory, all 95 observations | 3 | 23,093 ms | 13,215 ms | 43% |

Both engines measured all 81 maintained files in the same disposable root
fixture. Its sole policy change set feedback to 60 seconds so both could
finish. The committed root kept its 15-second limit. Each full-root sample
completed all observations and rejected on retained size and ancestry. All
checkout samples passed.

Median root source analysis fell from 2,986 ms to 1,622 ms. Native program
construction and diagnostics took about 169 ms together, and lexical mapping
and graph transfer took 1,120 ms. Required verification fell from 19,403 ms to
11,274 ms. Verification remained the largest cost, followed by graph transfer.

A separate fresh pair used the actual root's saved 15-second policy.
TypeScript was incomplete at 15,325 ms of external wall time. Rust completed
all 95 observations and rejected the policy violations at 13,803 ms. The
harness kept both results, reported the mismatch, exited 1, and set
`completedCheckSpeedup` to `null`.

## Remove repeated native frontend startup

A user profile exhausted the 15-second window. Source analysis took 2.1
seconds and verification was interrupted after 12.9 seconds. Earlier
four-second incomplete profiles had skipped verification.

Of 24 CLI commands launched by 23 scenarios, 17 loaded TypeScript in both the
parent and the semantic worker. Deferring compiler dependencies removed the
parent load for standard JSON configurations. At that revision, scenarios
still ran sequentially and every handler ran. [Configuration fallbacks and worker startup](design.md#native-semantic-backend)

Fresh processes alternated baseline `f7ffa42` and the updated implementation
on the same Linux x64/Bun 1.4.3 environment. The table gives external wall-time
medians.

| Rust check | Samples per revision | Before | After | Reduction |
| --- | ---: | ---: | ---: | ---: |
| Identical checkout project, all 3 observations | 5 | 720 ms | 507 ms | 30% |
| Full Bonsai inventory, all 95 observations | 3 | 15,020 ms | 10,120 ms | 33% |

Checkout decisions, fingerprints, contracts, source facts, ancestry, and
evidence matched excluding timings. Both full root inventories (81 files
before, 82 after including the regression test) had matching contracts and
95 observation results, with changed source facts for changed files. Both
used the 60-second comparison window and unchanged budget. Wall-time ranges
were 13,636–16,282 ms before and 9,961–10,533 ms after.

Median parent setup fell from 255 ms to 43 ms and median root verification
from 13,006 ms to 8,411 ms. Source analysis stayed around 1.6–1.7 seconds.

In a separate one-CPU run of the actual root and all descendants, all
observations completed under the saved 15-second policy. Feedback was
13,079 ms and reported command elapsed was 13,164 ms. The root rejected
on retained size and ancestry.

Regressions compare configuration values, prototypes, and exact syntax errors
with the reference parser. A runtime guard checks TypeScript loads without
relying on a deadline miss. Native CLI parents skip the load for standard
configs, semantic workers load it, and the then-available TypeScript engine
and JSONC fallback serve as controls.

## Reuse lexical startup during verification

On 2026-10-25, the same Linux x64/Bun 1.4.3 environment alternated fresh CLI
processes against `29a2413` to measure invocation-scoped lexical worker reuse.
Every observation executed, and all native compiler processes closed before
source facts were returned.

| Rust check | Samples per revision | Before | After |
| --- | ---: | ---: | ---: |
| Identical checkout project, all 3 observations | 5 | 511 ms | 494 ms |
| Full Bonsai inventory, all 95 observations | 3 | 9,107 ms | 5,408 ms |

The complete-root median improved 41%. Verification fell from 7,408 ms to
3,463 ms, while source analysis rose from 1,529 ms to 1,831 ms. Each revision
measured its full inventory (82 files before, 85 after including implementation
and tests), with matching contracts and 95 observation results. Both used the
60-second comparison window and unchanged budget and rejected on retained
size and ancestry. Ranges were 8,945–9,125 ms before and 5,024–5,414 ms after.

Checkout source facts, decisions, ancestry, contracts, and evidence matched.
The half-second check's median shift was within sample variation. The broker
starts a lexical worker on demand for a matching nested CLI.
[Reuse, fresh analysis, and fallback](design.md#native-semantic-backend)

A separate one-CPU run of the actual root and all descendants passed all 95
observations, with 6,759 ms of feedback against 15,000 ms and 6,819 ms of
reported command elapsed. The committed limits and exclusions stayed in force.

Regressions require one lexical-module load across repeated checks, six actual
stateful calls, and fresh application modules. Fresh reference comparisons
cover source, declarations, import targets, and maintained-root edits. Protocol
tests cover real-verification busy fallback, diagnostic bounds, request identity,
response validation, context changes, cancellation, and warm-owner death. A
delayed shutdown proxy checks that success awaits compiler exit and cancellation
reaps the compiler even after the SDK clears its handle.
