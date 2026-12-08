import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = process.cwd()
const changesetCli = resolve(root, 'node_modules/@changesets/cli/bin.js')
const releasePaths = ['package.json', 'CHANGELOG.md', '.changeset']
const packageName = '@jigging/bonsai'
const releaseNote = /^\.changeset\/(?!README\.md$)([^/]+)\.md$/
const shippedSource = /^(src|skills|examples)\//
const shippedMetadata = [
  'name',
  'bin',
  'files',
  'type',
  'engines',
  'exports',
  'dependencies',
  'optionalDependencies',
  'peerDependencies',
  'publishConfig',
]

function git(cwd, ...args) {
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
    cwd,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
}

function changeset(cwd, ...args) {
  execFileSync(process.execPath, [changesetCli, ...args], { cwd, stdio: 'inherit' })
}

function releasePlan(...args) {
  const dir = mkdtempSync(join(tmpdir(), 'bonsai-release-plan-'))
  const plan = join(dir, 'plan.json')
  try {
    changeset(root, 'status', `--output=${plan}`, ...args)
    return JSON.parse(readFileSync(plan, 'utf8'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function generateVersion(cwd) {
  changeset(cwd, 'version')
  git(cwd, 'add', '--all', '--', ...releasePaths)
}

function prepareRelease(patch) {
  if (!releasePlan().releases.length) {
    console.log('No pending Changesets release.')
    return
  }
  generateVersion(root)
  writeFileSync(patch, git(root, 'diff', '--cached', '--binary', 'HEAD', '--', ...releasePaths))
}

function verifyGeneratedRelease(base) {
  const dir = mkdtempSync(join(tmpdir(), 'bonsai-release-base-'))
  const checkout = join(dir, 'checkout')
  try {
    git(root, 'worktree', 'add', '--quiet', '--detach', checkout, base)
    try {
      generateVersion(checkout)
      const expected = git(checkout, 'write-tree').toString().trim()
      const actual = git(root, 'rev-parse', 'HEAD^{tree}').toString().trim()
      if (expected !== actual) {
        throw new Error('Version changes must match the generated release from the PR base.')
      }
    } finally {
      git(root, 'worktree', 'remove', '--force', checkout)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function changedPaths(base, filter = 'ACDMRTUXB') {
  return git(
    root,
    'diff',
    '--name-only',
    '--no-renames',
    '-z',
    `--diff-filter=${filter}`,
    base,
    'HEAD',
    '--',
  )
    .toString()
    .split('\0')
    .filter(Boolean)
}

function checkReleaseIntent(base) {
  const paths = changedPaths(base)
  const before = JSON.parse(git(root, 'show', `${base}:package.json`).toString())
  const after = JSON.parse(readFileSync('package.json', 'utf8'))
  if (
    before.version !== after.version ||
    paths.some((path) => path === 'CHANGELOG.md' || path.startsWith('.changeset/pre/'))
  ) {
    verifyGeneratedRelease(base)
    return
  }

  const addedNotes = new Set(
    changedPaths(base, 'A').flatMap((path) => releaseNote.exec(path)?.[1] ?? []),
  )
  if (
    paths.some((path) => releaseNote.test(path)) &&
    changedPaths(base, 'D').some((path) => releaseNote.test(path))
  ) {
    throw new Error('Pending release notes may only be removed by the generated release.')
  }

  const needsReleaseNote =
    paths.some((path) => shippedSource.test(path)) ||
    shippedMetadata.some((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
  if (!needsReleaseNote && !addedNotes.size) return

  if (addedNotes.size) {
    const { changesets } = releasePlan(`--since=${base}`)
    const hasReleaseNote = changesets.some(
      ({ id, releases }) =>
        addedNotes.has(id) &&
        releases.some(({ name, type }) => name === packageName && type !== 'none'),
    )
    if (!needsReleaseNote || hasReleaseNote) return
  }
  throw new Error('Add a new Changesets release note for @jigging/bonsai with bun run changeset.')
}

const [, , command, argument] = process.argv
if (command === 'prepare' && argument) {
  prepareRelease(argument)
} else if (command === 'check' && /^[0-9a-f]{40}$/.test(argument ?? '')) {
  checkReleaseIntent(argument)
} else {
  throw new Error('Use release.mjs prepare <patch> or release.mjs check <base-sha>.')
}
