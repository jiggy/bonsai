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

The [generated CLI reference](cli.md) lists flags, defaults, and examples.
Root and command help support `-h` (concise), `--help` (complete), and `--json`.
`--help` skips project work and still rejects conflicting output modes.
Terminals default to human output and pipes to headerless tab-separated records.
Machine data goes to stdout. Progress and diagnostics go to stderr.
`--json` returns the complete stable report. Add `--pretty` for indentation in a
pipe. [Check results](#read-a-check-result)

File targets accept project-relative paths (including `./`) and absolute paths.
Recovery commands preserve the effective root, base, policy, and explicit engine.

### Save an offline check report

Every evaluated `bonsai check` saves `.bonsai/report.html` alongside the normal
terminal, JSON, or plain result. Choose either `--report PATH` for a different
destination or `--no-report` to skip the file, including on read-only projects.
Paths resolve against `--root`. Human path hints go to stderr unless `--quiet`.
The HTML embeds its fonts and interactions for offline inspection of file cost
versus specification reach, nested inventory, mixed files with unlinked
components, specification footprints, effective settings, bindings, and verification.

An evaluated rejection or incomplete check still saves the report. Earlier setup
errors use ordinary error output. An incomplete report labels budget figures
provisional and pairs the recorded blocker with the next action. A size-only
rejection leads to the retained inventory. The HTML projects the recorded
decision without rerunning handlers or analysis, inferring runtime coverage, or
adding allowance. Missing or mismatched evidence stays unavailable. Partial source,
supporting runner, and structural facts stay explicit and separate from ancestry
and retained cost.

The destination and its temporary sibling must lie outside the effective
maintained inventory or match saved exclusions. Bonsai refuses source, policy,
lockfile, and symlink destinations before running handlers. The initializer
excludes `.bonsai`. If an older configuration maintains it, choose an already
excluded destination or use `--no-report`. Saving a report never changes scope.
The command deadline covers rendering and atomic delivery. Candidate feedback
ends earlier. A failed or interrupted write preserves the previous complete file
and any rejection or incomplete exit status. Failed delivery after a pass exits
with a runtime or permission error.

[Timing](#measure-check-duration)

### Start using Bonsai in a project

Run `bonsai init` in your project or `bonsai init --root path/to/project` to
create `bonsai.json` with a detected inventory and initial policy. Missing
configuration also suggests this command. Initialization preserves existing
configuration and application files and runs no handlers or package scripts.

It reuses existing `.feature` files and the first root binding in this order:
`bindings.ts`, `bonsai.bindings.ts`, `bindings.py`, `bonsai_bindings.py`.
A missing registry starts empty in `bonsai_bindings.py` for Python-only
discovery or `bonsai.bindings.ts` otherwise. A project without specifications starts
with a commented scenario in `features/bonsai.feature`. Connect real named
handlers and uncomment or adapt the scenarios to check their observable
results. The starters alone earn no allowance and cannot pass.

Discovery honors root and nested `.gitignore` files, including negations, and
skips VCS metadata, dependencies, build/cache outputs, `.direnv`, lockfiles, and
symlinks by default. A nested `bonsai.json` keeps that project's inventory and
contracts separate. The result lists skipped paths. Saved Gitignore-style
`exclude` rules filter ignored and generated files as maintained directories
grow. An excluded required binding or starter path blocks initialization before
any writes. `init --json` lists created paths, detected settings, exclusions,
and next steps.

Use `bonsai config show` to review scope, especially after adding top-level
paths. Run `bonsai check` after connecting the behavior and calibrate the
[policy defaults](#set-the-constraint) against that baseline.
To regenerate an older setup, back up its configuration in excluded `.bonsai`.

```sh
mkdir -p .bonsai
mv bonsai.json .bonsai/bonsai.before-ignore-fix.json
bonsai init
```

Compare any calibrated policy with the backup before adopting the new configuration.

### Configuration and environment

`--root`, `--base`, and `--policy` override `BONSAI_ROOT`, `BONSAI_BASE`, and
`BONSAI_POLICY`, respectively. Root defaults to the current directory. Base and
policy overrides default to unset. Empty environment overrides are errors.
`config show --json` includes each value's origin. Human and plain output show
structured policy as compact JSON. `bonsai.json` accepts JSON comments. Bonsai
has no user/system configuration files, persistent CLI state, telemetry,
external network calls, or automatic updates.

With `--base`, the base revision supplies policy and inventory unless the flag
or environment supplies an explicit policy override. Control both overrides
in trusted CI. CLI timeouts cannot increase the project's feedback budget.
Checks apply the effective saved `exclude` patterns, including the base's when
selected. Candidate `.gitignore` changes and new project boundaries cannot
narrow that inventory. Without `exclude`, checks measure every file under the
declared maintained paths.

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

`bonsai check` defaults to concurrent scenarios, with one worker per available
CPU (`availableParallelism()`) up to the scenario count. Each scenario gets a
fresh subprocess even on one CPU. Steps execute in order within a scenario,
and results follow contract order. Use `--serial` for dependent scenarios or
shared external resources that cannot support concurrent access.

```sh
bonsai check --serial --verbose
```

Serial mode shares application modules in one fresh subprocess and executes
scenarios in contract order. Concurrent processes still share files, databases,
and services. Keep independent scenarios from interfering through them.

Select the execution mode on the command line and remove any legacy
`verification` block from `bonsai.json`. Evidence must match the profile in
`snapshot.verification`, which also reports worker count. All observations
remain required under one feedback deadline, including worker startup and
cleanup. Each lane can reuse lexical initialization for nested checks. Each
analysis creates a fresh native compiler process and program.

The verifier evaluates assertions outside the application. JavaScript handlers
transfer selected values over a private native port from a separate heap. They
have no verifier IPC descriptor or open bootstrap input. The subprocess main
runtime alone holds the key and authenticates the result after the candidate stops.
Candidate IPC, public parent-port messages, and heap inspection cannot supply evidence.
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

`Incomplete` means setup, analysis, or required evidence is missing. Fix blockers
before acting on provisional ancestry or budget findings under the
[selected budget](#set-the-constraint). The report labels skipped verification
`not run` separately from failed assertions. `Rejected` means a requirement failed,
such as assertions, ancestry,
or budget. `Pass` requires all evidence and policy conditions. Raising the budget
cannot repair unbound handlers or unsupported analysis.
[Diagnose a size rejection](#diagnose-a-size-rejection)

Human rejected and incomplete check reports go to stderr; successful reports go
to stdout. Blocking alerts use red `✗` indicators and readable alert text, incomplete
and provisional states use amber `△`, important values stay primary, and gray is
reserved for structure. These meanings survive wrapping and remain explicit with
`--no-color` or ASCII output. JSON and plain records keep their stdout schemas and
contain no ANSI styling.

Human findings group by cause and file. `--verbose` overrides `--quiet` and adds
source expressions, assertion details, and grouped provisional ancestry. `--limit N`
bounds human check and explanation entries (default 20). `--limit 0` shows all entries.
`--quiet` hides ordinary human results, metrics, progress, and retry hints. Errors,
repairs, and explicit JSON or plain output remain available. Machine records stay complete.

The advisory **Product review** comes from effective intent. It shows the UTC
assessment date and uses one entry per commitment under `--limit`, prioritizing
open decisions before pending details and history. Shared objectives group
commitments by outcome and metric, including pending experiments with any
inconclusive evidence and limitations. The suggested lookup finds related
current commitments and past experiments. The offline **Experiment history**
includes established findings with evidence, limitations, and guardrails.
With effective intent, check JSON includes the complete `productReview`.

An experimental commitment's optional `bet.guardrail` shows operational status,
summary, and source beside the product finding. Review breaches and inconclusive
guardrails even when the hypothesis is supported. Unknown objectives prompt
review. Retiring commitments show the
obligation, migration plan, and withdrawal command. Executable verification
and configured policy govern acceptance.

Before proposing a related trial, run `bonsai explain objective pickup-completion`.
The lookup reads effective intent, including `--intent-base` or `--policy`,
without source analysis, scenario execution, or evidence retrieval. It orders
established and retired commitments with saved experiments by ID. Their state,
hypothesis, review condition, and recorded finding, source, and limitations
remain visible after the trial's code, contracts, and flag are gone. Keep reasons
and original measurements in the linked decision record.

An objective with no linked records returns empty history and exits 0. An
unknown objective exits 4 and points to the effective configuration. Human
output obeys `--limit`. Human and JSON output include saved guardrail status,
summary, and source. JSON returns the objective, complete `experiments`, and
`linkedCommitments` for current experimental or retiring commitments. Plain
output uses `objective` records with ID, outcome, and metric, then `experiment`
records with ID, state, title, hypothesis, review, evidence status, source, and
limitations. Tab-separated text columns use JSON string escaping.

Use `bonsai explain --scope-plan isolated --intent-base origin/main --json`
to inspect the exact compiled scenario change. Choose `serial` for the
`check --serial` profile. The command analyzes current source and compiles the
base's historical contracts from Git without running handlers or writing a
report. It exits 2 for incomplete inputs and exits 0 after a complete comparison,
including when it finds changes. The JSON includes before and after fingerprints,
removed and added occurrences with their ordered steps, and serial order
changes. Use the existing protected review to authorize an update to the plan.

The withdrawal preview shows the active obligation with any recorded migration
plan. It lists live commitments whose effective `bet.dependsOn` directly names
the target, separately from shared contract ancestry. JSON returns their IDs and
states in `dependentCommitments`. Plain `dependent-commitment` records put them
in separate columns.

If the target declares a `bet.flag` key or URL, the preview shows it and other
live commitments declaring the same exact value in effective intent. JSON uses
`rolloutFlag.reference` and `rolloutFlag.otherCommitments`. Plain output uses
`rollout-flag` for the reference and `rollout-flag-commitment` for matches. Each
match includes ID and state. The human list honors `--limit`. Use existing
release tools to check actual flag usage and exposure.

When several assertions fail on one returned response, the human report shows
that response once for the affected call. This exposes a nested command's error
alongside the failed requirements. Its diagnostic preview is limited to 2 KiB
and marks truncation; verbose output retains individual assertion failures.
An expected application error response can still satisfy its contract.

Each blocker shows its impact and repair. An unfinished starter identifies its
`.feature` path, explains why comments never run, and points out the empty action
registry. Untraceable runtime imports show the exact file, line, and expression.
Fix the cause and rerun the
suggested `check` command. Surface counts unique action–observation pairs.
Verification still requires every concrete observation.

### Measure check duration

Human check summaries include elapsed time. Use `--verbose` for phase durations
and the measured feedback window against its configured limit:

```sh
bonsai check --verbose
bonsai check --json
```

JSON `timing` records elapsed wall milliseconds and named `stages`, including
base and candidate analysis. `snapshot.timing` covers the candidate alone.
Stages are `completed`, `interrupted`, or `skipped` (`elapsedMs: null`). A feedback
timeout preserves partial timings even without complete evidence. JSON setup and
`--timeout` errors include available timing on stderr.

Source stages include retained-size measurement, compiler setup, type checking,
and dependency graph timing. Rust adds worker overhead.
[Performance research and measurements](https://github.com/jiggy/bonsai/blob/main/docs/performance.md)

Command elapsed time spans runtime clock origin through console report
preparation, including startup, configuration, base work when selected,
candidate collection and verification, and policy evaluation. Final serialization,
delivery, and cleanup fall outside this total. The command deadline still covers
HTML projection, serialization, delivery, and the path hint. `timing.feedback`
measures candidate collection and verification against `limitMs` up to the
policy boundary before final integrity. Timing changes neither deadline nor verdict.

`--quiet` hides human metrics. Explicit JSON keeps them, and plain output keeps
its eight tab-separated columns.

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

`explain` shows check ancestry and incoming and outgoing relationships with
source references. JSON `contractPaths` gives one concrete route per obligation
and subject. `verificationSubjects` gives test-to-subject and inherited support
paths. Human explanations show the same routes and distinguish registry
attachments. `--limit` bounds each human detail list. JSON stays complete and
plain columns stay stable. These static associations require no handler or
supporting-test execution.

For a Git repository configured at its root:

```sh
bonsai check --root /path/to/project --base origin/main --json
```

Bonsai reads the base archive without executing it or establishing a historical
pass. It compares retained size and surface using the base's rules and inventory
by default. Candidate policy edits cannot enlarge the allowance.
`--policy /trusted/bonsai.json` overrides the base configuration. Trusted CI must
control the override and checker executable. With `--base`, `--root` must select
the Git repository root, including through a symlink such as a macOS temporary
directory alias. The nested checkout example uses standalone checks. Reports
keep the selected root spelling. Relative explicit policy paths resolve from
the invocation directory.

## What the prototype establishes

- Top-level functions, classes, variables, and type declarations are separate components. TypeScript overload signatures share the component of their implementation. An object or array binding pattern keeps its initializer and bound names in one component. Importing one function does not retain every declaration in its file.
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

Use the optional `typescript.generatedDeclarations` array for project-relative
paths such as `app/generated/types`. Generate those files before running Bonsai.
Bonsai fingerprints `.d.ts`, `.d.mts`, and `.d.cts` files at those paths,
including outside `maintained`.
Only those declaration files qualify as additional compiler inputs. A runtime
import that resolves to a local declaration leaves the check incomplete.
Authored declarations belong in `maintained`, where they still count in full.
References to import bindings from authored ambient modules, such as
`declare module '*?raw'`, establish structural ancestry for the declaration.

Automatic JSX (`react-jsx`) can use an installed JSX runtime. Conflicting
owners, divergent local imports, and custom runtime resolution options leave
the check incomplete. Keep required local source in the maintained inventory.
The optional structural and scoped runtime-coverage checks still have their
documented limits.

For a directory `file:` dependency that exports maintained TypeScript ES
modules, Bonsai compares Bun's selected installed files with the maintained
sources and follows their static imports. The maintained files carry the
charge once. A stale copy, differing dependency resolution, or unsupported
package boundary leaves the check incomplete. Refresh dependencies and rerun
Bonsai after changing the package. This covers direct Bun execution. Use
product observations and a supporting runner for browser or device interaction.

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
