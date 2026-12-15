# Using Bonsai

Use the [adoption guide](adoption.md) for your first project, the [CLI reference](cli.md) for flags, and the [GitHub Action guide](github-action.md) for pull requests.

- [Read a check result](#read-a-check-result)
- [Set the code budget](#set-the-constraint)
- [Connect your examples to code](#describe-behavior-once)
- [Check which projects Bonsai supports](#limits-and-next-steps)

## Commands

| Command | Purpose |
| --- | --- |
| `bonsai init` | Create local configuration and any missing contract starters |
| `bonsai check` | Check required behavior, ancestry, and retained size |
| `bonsai explain <target>` | Show ancestry and relationships without running handlers |
| `bonsai explain objective <id>` | Look up current commitments and earlier experiments by their shared outcome |
| `bonsai explain --scope-plan <isolated\|serial> --intent-base <revision>` | Compare the exact scenario plan with the reviewed base |
| `bonsai impact <commitment>` | Preview withdrawal, including declared dependents, rollout flag references, and shared behavior |
| `bonsai config show` | Inspect effective configuration and its origin |
| `bonsai history <report-or-checkpoint>...` | Save observed accounting and compare a proposed policy |
| `bonsai completion <shell>` | Generate bash, zsh, fish, or PowerShell completions |
| `bonsai help [command]` | Show help, or capabilities with `--json` |
| `bonsai version` | Show the installed version |

See the [generated CLI reference](cli.md) for every flag, default, and example.
Root and command help support `-h` (concise), `--help` (complete), and `--json`.
`--help` skips project work; output modes still validate so conflicting formats
produce an error instead of silently selecting one.

Terminals default to human output. Pipes default to headerless tab-separated
records. Machine data goes to stdout. Progress and diagnostics go to stderr.
Use `--json` for the complete stable report and `--pretty` to indent it in a pipe.
See [check results](#read-a-check-result) for stream, detail, and quiet behavior.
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
output. An incomplete report labels its budget quantities as provisional and
shows the recorded blocker beside the next action. A size-only rejection leads
to the retained inventory for review. The HTML uses the same decision and
collected facts; it does not run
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

[Timing](#measure-check-duration)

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
The initial budget uses the [policy defaults](#set-the-constraint); calibrate it against the first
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
`config show --json` includes each value's origin. Human and plain output render
structured policy settings as compact JSON. Project configuration stays in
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

TypeScript projects can declare literal method and path actions with `httpRoutes`
in the effective configuration. The route file, method, and maintained action
bridge must agree. [File-based HTTP routes](https://github.com/jiggy/bonsai/blob/main/docs/integrations.md#connect-a-literal-file-based-http-route)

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

The verifier evaluates assertions without importing handlers. JavaScript
handlers get a separate heap and private native port without a verifier IPC
descriptor or open bootstrap input. Only the subprocess main runtime holds
the signing key and writes the authenticated result after the candidate stops.
Selected values must be transferable. Candidate IPC, public parent-port messages,
and heap inspection cannot replace evidence.
[Application and verifier boundary](https://github.com/jiggy/bonsai/blob/main/docs/design.md#application-and-verifier-boundary)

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
assertion details, and provisional ancestry and overrides `--quiet`.
`--limit N` bounds human check and explanation entries (default 20).
`--limit 0` requests every entry. `--quiet` suppresses ordinary human results,
metrics, progress, and retry hints. Errors, repairs, and explicit JSON/plain
output remain available. Machine records retain every entry.

The human **Product review** section groups findings by commitment so each
commitment uses one entry under `--limit`. It shows the UTC assessment date
and selects open decisions ahead of pending details and established experiment
history. The offline report shows established findings under **Experiment history**,
with their recorded evidence, limitations, and guardrails. Commitments with the same
declared objective appear together under its outcome and metric reference.
The group includes pending experiments, with recorded inconclusive evidence
and any limits. Its next command looks up current commitments and past experiments
for that objective. Check JSON includes the complete advisory `productReview`
projection whenever effective intent is configured, independently of `--limit`.
For experimental commitments, an optional `bet.guardrail` shows an operational
status, summary, and source alongside the product finding. A breach or
inconclusive guardrail prompts a review before the maintainer decides what to
keep, even when the product hypothesis is supported. Bonsai reads the finding
from effective intent for this advisory and uses executable verification and
configured policy for gate acceptance.

An unknown objective ID appears as a review advisory. A
retiring commitment shows its recorded obligation and migration plan alongside
a command to preview withdrawal. Treat these entries as review prompts while
the executable plan governs acceptance.

Run `bonsai explain objective pickup-completion` before proposing a related
trial. Bonsai reads the effective intent, including `--intent-base` or
`--policy` when supplied. It shows established and retired commitments that
have a recorded experiment for that objective, ordered by commitment ID.
Each entry shows the lifecycle state, hypothesis, review condition, and any
recorded finding, source, and limitations. Evidence references point to the
decision record, where the maintainer's reasons and the original measurements
belong. The lookup works after the trial's code, contracts, and flag are gone.

The lookup reads configuration without analyzing source, running scenarios, or
fetching evidence. An objective with no linked records returns empty history
and exits 0. An unknown objective exits 4 and points to the effective
configuration. Human output obeys `--limit`.
Human and JSON output include any saved operational guardrail with its status,
summary, and source. JSON returns the objective, complete `experiments` array,
and `linkedCommitments` when current experimental or retiring commitments exist.
Plain output uses
`objective` records with ID, outcome, and metric, then `experiment` records
with ID, state, title, hypothesis, review, evidence status, source, and
limitations. Text columns use JSON string escaping within each tab-separated
record.

Use `bonsai explain --scope-plan isolated --intent-base origin/main --json`
to inspect the exact compiled scenario change. Choose `serial` for the
`check --serial` profile. The command analyzes current source and compiles the
base's historical contracts from Git without running handlers or writing a
report. It exits 2 for incomplete inputs and exits 0 after a complete comparison,
including when it finds changes. The JSON includes before and after fingerprints,
removed and added occurrences with their ordered steps, and serial order
changes. Use the existing protected review to authorize an update to the plan.

The withdrawal preview shows any recorded migration plan alongside the
active obligation. It lists live commitments whose `bet.dependsOn` directly
names the target, using the effective policy. These declarations are separate
from the shared contract ancestry shown in the preview. JSON includes
`dependentCommitments` with each ID and state. Plain output uses
`dependent-commitment` records with the ID and state in separate columns.

When the reviewed commitment has a `bet.flag` key or URL, the preview shows that
reference and other live commitments that declare the same exact value in the
effective intent. These are authored declarations. Check actual flag usage
and change exposure through the existing release tools.

JSON includes `rolloutFlag.reference` and `rolloutFlag.otherCommitments`, with ID
and state for each match. Plain output adds `rollout-flag` with the reference
and `rollout-flag-commitment` records with ID and state. The human list honors
`--limit`. Commitments without a flag reference omit these details.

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

During incomplete analysis, treat potential overage as provisional arithmetic
under the [selected budget](#set-the-constraint). Contract surface counts unique
action–observation pairs, and required checks include every concrete observation.

`Rejected` means the gate found failed requirements such as assertions, ancestry,
or budget. `Pass` means all required evidence and policy conditions passed. Raising
the budget cannot resolve unbound handlers or unsupported analysis.
[Diagnose a size rejection](#diagnose-a-size-rejection)

### Measure check duration

Human check summaries include elapsed time. Use `--verbose` for phase durations
and the measured feedback window against its configured limit:

```sh
bonsai check --verbose
bonsai check --json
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
delivery, and cleanup are outside that reported total. The command deadline
still covers HTML projection, serialization, delivery, and the path hint.
`timing.feedback` reports candidate collection and verification against
`limitMs`, up to the policy boundary before the final integrity check. Timing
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

`bootstrap` is the base amount. It stays flat through `bootstrapSurface`, a
threshold in unique action–observation pairs. Above that threshold, each doubling
adds `perDoubling`, up to the `hardLimit` cap. The three allowance coefficients
use raw tokens or reviewed weighted units. `maxFeedbackMs` limits check feedback
in milliseconds.

The initializer's 20,000-token bootstrap is a draft default. The inventory
charges each maintained file once, including shared and unrooted material.
TypeScript counting includes comments and charges literal payload in four-byte blocks.
[Python](#native-python-projects) has its own versioned metric. Other text uses
Unicode word and punctuation tokens. This deterministic measure tracks retained
size. Choose a deployment scope with supported accounting.

Review the explicit inventory. Bonsai detects unlisted local TypeScript and JSON
imports. Unrelated files outside scope remain outside the gate. Formatting
outside literals does not create TypeScript headroom. Explanations can omit
statement scaffolding from symbol costs, while whole files supply the gate total.
[Saved scope](#configuration-and-environment)

For TypeScript, `bindings` can point to a shared registry outside the
`maintained` paths. It must be a regular, non-excluded project file containing
only local imports and a literal `export const actions = { ... }` that refers
to maintained handlers. Bonsai analyzes and fingerprints it as a verification
input with zero retained tokens. Include bindings with executable setup or
other declarations in `maintained`. Python and Rust bindings require inventory
membership.

### Review retained cost

`maintained` and `exclude` define the governed project scope. A complete check
covers that configured inventory. A repository or npm package can also contain
independently maintained demonstrations, releases, or other deliverables.
Document their boundaries in the project. Account for an example in its actual
implementation or required verification role when the project depends on it.

Checks always report raw lexical tokens. Projects can separately review a
`policy.retainedCost` profile to use weighted cost units for the same global
allowance. This example shows the syntax with illustrative weights:

```json
{
  "model": "weighted-v1",
  "weights": { "instructions": 1500, "content": 250 },
  "copies": { "guide-copy.md": "guide.md" }
}
```

Weights are thousandths of a cost unit per token. Implementation, executable
verification, contracts, configuration, CSS, and unclassified files use 1000.
Recognized governing files such as `AGENTS.md` and `SKILL.md` use the reviewed
instruction weight above 1000. Markdown and recognized static media use a
content weight from 1 to 999. Executable files take the implementation role
regardless of their name. The inventory lists governing instruction files and
their containing scopes. This describes placement, since actual loading depends
on the agent and task. Add the weighted amounts and round up once.

A reviewed `copies` entry covers a byte-identical, maintained Markdown copy.
Both paths remain in inventory and fingerprints. The canonical source must
carry the authored charge. The checker verifies direct byte identity and blocks
acceptance on a mismatched copy. Generated files with their own content,
including link-rewritten references, carry their ordinary charge. Instruction
files and copy chains are ineligible.

`weighted-v2` uses protected exact Markdown paths in `roles.instructions`
and `roles.content`. Declare a governing document such as `docs/design.md`
under `instructions` when the project requires maintainers to follow it.
A governing document with a custom name must meet the passive Markdown
check. Bonsai requires a Markdown heading, valid UTF-8 text, and no executable
mode, shebang, raw HTML, or JavaScript URL. Each path belongs to at most one
role. Executable files, code-owned resources, known verification inputs,
proof files, and undeclared material stay at full weight. Copies require
eligible declared content and the same direct-byte proof.

`weighted-v3` automatically charges eligible `AGENTS.md`, `SKILL.md`,
`CLAUDE.md`, and `GEMINI.md` at the instruction weight and records their
scope. Use the same exact-path declarations for custom governing documents
and passive content. An exact `.woff2.base64.txt` declaration under
`roles.content` can price an embedded font as passive content, including when
executable code depends on it. Bun 1.4.4 or newer must verify canonical base64
and the supported single-font CFF WOFF2 structure. The file remains in
inventory, ancestry, and evidence. An invalid declaration makes the result
incomplete. Executable files and required verification inputs retain their
full charge.

For weighted checks, `decision.retained` remains raw tokens and
`decision.retainedCost.units` is the weighted total. `decision.allowanceUnit`
identifies the unit of the ceiling and required reduction. Plain checks append
a tagged `retained-cost` row for a weighted policy. Check JSON includes the
evaluator's `decision.retainedMeasurement` when available. It records the
model, raw totals, per-file roles and charges in thousandths, and canonical
digest for each verified copy. Per-file graphs stay in raw tokens. The Git
base or an explicit reviewed policy supplies the active profile.

### Diagnose a size rejection

Compare the retained charge with the evaluated ceiling. In JSON,
`decision.requiredReduction` is the gap in the allowance unit. Use the offline
report's retained inventory or `decision.retainedMeasurement` to find the
largest charges, then use `bonsai explain <file>` to see which obligations
depend on the files you could simplify or remove. Recheck under the same rules
and compare changes in retained charge, surface, and ceiling.
[Decide what to do about exceptional cost](agent-workflow.md#decide-what-to-do-about-exceptional-cost)

### Save checkpoints and compare a policy

Save actual reports at meaningful points such as accepted revisions, releases,
and scope or policy decisions. Archive compact checkpoints in an existing
maintainer-controlled location that outlives temporary CI artifacts:

```sh
bonsai check --no-report --json > root-check.json
bonsai history root-check.json --revision "$REVISION" --json > checkpoint.json
bonsai history baseline.json checkpoint.json --policy proposed-bonsai.json --json
bonsai history baseline.json checkpoint.json --budget proposed-budget.json --json
```

Use `--revision` when the report already has a known association with that full
Git commit. If the report already records its revision, history uses it and
rejects a conflicting `--revision`. The checkpoint stores a SHA-256 digest of
the exact report bytes and carries the measured fingerprint, Git tree, immutable
policy reference, and UTC observation time when recorded. It also records scope
and policy identities, lexical and classification versions, raw role totals,
copy evidence, observed verdict, authorization surface, feedback, and
verification completeness. Missing provenance in older reports stays unknown.
Store the actual report separately when deeper investigation may be useful.

Replay uses the supplied checkpoints in order. With `--policy`, full-config
replay requires matching non-budget configuration. With `--budget`, replay
uses the four ceiling coefficients and optional `retainedCost` against each
record's own measured surface and inventory. Pick one replay input. History
reports projected budget fit beside the observed verdict. Acquire a fresh
measurement when reported facts are missing or the fixed rules differ. Older
reports still provide the observed verdict even if they lack replay inputs.
An archived reclassification supplies the missing inventory only after its
archived bytes and lexical counts match the original report.
Compare cost changes on compatible measurements and distinguish changes in surface, allowance,
weighting, and actual inventory. Use representative checkpoints to propose
tighter or looser limits through the existing protected policy review.
[Retained history](https://github.com/jiggy/bonsai/blob/main/docs/retained-history.md)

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

## Inspect ancestry and compare changes

```sh
bonsai check --root /path/to/project --json
bonsai explain src/orders.ts#placeOrder --root /path/to/project
```

Read the violations, simplify the actual candidate, preserve its required behavior, and rerun. `explain` returns the component's check ancestry and incoming/outgoing relationships with source references. It performs static analysis without executing handlers.

Explanation JSON adds `contractPaths` with one concrete dependency route per
obligation and subject, and `verificationSubjects` with test-to-subject reference
paths and inherited support paths. Registry roots are marked separately. These
are static associations, not evidence that supporting tests ran.
Human explanations show the same contract routes, registry attachment, and static
test-subject/support paths. `--limit` bounds each detail list; JSON stays complete
and plain columns remain stable. Inspection never runs handlers or supporting tests.

For a Git repository configured at its root:

```sh
bonsai check --root /path/to/project --base origin/main --json
```

The base is read from an archive without running its code. Its `bonsai.json` supplies the candidate's rules and inventory by default, so changing the candidate's policy does not enlarge its allowance. Base reporting compares retained size and contract surface; it does not claim that the historical base passed verification. `--policy /trusted/bonsai.json` explicitly overrides this configuration. A trusted CI deployment must control that argument and the checker executable. `--base` requires `--root` to be the Git repository root; the nested checkout example uses standalone checks. Git comparisons accept a symlink to that root, including macOS temporary-directory aliases. Reports retain the selected root spelling, and explicit relative policy paths still resolve from the invocation directory.

## What the prototype establishes

- Top-level functions, classes, variables, and type declarations are separate components. Importing one function does not retain every declaration in its file.
- Contracted TypeScript handlers root dependencies through symbols, imports, aliases, and type references; native Python uses its bounded AST name-resolution and initialization graph.
- A unit test can inherit ancestry from retained production subjects. It cannot root another production subject or a dead dependency cycle.
- Tests are identified by `test/`, `tests/`, `.test.`, or `.spec.` paths. This is static subject association, **not evidence that the unit tests passed**.
- Verification runs in fresh subprocesses with a shared deadline, so stale module caches and nonterminating handlers cannot silently pass. Feedback time includes candidate collection and execution, excluding optional base analysis and final report formatting.
- Evidence is bound to the maintained content and effective configuration. Changes during verification, missing obligations, failed assertions, and mismatched evidence block acceptance.

The verification reference covers [execution identity](verification.md#versioned-facts),
required supporting reports and floors, and
[optional production-file coverage](verification.md#require-maintained-production-file-scope).

## Limits and next steps

This is a static ancestry approximation. Classes and function bodies are atomic.
References establish eligibility. Runtime use and necessity require other
evidence. The file-based HTTP adapter checks a declared route's handler
connection. Framework dispatch, rendered behavior, queues, dependency injection,
general asset reads, and dynamically accessed exports need separate support.
Literal dynamic imports support statically selected named exports, including
named destructuring within functions. General computed module paths and computed
namespace selections remain incomplete within the collector's detection boundary.
Binary assets require a supported resource boundary. TypeScript JSX uses the
configured project mode below.
[File-based HTTP routes](https://github.com/jiggy/bonsai/blob/main/docs/integrations.md#connect-a-literal-file-based-http-route)

Bonsai's internal binding-loader adapter recognizes the exact collector pattern
that imports a validated project target. Before importing, it checks the selected
registry path and the effective configuration/content fingerprint.
Its evidence includes a matching loading receipt; missing or mismatched receipts
block acceptance. The recorded boundary grants no ancestry to unrelated handlers
or exports. This adapter does not authorize arbitrary application runtime imports.
See [fixed Bun/Node child entry points](#fixed-child-entry-points) for the supported launch patterns.

The TypeScript production backend uses the pinned tsrs TypeScript 7 checker. A separate
development oracle uses TypeScript 5.9; shared lexical parsing and graph rules
preserve Bonsai's supported accounting. The native adapter explicitly preserves
ambient type discovery and blocks known semantic gaps, including disabling the
default library through a source directive. This is not universal compiler
compatibility. See [native scope and commands](native-prototype.md) and
[performance measurements](https://github.com/jiggy/bonsai/blob/main/docs/performance.md).

### TypeScript projects and TSX

When a Bun application uses TypeScript configurations for separate parts of
the same product, list the configs in `bonsai.json` and select the config whose
directory runs the action registry.

```json
{
  "typescript": {
    "projects": ["app/tsconfig.json", "jobs/tsconfig.json"],
    "runtime": "app/tsconfig.json"
  }
}
```

Keep the existing `maintained` paths and global policy. Each maintained
TypeScript file needs one configured project owner. The action registry can
sit outside those projects. Shared imports can appear in more than one view
when their resolutions agree. Bonsai collects one graph and counts shared
files once. The selected `tsconfig.json` determines the Bun worker directory.
The fingerprint covers local config inheritance, package manifests, and
dependency lockfiles in configured projects, including files outside the
retained inventory. Run any project-owned config generation first.

Automatic JSX (`react-jsx`) can use an installed JSX runtime. Conflicting
owners, divergent local imports, custom export conditions, and copied local
packages without source provenance leave the check incomplete. Include
required local source and declarations in the maintained inventory. The
optional structural and scoped runtime-coverage checks still have their
documented limits. Use product observations and a supporting runner for the
actual browser or device interaction.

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
