# Native TypeScript checker

`check` and `explain` use the Rust TypeScript compiler
[tsrs](https://github.com/oxc-project/tsrs) through the Bun CLI. Rust is the only
production engine. `--engine rust` remains valid for existing commands;
`--engine typescript` is a usage error. Remove that option to use native analysis.

## Install and run

Install Bonsai, then run it in your configured project:

```sh
bun add --global @jigging/bonsai
bonsai check --verbose
bonsai explain src/orders.ts --json
```

Select an exact package version for reproducible CI.

The package pins `tsrs@0.18.0-ts7.1.0-dev.20260929`, including prebuilt binaries
and standard libraries. Its optional platform packages have no install/build
scripts. Packaged binaries need neither Node nor Cargo, `rustc`, or a local compiler toolchain.
The CLI, asynchronous SDK, and verification subprocess run through Bun.

| Target in the pinned release | Availability |
| --- | --- |
| Linux x64 and arm64, GNU or musl | Prebuilt |
| macOS arm64 | Prebuilt |
| Windows | Unsupported |
| macOS x64 | No prebuilt package; matching local build through `BONSAI_NATIVE_BINARY` |

The installed checker selects its own native package. On Linux it can use an
installed static-musl binary when the GNU loader is unavailable. Missing
dependencies and unsupported platforms stop the check before handlers run.

`BONSAI_NATIVE_BINARY` selects a matching tsrs API-server binary, with relative
paths resolved from the caller directory. Diagnostics identify invalid overrides
and link unsupported targets to matching compiler source. To return to an
available prebuilt binary:

```sh
unset BONSAI_NATIVE_BINARY
bun add --global @jigging/bonsai --force
bonsai check --verbose
```

Help and version never start or install a native checker.

### Local build on Intel macOS

Set `BONSAI_NATIVE_BINARY` to an approved local binary that matches Bonsai's SDK.
The [maintainer build guide](https://github.com/jiggy/bonsai/blob/main/docs/maintainers.md#build-the-compiler-for-intel-macos)
records the source revision and build settings exercised on the Intel runner.

## Analysis and verification

The native backend constructs fresh programs from maintained TypeScript roots and
collects configuration, options, syntax, binding, global, and semantic diagnostics.
Explicit ambient-type discovery preserves the established collector's scope.
Batched symbol queries resolve aliases, declarations, type references, and selected
module properties for the retention graph.

The `typescript` dependency remains for TypeScript 5.9 lexical scanning, local AST
parsing, JSONC conversion, and type-root discovery. These helpers preserve the
retained-token metric and structural rules; production never constructs a
JavaScript TypeScript compiler program, binder, or checker. The independent
reference implementation lives in `test/reference.ts` and `test/compiler.ts`,
which are excluded from the published package.

Source diagnostics, unsupported syntax, incomplete queries, and interruptions
block verification. A missing, crashed, or malformed worker exits 1. Base and
candidate use the same analysis. Snapshots identify the compiler:

```json
{
  "analysis": {
    "engine": "rust",
    "backend": "tsrs",
    "validation": "native-diagnostics",
    "status": "complete",
    "version": "0.18.0-ts7.1.0-dev.20260929"
  }
}
```

`status` is `complete` or `unsupported`. See [versioned verification facts](verification.md#versioned-facts)
for the decision's independent evidence requirements and the execution boundary.

## Invocation-scoped worker reuse

Matching nested CLI requests reuse loaded lexical modules through a private
local broker. Each request rereads source, creates a fresh compiler program, and
collects complete diagnostics before returning. A busy worker permits a fresh
native invocation. Cancellation retires the worker and reaps the compiler.
Transport and cleanup count toward the [existing deadlines](https://github.com/jiggy/bonsai/blob/main/docs/design.md#timing-boundaries).

## Development conformance checks

```sh
mkdir -p work
bun run native:compare work/native-parity.json
```

`native:compare` compares the independent TypeScript oracle and native collector
on identical fixtures, including diagnostics, accounting, source locations,
graph, and binding facts. A mismatch exits 1. This comparison uses assumed
observations. The CLI and feature checks collect actual verification separately.

## Measure fresh checks

```sh
bun run native:bench --runs 3 --output work/native-benchmark.json
bun run native:bench --runs 3 --root /absolute/project --output work/project-benchmark.json
```

Protocol 3 starts a fresh native CLI per sample under the saved policy. `--runs`
accepts 1–20 samples and defaults to 3. The default root is `examples/checkout`.
Reports preserve wall time, phase timings, identities, decisions, and completed
observations. Compare workloads only when their evidence and facts agree. See
[performance evidence](https://github.com/jiggy/bonsai/blob/main/docs/performance.md).

## Scope

Root and archive regressions analyze the complete maintained inventory and run
every current feature observation under the saved policy. See the [usage limits](usage.md#limits-and-next-steps)
for supported TypeScript boundaries and the separate Rust source adapter.
