# Maintainer guide

## Contributing

You retain copyright in your contributions. By intentionally submitting material
for inclusion, you license it under the terms for the affected files in
[LICENSES.md](../LICENSES.md), including applicable generated-output permissions.
For Bread-covered contributions, you authorize the Licensor and authorized seller
to include them in Bonsai under the retained Bread License 1.0 and stated
additional permissions, including company purchases and continuity grants.
This does not assign ownership, authorize unrelated relicensing, or require
future work. Submit only material you have authority to license; a separate
written contribution agreement controls where applicable.

## Work on Bonsai

```sh
bun install --frozen-lockfile
bun run check
bun run test
bun run demo
```

After CLI changes, regenerate the command reference with
`bun run --silent bonsai help --markdown > docs/cli.md`.
Use the development oracle for source parity and fresh checks for
end-to-end timing. [Conformance commands](native-prototype.md#development-conformance-checks) ·
[Benchmark methodology and results](performance.md#measure-a-complete-check)

## Try the current source

A merge updates GitHub. The package on [npm](https://www.npmjs.com/package/@jigging/bonsai?activeTab=versions)
updates when a release is published. To try the current code, use a separate
checkout on a [supported platform](native-prototype.md#install-and-run):

```sh
git clone https://github.com/jiggy/bonsai.git
cd bonsai
git rev-parse --short HEAD
bun install --frozen-lockfile
bun run bonsai version
bun run demo
```

The demo runs the checkout example. Expect three passing checks and one pair
counted toward the code budget. Run the two read-only intent commands from the
same checkout:

```sh
bun run bonsai explain 'features/support/accounting.ts#checkAccounting' --json
bun run bonsai impact withdrawal-impact --json
```

`explain` links the component to the examples it supports, including the
`global-allowance` commitment and `deliver-behavior` job. `impact` lists the
observations and code affected by a proposed withdrawal, what stays shared,
and the resulting ceiling. Bonsai's checkout records these links in review mode.
For approval and enforcement, see [the adoption guide](adoption.md#authorize-product-scope).

## Build the compiler for Intel macOS

The published checker can use a locally built tsrs API server through
`BONSAI_NATIVE_BINARY`. With Rustup and Xcode Command Line Tools installed,
build the same tsrs revision used by Bonsai CI in a separate directory:

```sh
tsrs_checkout=$(mktemp -d)
git -C "$tsrs_checkout" init
git -C "$tsrs_checkout" fetch --depth 1 https://github.com/oxc-project/tsrs.git 5f92808bc92bb97b06212153ab73d28d551c0b9b
git -C "$tsrs_checkout" checkout --detach FETCH_HEAD
(cd "$tsrs_checkout" && TSRS_TS_VERSION=7.1.0-dev.20260930.4 cargo build --locked --release -p tsrs_cli --bin tsrs)
export BONSAI_NATIVE_BINARY="$tsrs_checkout/target/release/tsrs"
"$BONSAI_NATIVE_BINARY" --version
bonsai check --verbose
```

Rustup selects the checkout's pinned Rust toolchain. The binary embeds its
standard libraries. Keep the export in the terminal running Bonsai.

## Bonsai's own executable contracts

Bonsai defines its product behavior in [`features/`](../features/AGENTS.md), with
`bonsai.bindings.ts` connecting those contracts to the actual CLI. They cover
admission, rejection, incomplete verification, read-only inspection, initialization,
help, and shell completion. The bindings create isolated fixture projects, invoke
the real executable, and return its reports and filesystem outcomes for assertion.

Follow the [BDD workflow](bdd.md) before changing an executable promise.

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
Exact main runs also carry the source tree, immutable policy reference and UTC
observation time in the archived report and its digest-bound checkpoint.
[Retained history](retained-history.md)

During stabilization, remediation of the root's size overage is deferred. The
regressions require complete passing behavior and contract ancestry for every
retained component; the size overage remains visible in the real gate verdict.
They reconcile the exit code and overage with the effective allowance unit,
whether the policy uses raw tokens or reviewed cost units.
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

## Publishing

[Changesets and the release workflows](releases.md) generate the version and
publish the tested archive. To rehearse packaging locally, build the archive
with npm, then validate its contents and install that same file with Bun:

```sh
package_dir=$(mktemp -d)
package_file=$(npm pack --offline --ignore-scripts --quiet \
  --cache "$package_dir/cache" --pack-destination "$package_dir") &&
bun run check &&
BONSAI_PACKAGE_TARBALL="$package_dir/$package_file" bun run test:package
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
