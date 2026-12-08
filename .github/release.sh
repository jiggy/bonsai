#!/usr/bin/env bash
set -euo pipefail

changeset_cli="$PWD/node_modules/@changesets/cli/bin.js"
scratch=$(mktemp -d)
cleanup() {
  if [[ -d "$scratch/base" ]]; then
    git worktree remove --force "$scratch/base"
  fi
  rm -rf "$scratch"
}
trap cleanup EXIT

sort_release_notes() {
  bun - <<'JS'
const file = Bun.file('CHANGELOG.md')
const text = await file.text()
const [current, previous] = text.matchAll(/^## /gm)
if (!current) throw new Error('Changesets did not generate a release heading.')
const start = current.index
const end = previous?.index ?? text.length
// Changesets indents continuation lines and separates change groups with blank lines.
const release = text.slice(start, end).split(/(\n{2,})/).map((section) => {
  if (!section.startsWith('- ')) return section
  const entries = section.replace(/\n$/, '').split(/\n(?=- )/)
  return entries.sort().join('\n') + (section.endsWith('\n') ? '\n' : '')
}).join('')
await Bun.write(file, text.slice(0, start) + release + text.slice(end))
JS
}

generate_version() {
  (
    cd "$1"
    bun "$changeset_cli" version
    sort_release_notes
    git add --all -- package.json CHANGELOG.md .changeset
  )
}

prepare_release() {
  bun "$changeset_cli" status --output="$scratch/plan.json"
  if jq -e '.releases | length > 0' "$scratch/plan.json" >/dev/null; then
    generate_version .
    git diff --cached --binary HEAD -- package.json CHANGELOG.md .changeset > "$1"
  else
    echo 'No pending Changesets release.'
  fi
}

check_release_intent() {
  local base=$1 status path expected actual
  local generated=false note_required=false removed_note=false
  local -a new_notes=()
  git show "$base:package.json" > "$scratch/package.json"
  git diff --name-status --no-renames -z "$base" HEAD -- > "$scratch/paths"
  while IFS= read -r -d '' status && IFS= read -r -d '' path; do
    case "$path" in
      CHANGELOG.md|.changeset/pre/*) generated=true ;;
      src/*|skills/*|examples/*) note_required=true ;;
      .changeset/README.md) ;;
      .changeset/*.md)
        if [[ "$path" =~ ^\.changeset/([^/]+)\.md$ ]]; then
          case "$status" in
            A) new_notes+=("${BASH_REMATCH[1]}") ;;
            D) removed_note=true ;;
          esac
        fi
        ;;
    esac
  done < "$scratch/paths"

  if [[ "$generated" == true ]] ||
    jq -e --slurpfile base "$scratch/package.json" '.version != $base[0].version' package.json >/dev/null; then
    git -c core.hooksPath=/dev/null worktree add --quiet --detach "$scratch/base" "$base"
    generate_version "$scratch/base"
    expected=$(git -C "$scratch/base" write-tree)
    actual=$(git rev-parse 'HEAD^{tree}')
    if [[ "$expected" != "$actual" ]]; then
      echo 'Version changes must match the generated release from the PR base.' >&2
      return 1
    fi
    return
  fi

  if [[ "$removed_note" == true ]]; then
    echo 'Pending release notes may only be removed by the generated release.' >&2
    return 1
  fi

  if jq -e --slurpfile base "$scratch/package.json" '
    def install_fields:
      {name, bin, files, type, engines, exports, dependencies, optionalDependencies, peerDependencies, publishConfig};
    install_fields != ($base[0] | install_fields)
  ' package.json >/dev/null; then
    note_required=true
  fi

  if (( ${#new_notes[@]} )); then
    bun "$changeset_cli" status --since="$base" --output="$scratch/plan.json"
    if [[ "$note_required" == false ]] || jq -e --args '
      $ARGS.positional as $new
      | any(.changesets[]; (.id as $id | $new | index($id) != null)
        and any(.releases[]; .name == "@jigging/bonsai" and .type != "none"))
    ' -- "${new_notes[@]}" < "$scratch/plan.json" >/dev/null; then
      return
    fi
  elif [[ "$note_required" == false ]]; then
    return
  fi
  echo 'Add a new Changesets release note for @jigging/bonsai with bun run changeset.' >&2
  return 1
}

case "${1:-}" in
  prepare) prepare_release "${2:?Provide the output patch path.}" ;;
  check)
    [[ "${2:-}" =~ ^[0-9a-f]{40}$ ]] || { echo 'Provide the exact pull request base SHA.' >&2; exit 1; }
    check_release_intent "$2"
    ;;
  *) echo 'Use release.sh prepare <patch> or release.sh check <base-sha>.' >&2; exit 1 ;;
esac
