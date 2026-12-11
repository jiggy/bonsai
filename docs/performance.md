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
call and fresh compiler program.

## Historical performance findings

The archived profiles preserve the exact workloads, environments, commands,
observations, and sample ranges. Use them to understand why the current
checker avoids repeated startup. Use fresh complete checks for current
performance claims. [Profiles at alpha.3](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md)

| Change | Result on the measured workload | Evidence |
| --- | --- | --- |
| Prune unused semantic requests | Median graph transfer fell from 1,529 to 1,261 ms. Complete-root medians moved from 7,158 to 6,955 ms with overlapping ranges. A separate frozen-root comparison matched the TypeScript oracle's source facts. | [Semantic requests](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#prune-unused-semantic-requests) |
| Remove duplicate Messages startup | Equivalent Gherkin IDs and observation results. Root verification fell from 6,056 to 5,296 ms. The smaller checkout showed a lower compilation median and inconclusive wall-time variation. | [Contract compiler startup](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#reduce-repeated-contract-compiler-startup) |
| Isolate scenarios in concurrent workers | The 124-observation workload went from 9,467 ms sequential wall time to 5,424 ms with four workers, with the same required results. The fixed-worker measurements precede automatic sizing. | [Concurrent scenarios](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#execute-independent-scenarios-concurrently) |
| Select tsrs and compare the complete gate | On the disposable 95-observation root, median wall time went from 23,093 to 13,215 ms with matching completed evidence and a temporary 60-second comparison deadline. Under the saved 15-second deadline, the older engine stopped incomplete and the native check completed. | [Compiler research](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#rust-typescript-checker-research) · [SDK feasibility](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#isolated-tsrs-feasibility-spike) · [Complete checks](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#native-complete-check-measurements) |
| Defer native frontend loading | The native parent skipped TypeScript for standard JSON configurations. On the full 95-observation workload, median wall time went from 15,020 to 10,120 ms under the temporary comparison deadline. | [Frontend startup](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#remove-repeated-native-frontend-startup) |
| Reuse invocation-scoped lexical workers | On the 95-observation workload, median complete-root wall time went from 9,107 to 5,408 ms. The committed root also completed a separate one-CPU run within its saved 15-second deadline. | [Lexical startup](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#reuse-lexical-startup-during-verification) |

Separate compiler-only profiles and the retired TypeScript engine's document
registry are useful for historical comparisons. Their source results carry no
execution evidence. [Compiler profile](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#historical-compiler-profile) · [Earlier optimizations](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/performance.md#earlier-internal-optimizations)
