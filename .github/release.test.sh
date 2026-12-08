#!/usr/bin/env bash
set -euo pipefail

repository=$PWD
release="$repository/.github/release.sh"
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
