# CLI reference

Bonsai 0.0.0-alpha.2. Generated with `bonsai help --markdown`.

## init

```text
Initialize local configuration and starter contracts

USAGE
  bonsai init [flags]

Creates bonsai.json and missing starter bindings and a feature without overwriting files or running handlers. Replace the starter behavior with contracts for real handlers.

EXAMPLES
  $ bonsai init
  $ bonsai init --root packages/checkout
  $ bonsai init --root packages/checkout --json

OPTIONS
  -r, --root string         project directory (default current directory)
      --timeout string      command deadline in seconds (default none)
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

ENVIRONMENT
  --root overrides BONSAI_ROOT

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#init
```

## check

```text
Check behavior, ancestry, and the retained-code budget

USAGE
  bonsai check [flags]

Runs independent scenarios concurrently in fresh workers, using available CPU capacity and at most one worker per scenario. Use --serial for ordered scenarios sharing application state. Selects native Python analysis for .py bindings, otherwise the Rust TypeScript checker. Rejected or incomplete gates block acceptance. The human report groups experiment and retirement reminders by commitment and optional objective. Saves an offline .bonsai/report.html after evaluation without changing console output. Use --report PATH to choose another destination or --no-report to skip the file. Phase timings appear in --verbose and --json.

EXAMPLES
  $ bonsai check
  $ bonsai check --root examples/checkout --serial
  $ bonsai check --root examples/checkout --report .bonsai/review.html --json

OPTIONS
  -r, --root string         project directory (default current directory)
      --base string         Git base revision supplying trusted rules
      --intent-base string  Git revision supplying reviewed rules and the historical intent plan
      --policy string       explicit policy file, or - for piped JSON
      --engine string       TypeScript compatibility option: rust
      --serial              use the ordered shared-state verification profile
      --report string       offline HTML path relative to --root (default .bonsai/report.html)
      --no-report           skip writing the offline HTML report
      --timeout string      command deadline in seconds (default none)
      --limit string        maximum human results (default 20, 0 shows all)
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

ENVIRONMENT
  Flags override BONSAI_ROOT, BONSAI_BASE, and BONSAI_POLICY
  --base and --intent-base each supply project policy unless --policy is explicit
  Use one base flag. --intent-base overrides BONSAI_BASE and skips historical code analysis

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#check
```

## explain

```text
Inspect retained code, product objectives, or scenario plans

USAGE
  bonsai explain <file-or-component> [flags]
  bonsai explain objective <id> [flags]
  bonsai explain --scope-plan <isolated|serial> --intent-base <revision> [flags]

Inspects ancestry and relationships without running handlers. Shows paths to product commitments and jobs when intent is configured. Use - to read one file or component target per line from stdin. Inspect an objective for active commitments and past experiment findings. Use --scope-plan for an exact comparison with a reviewed base. Choose isolated for the default check profile or serial for check --serial.

EXAMPLES
  $ bonsai explain src/checkout.ts --root examples/checkout
  $ bonsai explain objective pickup-completion --json
  $ printf 'src/checkout.ts\n' | bonsai explain - --root examples/checkout --plain

OPTIONS
  -r, --root string         project directory (default current directory)
      --base string         Git base revision supplying trusted rules
      --intent-base string  Git revision supplying reviewed rules and the historical intent plan
      --policy string       explicit policy file, or - for piped JSON
      --engine string       TypeScript compatibility option: rust
      --scope-plan string   compare scenario plans with isolated or serial execution
      --timeout string      command deadline in seconds (default none)
      --limit string        maximum human results (default 20, 0 shows all)
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

ENVIRONMENT
  Flags override BONSAI_ROOT, BONSAI_BASE, and BONSAI_POLICY
  --base and --intent-base each supply project policy unless --policy is explicit
  Use one base flag. --intent-base overrides BONSAI_BASE and skips historical code analysis

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#explain
```

## impact

