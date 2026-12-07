# Bonsai

[![Bonsai — Grow the product. Prune the code.](https://github.com/jiggy/bonsai/blob/main/website/public/assets/readme-banner.png)](https://jiggy.github.io/bonsai/)

**Deliberate growth. Continuous pruning.**

Bonsai gives a codebase a finite space to grow. Executable product contracts earn a global allowance; retained code consumes it. Code without contract ancestry blocks acceptance, even when its own unit test imports it.

Read [Bonsai's product direction and use cases](https://github.com/jiggy/bonsai/blob/main/docs/product.md) for the maintainer jobs behind its own executable contracts and the pilot for reviewing changes to those promises.

This is an initial working prototype for **TypeScript, a bounded native Python slice, and experimental standalone Rust bindings**. It includes contract compilation and execution, symbol-level analysis, a generated retention graph, a pure policy evaluator, and a CLI. It includes a reusable [GitHub Action](github-action.md) for PR allowance checks. It does not yet provide a hostile-code sandbox, independently published admission service, or general framework support.

The [landing page](https://jiggy.github.io/bonsai/) is maintained in [`website/`](https://github.com/jiggy/bonsai/blob/main/website/README.md) and published to GitHub Pages by the Website Actions workflow after changes merge into `main`.

## License

Bonsai is **source available under [Bread License 1.0](LICENSE.md)**. Personal
non-business use and genuine evaluation are free. Business use is free below
US$1 million in annual consolidated revenue across the company group; at or
above that threshold, use paid or existing coverage. Ordinary development and
CI with Bonsai as an adopted tool follow the business rules.

One company purchase gives permanent rights to covered releases and twelve
months of new official releases. Bonsai's prices are **US$100, US$1,000, or
US$10,000**, according to the [published revenue bands and terms](PRICING.md).
There are no seats, execution fees, activation, or licensing telemetry.
Bonsai and Jig are licensed separately.

Redistribution includes the covered source, changes, and notices; independent
application code keeps its own terms. Generated HTML reports and starter
material have an explicit [additional sharing permission](LICENSE.md#additional-permission-for-generated-outputs).
The small GitHub Action adapter is [MIT licensed](LICENSE-ACTION); the checker
it invokes remains under Bread. See [component scope and third-party notices](LICENSES.md).

## Try it

### In your project

Install Bonsai with Bun, then initialize it from your project's directory:

```sh
bun add --global @jigging/bonsai
bonsai init
```

`init` discovers your project and creates configuration and any missing contract
starters without replacing existing files.

Connect the generated bindings to real handlers and adapt the `.feature` starters
to their behavior. Then run:

```sh
bonsai check
```

`check` stays incomplete until the starters describe real, verified behavior.
The [adoption guide](adoption.md) walks through your first
contract and baseline. See [native installation](native-prototype.md) for
supported platforms.

### In a Bonsai checkout

To work on Bonsai itself or run its included checkout example:

```sh
bun install --frozen-lockfile
bun run check
bun run test
bun run demo
bun run bonsai explain src/checkout.ts --root examples/checkout
bun run bonsai check --root examples/checkout --json
```

## Native Python projects

Keep ordinary Python handlers and a small binding file:

```python
from orders import place_order

actions = {"place-order": place_order}
```

Set `bindings` to `bindings.py` in the same `bonsai.json`; `bonsai init` reuses
that file without importing it. The existing contract DSL, one retained-code ledger,
ancestry, read-only `explain`, and both verification profiles apply. No TypeScript
shim is required. Bun remains the CLI runtime. An installed CPython 3.10–3.15 is
needed only for Python projects (`python3` by default, or `BONSAI_PYTHON_BINARY`).
Checks never install an interpreter or packages. The current npm package still
installs its existing TypeScript compiler dependencies; this adapter avoids
starting them on the Python path, not their installation.

The first slice accepts named module-level handlers, explicit maintained-module
imports and aliases, and a literal `actions` dictionary. It parses all maintained
Python with standard-library `ast` and `tokenize` without importing the candidate.
Only UTF-8 Python source is supported; alternate encoding cookies are rejected before execution.
Source execution verifies each module against its analyzed SHA-256 digest and
freezes all module bytes before initialization, bypassing existing bytecode caches. Required imported
initialization receives ancestry; registering an unused function does not root
its body. Every retained file is charged even when unrooted. The versioned
`python-stdlib-v1` metric counts lexical tokens, charges comments by words and
punctuation and string/f-string payloads by UTF-8 bytes divided by four (rounded
up), and ignores formatting-only indentation/newline tokens.

This is a standard-library slice, not general Python or virtual-environment
support. Third-party imports, mixed executable languages/FFI, classes, decorators,
closures/comprehensions, conditional imports, reflection, unresolved attribute
dispatch, filesystem opens (including write-only creation/truncation), attribute mutation, operating-system mutations, external-resource reads, and unimplemented structural metrics produce
incomplete analysis. Supported standard modules are math, json, decimal,
fractions, statistics, collections, functools, itertools, operator, datetime,
time, re, string, typing, asyncio, and os.getpid, with an
explicit export allowlist. Subprocess launchers, incidental module globals,
escaped standard-library/builtin callables, and binding imports from test files
are unsupported. Asyncio currently supports sleep only. Local attribute reads are limited to
explicit scalar date/number fields; generator and frame access is unsupported.
Selected integers outside the exact JSON safe range fail their observations. More
syntax and dependency adapters can be added independently.

Python runs with isolated startup and site initialization disabled. The content
receipt binds actual interpreter, configured/mapped libpython and preloaded standard-module source, bytecode
and extension bytes plus the checker and fixed options. Root uv/Poetry/Pipenv/
pylock lockfile presence and bytes also affect candidate fingerprints. The receipt covers the analyzer/interpreter context, not every dependency an application may load later from the standard library. This is
not interpreter authentication, complete dependency attestation, or OS isolation.
Startup/analysis timeouts preserve measured inventory and an incomplete report.
Existing filesystem/process permissions still apply. `--engine rust` remains a
TypeScript compatibility option; omit it for Python inference.

Python executes an entire selected action plan with closed bootstrap input and
non-authoritative stdout/stderr. Only a completed result written after handler
return and read after successful process exit reaches the existing verifier.
Unselected non-JSON fields do not invalidate serializable observations. This
transport boundary does not sandbox Python's OS or filesystem privileges.

## Trace product intent

Keep the product's purpose, audience, and principles in the repository. Link
executable scenarios to named commitments and user jobs with `@intent:<id>`
tags. `bonsai explain` traces those links from code. `bonsai impact` previews a
commitment's withdrawal before changing the contracts. Start in review mode. When
the team is ready to require approval for changes to supported behavior, use
enforce mode with a reviewed plan and a protected Git base. The same check
verifies every authored observation and charges the full maintained inventory.
[Adopt intent and review experiments](adoption.md#link-contracts-to-product-intent) ·
[Bonsai's product intent](https://github.com/jiggy/bonsai/blob/main/docs/product.md)

## Verify pull requests with GitHub Actions

Use `jiggy/bonsai@<reviewed-release-commit-sha>` in a read-only PR workflow to check the
combined merge candidate against the base branch's policy and inventory. The
action fails when retained tokens exceed the allowance, required behavior fails,
or analysis/evidence is incomplete. Growth within the allowance can pass;
pruning that still leaves an overage fails.

It publishes a job summary with token usage, allowance, required reduction, and
the reviewed base commit, plus a JSON report for artifacts. Enforce a protected
required-workflow definition to block merging. A required job name alone can be
replaced by a PR; the guide explains required workflows and enforced ownership.
See the [complete workflow, inputs, outputs, and execution limits](github-action.md).

For company use under a purchase, choose the full commit of an official release
covered by that purchase. A moving branch or development commit does not establish
release coverage. The adoption does not change the earlier `v0` release's terms;
publish a new official release containing the adoption before relying on its
company-purchase coverage.

## Commands

| Command | Purpose |
| --- | --- |
| `bonsai init` | Create local configuration and any missing contract starters |
| `bonsai check` | Check required behavior, ancestry, and retained size |
| `bonsai explain <target>` | Show ancestry and relationships without running handlers |
| `bonsai impact <commitment>` | Preview withdrawal, including shared behavior and the global allowance |
| `bonsai config show` | Inspect effective configuration and its origin |
| `bonsai completion <shell>` | Generate bash, zsh, fish, or PowerShell completions |
| `bonsai help [command]` | Show help, or capabilities with `--json` |
| `bonsai version` | Show the installed version |

See the [generated CLI reference](cli.md) for every flag, default, and example.
Root and command help support `-h` (concise), `--help` (complete), and `--json`.
`--help` skips project work; output modes still validate so conflicting formats
produce an error instead of silently selecting one.

Data goes to stdout; progress, errors, and diagnostics go to stderr. At a terminal,
results use concise human output. Pipes default to headerless tab-separated records.
Use `--json` for the complete stable report and `--pretty` to indent it in a pipe.
`--quiet` suppresses human results and progress; explicit JSON/plain data and errors
remain available. `--verbose` wins over `--quiet` and adds detailed results.
Human check findings and explanations show up to 20 entries. Set `--limit N` to
change this or `--limit 0` to show every entry. JSON and plain records stay complete.
File targets accept project-relative paths (including `./`) and absolute paths.
Recovery commands preserve the effective root, base, policy, and explicit engine
options.

### Save an offline check report

Every evaluated `bonsai check` saves an interactive, standalone HTML report to
`.bonsai/report.html` alongside the normal terminal, JSON, or plain result.
Use `--report PATH` to choose another destination or `--no-report` to skip the file,
including when checking a read-only project. These two options are mutually exclusive.
Report paths resolve against `--root`; `--quiet` suppresses hints and still saves the file.
The report includes file cost versus specification
reach, nested retained-token inventory, mixed files with components lacking links,
specification footprints, effective settings, bindings, and recorded verification.
Fonts and interactions are embedded; opening it needs no server or network access.

A rejected or incomplete check still produces its report after an evaluated
snapshot is available. Setup errors before that point retain the ordinary error
output. The HTML uses the same decision and collected facts; it does not run
handlers or analysis again, infer runtime coverage, or earn additional allowance.
Missing or mismatched evidence stays unavailable, and partial source facts remain
explicit. Supporting runner and structural facts stay separate from specification
ancestry and retained-token accounting.

The default or explicit destination and its temporary sibling must be outside the effective maintained
inventory or within its saved exclusions. Bonsai refuses source, policy, lockfile,
and symlink destinations before executing handlers; it never silently changes the
inventory. Existing initialization excludes `.bonsai`. If an older configuration maintains
that directory, choose an already excluded destination or use `--no-report`; Bonsai
doesn't add an exclusion automatically. Rendering and atomic file
delivery remain under the command deadline, outside candidate feedback. A failed
or interrupted write preserves the previous complete file. Delivery errors are
separate from the gate decision: existing rejection/incomplete exit statuses remain;
a passing check with failed report delivery exits with a runtime/permission error.
Human report-path hints go to stderr and respect `--quiet`.

The displayed normal command elapsed time ends after console report preparation.
HTML projection, serialization, file delivery, and the report-path hint follow
that measurement, while remaining inside the command deadline.

### Start using Bonsai in a project

Run `bonsai init` in an existing project, or `bonsai init --root path/to/project`.
It creates `bonsai.json` with a detected maintained inventory and initial policy;
no knowledge of the configuration schema is needed. Existing configuration and
application files are never overwritten, and initialization never runs handlers
or package scripts. A missing project configuration suggests this command directly.

Initialization reuses root-level `bindings.ts`, `bonsai.bindings.ts`, `bindings.py`, then `bonsai_bindings.py`, and
existing `.feature` files in the selected project. A directory with its own
`bonsai.json` is a separate project; its inventory and contracts stay outside the
parent's scope. If absent, initialization creates `bonsai_bindings.py` for Python-only discovery, otherwise `bonsai.bindings.ts`, with an empty
actions registry and a commented scenario in `features/bonsai.feature`. Connect
your real named handlers and uncomment/adapt scenarios for their observable results.
These starters earn no behavior allowance and cannot produce a passing gate.

Discovery honors root and nested project `.gitignore` files, including negations.
It also skips VCS metadata, dependencies, build/cache outputs, `.direnv`, lockfiles,
symlinks, and nested Bonsai projects by default. The result lists skipped paths.
These rules are saved as Gitignore-style `exclude` patterns in `bonsai.json`.
Maintained directories include future authored files while the saved rules filter
future ignored/generated files. A required binding or starter path excluded by
ignore rules produces an error before initialization writes anything.
Review this detected scope, especially after adding new top-level paths.
The initial budget uses the README defaults below; calibrate it against the first
real baseline. `bonsai config show` displays the effective settings, then
`bonsai check` checks the connected behavior. `init --json` reports created paths,
detected settings, exclusions, and next steps for automation.

Existing configurations are preserved. To regenerate an initial setup from an
older initializer, keep a backup in the excluded `.bonsai` directory:

```sh
mkdir -p .bonsai
mv bonsai.json .bonsai/bonsai.before-ignore-fix.json
bonsai init
```

Compare any previously calibrated policy with the backup before adopting the new
configuration. Existing bindings and contracts are preserved.

### Configuration and environment

`--root`, `--base`, and `--policy` override `BONSAI_ROOT`, `BONSAI_BASE`, and
`BONSAI_POLICY`, respectively. The default root is the current directory; base and
policy overrides are unset. An empty environment override is an input error.
`config show --json` includes each value's origin. Project configuration stays in
`bonsai.json` and accepts JSON comments. There are no user/system configuration
files, persistent CLI state, telemetry, external network calls, or automatic updates.

With `--base`, the base revision supplies the effective policy and maintained
inventory unless `--policy` is explicit. Environment policy overrides have the
same explicit effect and should be controlled in trusted CI. CLI timeout limits
never increase the project's feedback budget.

Checks use the saved `exclude` patterns, including when `--base` supplies them.
They do not reread candidate `.gitignore` files or discover new project boundaries.
Changing a candidate ignore file or adding a nested `bonsai.json` therefore cannot
hide source from an established base inventory. Configurations without `exclude`
continue to measure every file under their declared maintained paths.

`NO_COLOR`, `BONSAI_NO_COLOR`, `TERM=dumb`, and `--no-color` disable ANSI styling,
even with `FORCE_COLOR`. Otherwise `FORCE_COLOR=1` enables color, while
`FORCE_COLOR=0` disables it. Each stream's terminal status is independent.
Terminal help uses cyan for commands, muted section labels, and dim descriptions;
human reports share the same palette and semantic status colors. Redirected help
stays canonical and unstyled, including with `FORCE_COLOR`.
`COLUMNS` sets terminal human/help width (default 80). Command examples and recovery
commands stay intact for copying even when they exceed the requested width.
`TERM=dumb` and `LANG`/`LC_ALL` set
to `C` or `POSIX` select ASCII status glyphs. JSON and plain records never use ANSI.
`CI` and `--no-input` disable prompts; an explicit `--interactive` can override
`CI` only when stdin and stderr are terminals. `--no-input` always wins.

`explain -` reads one target per line from piped stdin. `--policy -` reads JSON or
JSONC from piped stdin; both inputs cannot share stdin. Neither form reads from a
terminal. Use `--timeout 30` for a command deadline that includes startup,
waiting for stdin, and delivering stdout. A timeout during output can leave a
partial report; its `TIMEOUT` diagnostic goes to stderr and the command exits 1.
Expired commands cannot report success. Signals stop active
verification workers and remove temporary base archives. Candidate handlers still
run with the caller's privileges, as described under Limits.

### Concurrent and serial verification

Assertions and evidence construction run in the verifier process, which never
imports candidate handlers. Application handlers run in a separate worker heap with
a private native message port and no open verifier IPC descriptor. Bootstrap input
is closed before that heap starts. The subprocess writes an authenticated result
only after the handler runtime terminates; its authentication key stays in the main
runtime. Wrapping `process.send`, writing raw IPC frames, posting to the public
parent port, and inspecting the candidate heap cannot replace verifier evidence.
Selected values must be transferable across the process boundary. This protects
the JavaScript evidence path, not the runner's OS privileges or filesystem access.

`bonsai check` runs scenarios concurrently by default. It selects one worker per
available CPU using the runtime's `availableParallelism()`, bounded by the number
of scenarios. Each scenario gets fresh application modules in its own subprocess;
steps within that scenario execute in order. Result ordering follows the contracts.

Use `--serial` when scenarios depend on earlier scenarios' state or share external
resources that cannot run concurrently:

```sh
bonsai check --serial --verbose
```

Serial mode runs scenarios in contract order in one fresh subprocess, sharing
application modules for that run. Concurrent processes still share files,
databases, and services, so independent scenarios must not interfere through them.
A one-CPU concurrent run still isolates application state between scenarios;
`--serial` explicitly selects shared state.

Execution mode is a command choice, not a `bonsai.json` setting. Remove the old
`verification` block if present. JSON check reports expose the selected profile
and worker count in `snapshot.verification`; evidence must match that profile.
Every observation remains required, and all workers share the saved feedback
deadline, including startup and cleanup. Each execution lane can reuse lexical
initialization for nested checks; every analysis still creates a fresh native
compiler process and program.

### Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Success or gate pass |
| 1 | Gate rejection or runtime failure, including CLI timeout |
| 2 | Incomplete gate, invalid input/configuration, or usage error |
| 3 | Configuration access denied |
| 4 | `explain` target not found |
| 130 | Interrupted with SIGINT |
| 143 | Stopped with SIGTERM |

Only exit 0 establishes acceptance for `check`. For compatibility, incomplete
analysis stays exit 2 rather than changing an existing automation contract.
JSON gate reports retain `decision` and `snapshot`; explanation reports retain
`fingerprint`, `components`, and `problems`. JSON setup errors keep the existing
`status` and string `error` fields, adding `code`, `exit_code`, `run`, and
`retryable` metadata on stderr. Stack traces require `--debug`.
Check snapshots may add `source.bindingImports` and `evidence.bindingImport` for
the validated internal loader boundary; existing fields remain available.
Failed observation records may add a bounded diagnostic `response` string showing
what the action returned. Passing records retain their existing shape.
Check reports also include additive `timing` and `snapshot.timing` measurements.
Static child launches add relationships with `kind: "entry-point"`, retaining
the launch location in `sourceRef`.
Snapshots include `analysis` metadata identifying the native compiler and its
diagnostic status.

### Read a check result

`Incomplete` means setup, analysis, or required evidence is missing. Resolve the
blocking issues before acting on the provisional budget and ancestry findings.
If verification was skipped, the report says `not run`; those checks have not
failed assertions. `--verbose` includes grouped provisional findings, and JSON keeps
the complete underlying facts.

Human rejected and incomplete check reports go to stderr; successful reports go
to stdout. Blocking alerts use red `✗` indicators and readable alert text, incomplete
and provisional states use amber `△`, important values stay primary, and gray is
reserved for structure. These meanings survive wrapping and remain explicit with
`--no-color` or ASCII output. JSON and plain records keep their stdout schemas and
contain no ANSI styling.

Human findings are grouped by cause and file. `--verbose` adds source expressions,
assertion details, and provisional ancestry; `--limit N` bounds displayed entries
(default 20), and `--limit 0` requests every entry. Machine reports always retain
all facts. `--quiet` preserves errors and repairs while suppressing metrics,
progress, and retry hints.

When several assertions fail on one returned response, the human report shows
that response once for the affected call. This exposes a nested command's error
alongside the failed requirements. Its diagnostic preview is limited to 2 KiB
and marks truncation; verbose output retains individual assertion failures.
An expected application error response can still satisfy its contract.

Each blocker now includes its impact and a concrete fix. For example, a commented
initialization starter reports its `.feature` path, explains that commented scenarios
do not execute, and identifies an empty action registry. Untraceable runtime imports
are grouped with their exact file, line, and expression. Fix those causes, then run
the suggested `check` command again; merely inspecting the configuration cannot
resolve a missing scenario or an unsupported dependency.

Retained tokens measure the configured inventory, including maintained tests,
contracts, docs, and configuration. The ceiling comes from the selected policy;
the initializer's 20,000-token bootstrap is a draft default. A potential overage
is their arithmetic difference, not a verified deletion target during incomplete
analysis. Contract surface counts unique action/observation pairs; required checks
count every executable observation, including separate outline rows.

`Rejected` means the gate found failed requirements such as assertions, ancestry,
or budget. `Pass` means all required evidence and policy conditions passed. Raising
the budget cannot resolve unbound handlers or unsupported analysis.

### Measure check duration

Human check summaries include elapsed time. Use `--verbose` for phase durations
and the measured feedback window against its configured limit:

```sh
bun run bonsai check --verbose
bun run bonsai check --json
```

JSON `timing` records command elapsed milliseconds and named `stages`, including
nested base and candidate analysis. `snapshot.timing` records the candidate alone.
Stages report `completed`, `interrupted`, or `skipped`; skipped stages have
`elapsedMs: null`. Partial timings survive a feedback timeout even when no complete
evidence exists. Setup errors and `--timeout` errors carry available timing on
stderr in JSON mode.

Source analysis includes nested retained-size measurement, compiler setup, type
checking, and dependency graph timings. Rust adds measured worker overhead. See [performance research and measurements](https://github.com/jiggy/bonsai/blob/main/docs/performance.md) for the
current bottlenecks, optimizations, and Rust checker evaluation.

Command elapsed time starts at the runtime clock origin and ends after console report
preparation. It includes startup, configuration, optional base work, candidate
collection and verification, and policy evaluation. Final serialization, output
delivery, and cleanup are outside that reported total. `timing.feedback` separately
reports candidate collection and verification against `limitMs`, preserving the
policy's existing measurement boundary before the final integrity check. Timing
doesn't increase a deadline or change acceptance.

`--quiet` suppresses human timing metrics; explicit JSON keeps them. Plain output
retains its eight tab-separated columns. Timings measure elapsed wall time.

### Shell completions

Generate scripts without changing shell configuration automatically:

```sh
bonsai completion bash > bonsai.bash
source bonsai.bash
bonsai completion zsh > _bonsai
bonsai completion fish > bonsai.fish
bonsai completion powershell > bonsai.ps1
```

Load zsh scripts from a directory in `$fpath` after `compinit`, fish scripts from
`$XDG_CONFIG_HOME/fish/completions/` (or `~/.config/fish/completions/`), and
PowerShell scripts from your profile. Completions use the same command/flag registry
as help. They suggest scoped flags, nested commands, output values, and file or
directory paths, including attached option values. Explanation paths resolve
against `--root` in Bash, zsh, and fish. They don't run handlers.

### CLI migration

TypeScript uses the Rust source engine; `.py` bindings select native Python. Existing TypeScript `--engine rust` commands remain valid;
replace `check --engine typescript` with `check` and `explain --engine typescript`
with `explain`. Unsupported native inputs remain incomplete rather than falling
back. The `--json` report fields are preserved. Default output is human-oriented at a terminal and plain records
in pipes; scripts parsing the old formatted summary or default explanation JSON
should request `--json` explicitly. JSON is compact in pipes; add `--pretty` for
indentation. Plain check columns are, in order: status, retained tokens, ceiling,
required reduction, surface pairs, passed checks, required checks, unrooted symbols.
Plain explanation columns are component ID, tokens, check count, and source location.
Empty piped targets produce no plain records, or an explanation with empty components
under `--json`. No match for an explicitly named target exits 4.

### Contributing

You retain copyright in your contributions. By intentionally submitting material
for inclusion, you license it under the terms for the affected files in
[LICENSES.md](LICENSES.md), including applicable generated-output permissions.
For Bread-covered contributions, you authorize the Licensor and authorized seller
to include them in Bonsai under the retained Bread License 1.0 and stated
additional permissions, including company purchases and continuity grants.
This does not assign ownership, authorize unrelated relicensing, or require
future work. Submit only material you have authority to license; a separate
written contribution agreement controls where applicable.

Use `bun install --frozen-lockfile`, `bun run check`, `bun run test`, and
`bun run demo`. Regenerate the command reference with
`bun run --silent bonsai help --markdown > docs/cli.md` after command changes.
Bun remains the supported distribution/runtime; standalone Bonsai executables and
a self-updater are outside this CLI rewrite.

The [Rust TypeScript checker](native-prototype.md) is installed with the
pinned `tsrs` dependency. Run the native implementation directly:

```sh
bun install --frozen-lockfile
bun run ./src/cli.ts check --verbose
bun run ./src/cli.ts check --root examples/checkout --verbose
```

TypeScript uses the Rust production engine. Existing TypeScript `--engine rust` invocations remain
valid; remove `--engine typescript` from older commands. There is no fallback
compiler. TypeScript remains a dependency for lexical scanning, parsing, JSONC,
and ambient-type discovery; it does not construct or check a JavaScript compiler
program in production. The reference compiler lives in development-only
`test/reference.ts` and `test/compiler.ts`, outside the published package.

`bun run native:compare` compares native source facts with that independent oracle.
Source-analysis and CLI regressions use the same native collector and CLI as users;
pure-module tests call their corresponding production functions directly. The oracle
adds an independent check of diagnostics and graph facts; its own compiler/session
tests do not replace native product coverage.
`bun run native:bench` measures repeated fresh native commands and their evidence,
without an engine speedup ratio. Standard JSON configs keep TypeScript out of the
CLI parent; JSONC and malformed configs retain the established parser diagnostics.
Nested checks may share lexical initialization within one verification invocation,
while every request creates a fresh native compiler process and program. Default
verification uses a fresh application process for each scenario; `--serial` keeps
scenario order and shared application modules within one fresh process.

## Bonsai's own executable contracts

Bonsai defines its product behavior in [`features/`](https://github.com/jiggy/bonsai/blob/main/features/AGENTS.md), with
`bonsai.bindings.ts` connecting those contracts to the actual CLI. They cover
admission, rejection, incomplete verification, read-only inspection, initialization,
help, and shell completion. The bindings create isolated fixture projects, invoke
the real executable, and return its reports and filesystem outcomes for assertion.

This repository follows [the BDD workflow](bdd.md): agree on a stakeholder’s
rule and its distinguishing examples before implementation. Features describe
meaningful context and observable consequences that survive an internal rewrite.
Real CLI execution, Gherkin, public JSON, and red/green discipline alone do not
make a test a product specification. Rejection, safety, and recovery cases belong
when they matter to users. The guide includes worked Bonsai and adoption examples.

New behavior uses meaningful red/green/refactor; existing behavior gaining a
contract uses a green control and a controlled violation. Detailed compiler,
protocol, schema, and presentation assertions remain in technical tests, including
those migrated out of features. Development arrangements live in
`features/support/`, outside the published runtime. Helpers arrange, execute, and
observe; they do not calculate expected answers or replace outcomes with test flags.

Those reviewed product contracts supply the action–observation surface for one
global code allowance. The engine counts literal normalized pairs; human review
decides whether each pair expresses product scope. More tests, examples, helper
aliases, or technical metadata do not qualify as new capabilities. Technical tests
remain required but do not earn allowance. Moving assertions between layers can
reduce allowance without reducing code: report those changes separately. All
maintained code and support remain charged, and the root policy stays unchanged.

For a focused red/green loop, list the authored cases or select a scenario:

```sh
bun run test:specs -- --list
bun run test:specs -- --scenario 'part of a scenario name'
```

```sh
bun run test:features
```

`bun run test` includes the same feature suite. The native root regression checks
the complete committed inventory through the actual CLI and verifies every
observation under the saved 20-second feedback policy. A copied archive fixture
runs the same complete inventory through the native CLI under that same deadline,
preserving budget and archive-loader coverage. Development source comparisons
use the separate TypeScript oracle; it is never a production engine choice.
CI saves the native regression's actual report as the `bonsai-self-check` artifact,
including its decision, evidence, inventory, and phase timings. Inspect completion
and observation counts alongside timings when comparing workflow runs.

During stabilization, remediation of the root's size overage is deferred. The
regressions require complete passing behavior and contract ancestry for every
retained component; the size overage remains visible in the real gate verdict.
Development comparisons and benchmarks live in `test/native/`, stay measured,
and inherit ancestry through their actual contracted production subjects.

`bun run bonsai check` inspects the committed root inventory and
policy. Owned source, tests, contracts, documentation, and configuration remain
measured; installed third-party CLI skills and the separate checkout example stay
outside that scope. The root policy keeps its 20,000-token bootstrap, 30,000-token
hard limit, and 20-second feedback ceiling. Fixed entry-point relationships now
connect its CLI and both workers. The current inventory still exceeds the allowance,
while all retained components have contract ancestry. Complete feature evidence
therefore still produces a genuine rejection for the deferred size overage.

Until the first mature release, this root allowance overrun does not block
development delivery. Checks still report the actual verdict under the unchanged
policy; this temporary development priority does not change acceptance in
consuming projects.

The unused Oxc prototype was deleted when tsrs replaced it. Its Cargo files and
Rust sources were removed rather than excluded. The optional
[experimental standalone Rust adapter](https://github.com/jiggy/bonsai/blob/main/docs/standalone-rust.md) accepts a narrow
standard-library-only native binding crate with pinned rust-analyzer/rustc 1.86.0.
It supports named native handlers without a TypeScript bridge; Cargo workspaces,
macros, user traits/types, `std::fs`/`std::thread` operations, generated code and mixed-language graphs remain
incomplete. TypeScript/Python projects need no Rust toolchain. All maintained Rust
source remains charged.

## Publishing

Set the release version in `package.json`. Build the archive with npm, then
validate its contents and install that same file with Bun:

```sh
package_dir=$(mktemp -d)
package_file=$(npm pack --offline --ignore-scripts --quiet \
  --cache "$package_dir/cache" --pack-destination "$package_dir") &&
bun run check &&
BONSAI_PACKAGE_TARBALL="$package_dir/$package_file" bun run test:package
```

After both checks pass, publish the verified archive. Verify the released
version with `bonsai version` from a fresh installation.

```sh
bun publish "$package_dir/$package_file" --access public --tag latest
```

The package check compares the included `bun.lock` and licensing records with
the checkout, then runs the installed CLI in a fresh consumer. Bun's checkout
packer omits `bun.lock`. The publication hook rejects that path and runs type
checking and the package smoke for npm checkout publication.

Runtime sources, the skill, documentation, example, retained license, component
notices, prices, and lockfile are included; development compiler oracles and
tests are not. Keep the official version's exact source commit and
first-publication time in UTC in the release record. Never replace release
contents to give new code an older coverage date. A source-only Action release
needs its own GitHub release record even if no npm version is published.

## Formatting and Codex cloud

Formatting rules and `.editorconfig` come from [jiggy/jig](https://github.com/jiggy/jig).
Biome ignores unsupported file types, including Gherkin `.feature` files.
Run `bun run format` to apply formatting and `bun run format:check` to check it.
Biome is pinned to the configuration's schema version.

In the Codex cloud environment setup script, install Bun
(or use an image that includes it), then run `bun install --frozen-lockfile`.
Setup runs before agent edits; it does not format the completed change.
CI runs `bun run format` for branch pushes and pull requests from this repository,
then commits any fixes back to the branch as `github-actions[bot]`. It checks
formatting, types, tests, and the demo against the formatted result in the same
run. Pull requests validate GitHub’s merge result, including any new formatting
commit. Because `GITHUB_TOKEN` pushes do not trigger another workflow run, CI
explicitly reports a `verify` check on the formatting commit as well.
Formatting and validation run in read-only jobs without persisted Git credentials.
An isolated write-capable job applies the patch and pushes it with Git hooks
disabled; it never executes candidate scripts. Check reporting uses a separate
job without a candidate checkout.
Fork pull requests and tags only check formatting. Fork contributors must apply
fixes in their own checkout. Make the CI job a required branch protection check
to block merging changes with formatting errors. Repository rules must allow
the workflow's token to push formatting commits to the target branch.

At an interactive terminal, the checkout example passes three assertions while earning **one** action–observation pair:

```text
bonsai · check

✓ Pass
  ├─ Required checks: 3 / 3 passed
  └─ Contract surface: 1 pair

Inventory measurements
  ├─ Retained: 212 tokens
  └─ Configured ceiling: 400 tokens

3 checks passed · 1.3s elapsed
```

Elapsed time varies with the runtime and machine.

Add an exported, unused function to `examples/checkout/src/checkout.ts`, then rerun the demo. It rejects that symbol even though the file's other functions are used. Delete the function and the check passes again. The automated tests also demonstrate a reachable wrapper that exceeds a tight ceiling, then passes after inlining and deletion.

## Agent skill

Install the [Bonsai skill](../SKILL.md) for adopting the gate, implementing changes within its allowance, or resolving a rejected or incomplete check:

```sh
npx skills add jiggy/bonsai
```

The skill includes local references for adoption, BDD, design decisions, supported adapters, verification, and CI. Its description lets agents discover it when working in Bonsai projects. Install the Bonsai executable separately with the package command above.

Read the [development workflow](workflow.md) for choosing a complete delivery slice, naming and separating responsibilities, measuring changes, and preserving acceptance. Read [project adoption](adoption.md) for first-time setup.

## Describe behavior once

`features/checkout.feature`:

```gherkin
Feature: Checkout
  Scenario Outline: Place an order
    When I invoke "place-order" with {"quantity": <quantity>}
    Then response "status" equals "<status>"

    Examples:
      | quantity | status   |
      | 1        | accepted |
      | 0        | rejected |
```

`bindings.ts` connects the external operation to an actual handler:

```ts
import { placeOrder } from './src/checkout.ts'
export const actions = { 'place-order': placeOrder }
```

The same registry is statically resolved and executed. Bonsai owns the response assertions; a binding cannot declare an observation passed by merely entering a step. Every scenario outline row becomes a separate scenario, and every observation in that scenario remains a required check. Duplicated scenarios and files do not create extra allowance. Array indices normalize for accounting: `items[0].price` and `items[3].price` both count as `items[*].price`. Their assertions still check the exact positions.

The built-in grammar supports these two literal step forms, JSON inputs and expected values, ordinary dotted selectors, and numeric array indices. TypeScript projects can also export literal `steps` definitions beside `actions` to map publisher-facing Given/When/Then language to input context, canonical actions, and individually required observations. Bonsai inspects that metadata without running step callbacks and retains the feature and definition locations. See [domain steps and named routes](https://github.com/jiggy/bonsai/blob/main/docs/integrations.md) for the complete example and supported forms.

Backgrounds and outline expansion come from the official Gherkin parser. Unsupported or ambiguous steps, skip tags, DocStrings, DataTables, missing bindings, and analysis errors block acceptance. Existing invocation/response contracts need no migration; Python projects retain the built-in grammar.

## Set the constraint

One `bonsai.json` specifies the maintained inventory, executable registry, and project-wide policy:

```json
{
  "maintained": ["src", "features", "bindings.ts", "bonsai.json"],
  "bindings": "bindings.ts",
  "policy": {
    "bootstrap": 20000,
    "bootstrapSurface": 20,
    "perDoubling": 2000,
    "hardLimit": 30000,
    "maxFeedbackMs": 15000
  }
}
```

For current external surface `S`:

```text
ceiling = floor(min(hardLimit,
  bootstrap + perDoubling * log2(max(1, S / bootstrapSurface))))
requiredReduction = max(0, retainedSize - ceiling)
```

All files in the inventory count, including unrooted source, tests, bindings, features, fixtures, and configuration. Shared files count once, without a reuse discount. The initial metric counts TypeScript lexical tokens, charges literal payload in four-byte blocks, and counts comment content. Python uses the versioned AST/tokenize adapter metric described above. Other text files use Unicode word and punctuation tokens. This is a deterministic pressure metric, not a claim to measure human comprehension. Binary assets, JSX, and other languages need dedicated adapters; keep them out of a prototype deployment rather than assuming meaningful analysis.

The inventory is explicit and must be reviewed. Unlisted local TypeScript and JSON imports are detected. An unrelated file outside the inventory is outside the gate's scope. Initialization proposes exclusions for dependencies, lockfiles, local caches, generated outputs, and nested projects; checks use the saved configuration. Documentation counts when included in the maintained scope. Formatting outside literals does not create TypeScript headroom. Source-symbol costs in explanations exclude some statement scaffolding; the authoritative repository total always comes from whole files.

### Optional control-flow nesting limit

A team can enforce a reviewed nesting limit independently of retained-token cost.
For example, add this optional setting inside `policy` in `bonsai.json`:

```json
"structural": { "metric": "control-depth-v1", "maxDepth": 4 }
```

There is no default structural limit. Four is an illustrative policy choice, not
a universal quality boundary. Existing configurations keep their behavior.
A complete measurement above the selected limit rejects; a missing or partial
required measurement is incomplete. With `--base`, the effective reviewed base
policy supplies this setting just like the code allowance.

The source-level metric starts each function, method, accessor, constructor,
and closure at zero. Nested conditionals, conditional expressions, loops,
`switch`, and catch branches add one. Direct else-if chains and equivalent
single-if else blocks remain at the same level; switch arms do not add another
level. Conditions and loop headers are within their enclosing decision.
Plain blocks, class indentation, try/finally wrappers, whitespace, and async
syntax add no depth by themselves. Parameter initializers belong to the function;
computed method names and decorators belong to their surrounding lexical region.
Code outside function-like bodies is measured as a module lexical region, without
claiming it executes during module loading. Logical operator chains are not a
separate control-depth increment.

JSON `snapshot.source.controlDepth` exposes the version, completeness, region
locations, maximum depth, and first deepest location. These are structural facts,
not runtime coverage or a proof that every statement is necessary. Splitting a
helper can reduce local depth without reducing retained cost; all files remain
fully charged. TypeScript syntax is measured before compiler desugaring.

The current metric requires a nonempty maintained TypeScript scope. Recognized
Python (including stubs), Rust, JavaScript, JSX, and TSX files leave diagnostics
partial; enabling the requirement then reports incomplete until their language
adapter supports the metric. Data files remain charged without blocking it.
Executable metadata, when supplied by an adapter, also prevents an unsupported
file from being claimed as measured. This is a bounded file-type and metadata
check, not universal detection of embedded executable code.

## Agent loop

```sh
bun run bonsai check --root /path/to/project --json
bun run bonsai explain src/orders.ts#placeOrder --root /path/to/project
```

Read the violations, simplify the actual candidate, preserve its required behavior, and rerun. `explain` returns the component's check ancestry and incoming/outgoing relationships with source references. It performs static analysis without executing handlers.

Explanation JSON adds `contractPaths` with one concrete dependency route per
obligation and subject, and `verificationSubjects` with test-to-subject reference
paths and inherited support paths. Registry roots are marked separately. These
are static associations, not evidence that supporting tests ran.
Human explanations show the same contract routes, registry attachment, and static
test-subject/support paths. `--limit` bounds each detail list; JSON stays complete
and plain columns remain stable. Inspection never runs handlers or supporting tests.

Exit codes are **0 pass**, **1 reject**, **2 incomplete or invalid input**. Both reject and incomplete block acceptance. JSON check output contains the decision, file costs, graph, obligations, evidence, and content fingerprint.

For a Git repository configured at its root:

```sh
bun run bonsai check --root /path/to/project --base origin/main --json
```

The base is read from an archive without running its code. Its `bonsai.json` supplies the candidate's rules and inventory by default, so changing the candidate's policy does not enlarge its allowance. Base reporting compares retained size and contract surface; it does not claim that the historical base passed verification. `--policy /trusted/bonsai.json` explicitly overrides this configuration. A trusted CI deployment must control that argument and the checker executable. `--base` requires `--root` to be the Git repository root; the nested checkout example uses standalone checks. Git comparisons accept a symlink to that root, including macOS temporary-directory aliases. Reports retain the selected root spelling, and explicit relative policy paths still resolve from the invocation directory.

## What the prototype establishes

- Top-level functions, classes, variables, and type declarations are separate components. Importing one function does not retain every declaration in its file.
- Contracted TypeScript handlers root dependencies through symbols, imports, aliases, and type references; native Python uses its bounded AST name-resolution and initialization graph.
- A unit test can inherit ancestry from retained production subjects. It cannot root another production subject or a dead dependency cycle.
- Tests are identified by `test/`, `tests/`, `.test.`, or `.spec.` paths. This is static subject association, **not evidence that the unit tests passed**.
- Verification runs in fresh subprocesses with a shared deadline, so stale module caches and nonterminating handlers cannot silently pass. Feedback time includes candidate collection and execution, excluding optional base analysis and final report formatting.
- Evidence is bound to the maintained content and effective configuration. Changes during verification, missing obligations, failed assertions, and mismatched evidence block acceptance.

Evidence reports require the `bonsai-evidence-v2` schema marker and validated
fact shapes. Candidate fingerprints also include presence and content of root
Bun, npm, Yarn, and pnpm lockfiles, even when those files are excluded from
retained cost. Versioned snapshots and matching checker/toolchain/Bun content
identities bind execution facts to their collector; older evidence must be
regenerated. This does not authenticate hostile execution or attest every
installed dependency.

Optional `runners` in `bonsai.json` require fresh Vitest JSON, Cucumber Messages,
or Stryker JSON reports in addition to product observations. Vitest coverage can
opt into `coverage.scope: "maintained-production"` to require per-file evidence
for the collected runtime-bearing production files and recompute floors over
that scope; aggregate-only configurations retain their existing behavior. Missing, failed,
skipped, stale, or insufficient results block the configured gate. Coverage and
mutation floors grant no allowance or ancestry. See [supporting verification](verification.md)
for exact supported formats, runtime requirements, limits, and configuration.

## Limits and next steps

This is a static ancestry approximation. Classes and function bodies are atomic; Bonsai does not yet prove necessity of individual methods or statements. References establish eligibility, not actual use or minimality. HTTP routes, queues, dependency injection, computed dispatch, general asset reads, and dynamically accessed module exports need adapters. Literal dynamic imports support statically selected named exports, including named destructuring within functions. General computed module paths and computed namespace selections remain incomplete; this is not comprehensive detection of dynamic behavior. Use straightforward named handlers for this release.

Bonsai's internal binding-loader adapter recognizes the exact collector pattern
that imports a validated project target. Before importing, it checks the selected
registry's inventory membership and the effective configuration/content fingerprint.
Its evidence includes a matching loading receipt; missing or mismatched receipts
block acceptance. The recorded boundary grants no ancestry to unrelated handlers
or exports. This adapter does not authorize arbitrary application runtime imports.
Fixed Bun/Node child entry points are supported as described below. The supported
checkout example is available through `bun run bonsai check --root examples/checkout`.

The TypeScript production backend uses the pinned tsrs TypeScript 7 checker. A separate
development oracle uses TypeScript 5.9; shared lexical parsing and graph rules
preserve Bonsai's supported accounting. The native adapter explicitly preserves
ambient type discovery and blocks known semantic gaps, including disabling the
default library through a source directive. This is not universal compiler
compatibility. See [native scope and commands](native-prototype.md) and
[performance measurements](https://github.com/jiggy/bonsai/blob/main/docs/performance.md).

### Reviewed Jig binding routes

The bounded Jig adapter follows a literal `jig run binding:<id>` launch with an
explicit project `cwd`, local `discover` roots, and a literal binding package to
its maintained `FLOW.ts` entrypoint and referenced child methods. Unrelated
packages and exports receive no ancestry from that route. `explain` remains
static and does not run Jig or application code.

Jig runs an approved snapshot. Before application import and after verification,
`check` uses read-only `jig inspect` results to require that the approved package,
settings, and complete package digest match the analyzed source and that approval
stays unchanged. Missing or stale approvals block acceptance under the existing
feedback deadline. Bonsai never approves changes itself. See the
[integration guide](https://github.com/jiggy/bonsai/blob/main/docs/integrations.md) for the supported launch/configuration
subset, qualified runtime versions, and execution limits.

### Literal text resources

A production or binding component can read a maintained text file through a named
`node:fs` `readFileSync` import, including a named alias:

```ts
import { readFileSync } from 'node:fs'

export function greeting() {
  return readFileSync(new URL('./message.txt', import.meta.url), 'utf8')
}
```

Include the resource in maintained inventory. The adapter follows only a direct,
unshadowed global `new URL(literal, import.meta.url)` and literal `'utf8'` or
`'utf-8'` encoding. It creates one `message.txt#<resource>` file-data component,
with a static reference from each read owner and the actual call location.
`explain` can trace that component without executing the reader. Reading source
as text does not retain any functions or exports in that source.

Supported suffixes are `.txt`, `.json`, `.sql`, `.md`, `.markdown`, `.html`,
`.htm`, `.css`, `.svg`, `.yaml`, `.yml`, `.toml`, `.ini`, `.xml`,
`.graphql`, `.gql`, `.csv`, `.tsv`, `.ts`, `.mts`, and `.cts`. Bytes must
be valid UTF-8 without binary control characters. Unknown formats and binary
assets need a separate metric. Missing, unmaintained, symlinked, or escaping
targets block analysis; search, fragments, encoded separators, and computed
module-relative URL selections are unsupported.

This is a bounded static dependency adapter. URL aliases, imported URL
constructors, namespace/default filesystem imports, asynchronous reads, and
ordinary runtime input paths are outside its claim. Test fixture ownership is
also outside this slice: test-only reads add no resource component or production
ancestry. Every maintained file still counts once at full cost. A dormant reader
cannot justify a resource; after deleting its last recognized reader, the file
remains fully charged but has no automatic orphan-resource finding.

### Fixed child entry points

A contracted handler can launch a maintained TypeScript entry point through named
`node:child_process` imports. For example:

```ts
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('./worker.ts', import.meta.url))
export function runWorker() {
  const result = spawnSync(process.execPath, [entry], { encoding: 'utf8' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(result.stderr)
  return JSON.parse(result.stdout)
}
```

Include `worker.ts` in maintained inventory. `spawn`, `spawnSync`, `execFile`, and
`execFileSync` recognize this runtime/path form. `fork` also accepts a direct
`new URL('./worker.ts', import.meta.url)` with an optional literal argument array.
Pass an explicit argument array before `fork` options.
Named aliases and `const { fork } = await import('node:child_process')` work too.
Explicit options must be a literal object, with no shell or runtime override;
`fork` permits an empty `execArgv`. These are static connections, not runtime coverage.

The launch retains executable top-level statements and immediately effectful
initializers, then follows their references. It does not retain every export.
Class definition effects in the selected child entry count too: static blocks,
effectful static fields, computed member names, heritage evaluation, and decorators.
Dormant methods, constructors, and instance field initializers do not create
startup ancestry; a retained class still counts as one atomic component.
Unused functions and inert exports remain unrooted, and every file still consumes
its full retained cost. Tests can inherit subjects through test helpers, but never
root production code. `explain` shows these relationships without starting children.

Computed paths, cwd-relative strings, mutable URL aliases, wrappers around launch
APIs, and shell-selected commands receive no entry-point relationship. A recognized
local target outside inventory or in an unsupported language blocks verification.
Runtime imports and re-exports connect their effectful maintained module startup without retaining every export. Explicit type imports and imports used only in type syntax do not activate startup. Cycles are deduplicated; these static relationships do not claim execution coverage or ESM evaluation order. Computed imports and resource reads beyond the literal UTF-8 adapter still need concrete adapters.

The worker executes project code with the developer's privileges. The private JavaScript evidence channel, timeout, and module-cache separation do not sandbox OS privileges, filesystem access, or native debuggers. Run untrusted candidates in an external sandbox. The fingerprint is a content identity for this prototype, not a complete supply-chain or execution-environment attestation.

Configured supporting-runner evidence and explicit coverage/mutation floors are
implemented for the formats documented above. The optional control-depth guard is the first concrete structural quality rule; broader structural requirements, execution-aware
fixture ownership, trusted checker distribution, authoritative merge-candidate
enforcement, and branch protection remain unfinished. The repository's CI checks
the implementation, its executable product contracts, its example, and explicit
release smoke tests; it is not the trusted admission system described in the
design. See [the design](https://github.com/jiggy/bonsai/blob/main/docs/design.md) and [the implementation roadmap](https://github.com/jiggy/bonsai/blob/main/docs/roadmap.md).

Module initialization supports Bun's default import elision. When a load depends
on import preservation, preserved or inherited configurations, legacy import flags,
emitted decorator metadata, and Bun tsconfig overrides remain incomplete. The
candidate's nearest configuration alone does not establish the evidence worker's
import mode. Explicit type imports remain erased; bare imports and runtime-used
bindings establish loads independently of elision. Shared module startup nodes
carry no extra token cost: complete maintained files are still charged.


