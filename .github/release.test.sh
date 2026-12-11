#!/usr/bin/env bash
set -euo pipefail

repository=$PWD
release="$repository/.github/release.sh"
publisher="$repository/.github/workflows/npm-publish.yml"

# The pinned action puts even one ID-selected artifact in a named subdirectory by default.
bun - "$publisher" <<'JS'
import assert from 'node:assert/strict'

const workflow = Bun.YAML.parse(await Bun.file(process.argv[2]).text())
const downloads = Object.values(workflow.jobs).flatMap(({ steps }) =>
  steps.filter((step) => step.uses?.startsWith('actions/download-artifact@'))
)
assert.ok(downloads.length, 'Expected publisher artifact downloads')
for (const { name, with: inputs } of downloads) {
  const label = name ?? inputs.path
  assert.match(inputs['artifact-ids'], /^\$\{\{\s*(?:steps|needs)\.[\w-]+\.outputs\.[\w-]+\s*\}\}$/, label)
  assert.equal(inputs.name, undefined, label)
  assert.equal(inputs['merge-multiple'], true, `${label} must extract directly into its destination`)
}
JS

fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT

mkdir "$fixture/checkout"
cd "$fixture/checkout"
git init --quiet -b main
git config core.hooksPath /dev/null
git config user.email release@example.test
git config user.name 'Release fixture'
ln -s "$repository/node_modules" node_modules
printf 'node_modules/\n' > .gitignore
printf '%s\n' '{"name":"@jigging/bonsai","version":"0.0.0-alpha.1"}' > package.json
cat > "$fixture/previous-release" <<'EOF'
## 0.0.0-alpha.1

### Patch Changes

- Zipped files
- Added files
EOF
printf '# @jigging/bonsai\n\n' > CHANGELOG.md
cat "$fixture/previous-release" >> CHANGELOG.md

mkdir .changeset
printf '%s\n' '{"baseBranch":"main","commit":false,"format":false}' > .changeset/config.json
printf '%s\n' '{"mode":"pre","tag":"alpha"}' > .changeset/pre.json
touch .changeset/first.md .changeset/second.md
# Use the actual directory order to make the unsorted generator put Zebra first.
bun -e 'const fs = await import("node:fs/promises"); for (const name of await fs.readdir(".changeset")) if (name.endsWith(".md")) console.log(name)' > "$fixture/notes"
{
  IFS= read -r first
  IFS= read -r second
} < "$fixture/notes"
printf '%s\n' '---' '"@jigging/bonsai": patch' '---' '' 'Zebra change' '' '- Its own bullet' > ".changeset/$first"
printf '%s\n' '---' '"@jigging/bonsai": patch' '---' '' 'Apple change' > ".changeset/$second"

git add .
git commit --quiet -m 'Add two changesets'
base=$(git rev-parse HEAD)
bash "$release" prepare "$fixture/release.patch"
bun - "$fixture/previous-release" <<'JS'
import assert from 'node:assert/strict'
const generated = await Bun.file('CHANGELOG.md').text()
const previous = await Bun.file(process.argv[2]).text()
assert.match(generated, /## 0\.0\.0-alpha\.2\n\n### Patch Changes\n\n- [a-f0-9]+: Apple change\n- [a-f0-9]+: Zebra change\n  \n  - Its own bullet\n/)
assert.ok(generated.endsWith(previous), 'Previous release entries changed')
JS
git commit --quiet -m 'Apply generated release'
bash "$release" check "$base"

# Exercise the exact read-only qualification step with a local Git API result.
awk '
  /- name: Bind the checkpoint to the qualified source and saved report$/ { step = 1 }
  step && /^        run: \|$/ { script = 1; next }
  script && !/^          / { exit }
  script { print substr($0, 11) }
' "$publisher" > "$fixture/qualify.sh"
test -s "$fixture/qualify.sh"
export RUNNER_TEMP="$fixture" GITHUB_OUTPUT="$fixture/outputs" GITHUB_EVENT_NAME=workflow_run
export GITHUB_REPOSITORY=fixture/bonsai VERSION=0.0.0-alpha.2
export SOURCE_SHA=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')
export tree
gh() {
  test "$*" = "api repos/$GITHUB_REPOSITORY/git/commits/$SOURCE_SHA" || return 1
  jq -n --arg sha "$SOURCE_SHA" --arg tree "$tree" '{$sha, tree: {sha: $tree}}'
}
export -f gh
mkdir "$fixture/release-checkpoint"
report="$fixture/release-checkpoint/bonsai-self-check.json"
checkpoint="$fixture/release-checkpoint/bonsai-checkpoint.json"
jq -n --arg revision "$SOURCE_SHA" --arg sourceTree "$tree" '
  { $revision, $sourceTree, policyReference: {$revision, path: "bonsai.json"},
    observedAt: "2026-10-31T12:00:00.000Z",
    snapshot: {fingerprint: ("a" * 64), retainedInventory: {policy: ("b" * 64)}},
    decision: {status: "reject", surface: 1, retained: 20, ceiling: 10, requiredReduction: 8,
      allowanceUnit: "cost-units", retainedCost: {model: "weighted-v2", units: 18, derivedTokens: 2},
      retainedMeasurement: {schema: "retained-measurement-v1", model: "weighted-v2", units: 18, files: []}} }
' > "$report"
jq --arg reportDigest "$(sha256sum "$report" | cut -d ' ' -f1)" '
  {schema: "bonsai-history-v2", authority: "advisory", checkpoints: [
    {revision, sourceTree, policyReference, observedAt, $reportDigest,
     inventory: .snapshot.retainedInventory, fingerprint: .snapshot.fingerprint,
     analysisComplete: true, evidence: {complete: true, passed: 1, required: 1},
     actual: (.decision | del(.retainedMeasurement)),
     measurement: (.decision.retainedMeasurement | del(.files))}]}
' "$report" > "$fixture/matched.json"
cp "$fixture/matched.json" "$checkpoint"
bash -euo pipefail "$fixture/qualify.sh"
test "$(sed -n '1p' "$GITHUB_OUTPUT")" = "version=$VERSION"
for change in '.sourceTree = .revision' '.policyReference.path = "other.json"' \
  '.reportDigest = ("0" * 64)' '.observedAt = "2026-11-01T12:00:00.000Z"' \
  '.evidence.passed = 0' '.actual.status = "pass"' '.actual.retainedCost.units += 1' \
  '.measurement.model = "raw-v1"'; do
  jq ".checkpoints[0] |= ($change)" "$fixture/matched.json" > "$checkpoint"
  if bash -euo pipefail "$fixture/qualify.sh"; then
    echo "Mismatched checkpoint qualified: $change" >&2
    exit 1
  fi
done