```text
Preview the impact of withdrawing a product commitment

USAGE
  bonsai impact <commitment> [flags]

Shows which observations and production ancestry would be lost and what other commitments still support. Lists declared dependents, any migration plan, and a recorded rollout flag with its other live declarations. Reports the projected global allowance while keeping all retained costs. Use --serial to match an ordered approval plan. Reads the current graph without running handlers or approving withdrawal.

EXAMPLES
  $ bonsai impact legacy-pickup
  $ bonsai impact legacy-pickup --intent-base origin/main --json

OPTIONS
  -r, --root string         project directory (default current directory)
      --base string         Git base revision supplying trusted rules
      --intent-base string  Git revision supplying reviewed rules and the historical intent plan
      --policy string       explicit policy file, or - for piped JSON
      --engine string       TypeScript compatibility option: rust
      --serial              use the ordered shared-state verification profile
      --timeout string      command deadline in seconds (default none)
      --limit string        maximum human results (default 20, 0 shows all)
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

ENVIRONMENT
  Flags override BONSAI_ROOT, BONSAI_BASE, and BONSAI_POLICY
  --base and --intent-base each supply project policy unless --policy is explicit
  Use one base flag. --intent-base overrides BONSAI_BASE and skips historical code analysis

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#impact
```

## config

```text
Show the effective project configuration and its origin

USAGE
  bonsai config show [flags]

Reads the same policy and inventory as check, including trusted base rules. Never runs handlers or changes configuration.

EXAMPLES
  $ bonsai config show --root examples/checkout
  $ bonsai config show --base origin/main --json

OPTIONS
  -r, --root string         project directory (default current directory)
      --base string         Git base revision supplying trusted rules
      --intent-base string  Git revision supplying reviewed rules and the historical intent plan
      --policy string       explicit policy file, or - for piped JSON
      --timeout string      command deadline in seconds (default none)
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

ENVIRONMENT
  Flags override BONSAI_ROOT, BONSAI_BASE, and BONSAI_POLICY
  --base and --intent-base each supply project policy unless --policy is explicit
  Use one base flag. --intent-base overrides BONSAI_BASE and skips historical code analysis

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#config
```

## history

```text
Save and compare retained-cost checkpoints

USAGE
  bonsai history <report-or-checkpoint>... [flags]

Reads saved check reports or compact checkpoints. Use --json to save checkpoints, --policy to replay a full configuration, or --budget to replay only the budget. Use - for one piped input. Never runs historical handlers.

EXAMPLES
  $ bonsai history root-check.json --revision "$REVISION" --json > checkpoint.json
  $ bonsai history baseline.json checkpoint.json --policy proposed-bonsai.json
  $ bonsai history baseline.json checkpoint.json --budget proposed-budget.json

OPTIONS
      --policy string       explicit policy file, or - for piped JSON
      --budget string       budget-only replay input, or - for piped JSON
      --revision string     full Git commit associated with one saved check report
      --timeout string      command deadline in seconds (default none)
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#history
```

## completion

```text
Generate shell completions

USAGE
  bonsai completion <bash|zsh|fish|powershell> [flags]

Writes a completion script to stdout. Review and install it in your shell’s completion directory.

EXAMPLES
  $ bonsai completion bash > bonsai.bash
  $ bonsai completion fish > bonsai.fish

OPTIONS
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#completion
```

## help

```text
Show command help and machine-readable capabilities

USAGE
  bonsai help [command] [flags]

Shows command-specific help without reading project files. JSON describes commands, options, examples, and exit codes.

EXAMPLES
  $ bonsai help check
  $ bonsai help explain --json
  $ bonsai help --markdown > docs/cli.md

OPTIONS
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
      --markdown            generate the CLI reference
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#help
```

## version

```text
Show the installed version

USAGE
  bonsai version [flags]

Reads the packaged version without loading a project or contacting the network.

EXAMPLES
  $ bonsai version
  $ bonsai version --json

OPTIONS
  -j, --json                write JSON data and JSON errors
      --plain               write headerless tab-separated records
  -o, --output string       output: auto, human, plain, json (default auto)
      --pretty              indent JSON (default only on a terminal)
  -q, --quiet               suppress human results and progress
  -v, --verbose             show detailed results and check timings, overrides --quiet
  -d, --debug               show error traces on stderr
      --no-color            disable ANSI color and styling
      --no-input            disable prompts, including at a terminal
  -i, --interactive         enable prompts when stdin and stderr are terminals
  -h, --help                show help (-h concise, --help complete)
  -V, --version             show the installed version

EXIT CODES
  0    success or gate pass
  1    gate rejection or runtime failure
  2    incomplete gate, invalid input, or usage error
  3    permission denied
  4    file, component, commitment, or objective not found
  130  interrupted by SIGINT
  143  stopped by SIGTERM

See also: bonsai help check, bonsai help explain
Docs: https://github.com/jiggy/bonsai/blob/main/docs/cli.md#version
```
