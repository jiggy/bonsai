import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

test('release generation sorts whole changelog entries and keeps previous releases intact', () => {
  const repository = resolve('.')
  const root = mkdtempSync(join(tmpdir(), 'bonsai-release-'))
  const release = join(repository, '.github/release.sh')
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
      cwd: root,
      encoding: 'utf8',
    })
  const runRelease = (...args: string[]) => execFileSync('bash', [release, ...args], { cwd: root })
  const changelog = join(root, 'CHANGELOG.md')
  const older = '## 0.0.0-alpha.1\n\n### Patch Changes\n\n- Zipped files\n- Added files\n'
  try {
    git('init', '--quiet', '-b', 'main')
    git('config', 'user.email', 'release@example.test')
    git('config', 'user.name', 'Release fixture')
    symlinkSync(join(repository, 'node_modules'), join(root, 'node_modules'), 'dir')
    writeFileSync(join(root, '.gitignore'), 'node_modules/\n')
    writeFileSync(
      join(root, 'package.json'),
      '{"name":"@jigging/bonsai","version":"0.0.0-alpha.1"}\n',
    )
    writeFileSync(changelog, `# @jigging/bonsai\n\n${older}`)
    const notes = join(root, '.changeset')
    mkdirSync(notes)
    writeFileSync(
      join(notes, 'config.json'),
      '{"baseBranch":"main","commit":false,"format":false}\n',
    )
    writeFileSync(join(notes, 'pre.json'), '{"mode":"pre","tag":"alpha"}\n')

    // Write both notes in one commit so their changelog entries have the same commit prefix.
    for (const name of ['first.md', 'second.md']) writeFileSync(join(notes, name), '')
    const files = readdirSync(notes).filter((name) => name.endsWith('.md'))
    const frontMatter = '---\n"@jigging/bonsai": patch\n---\n\n'
    writeFileSync(join(notes, files[0]!), `${frontMatter}Zebra change\n\n- Its own bullet\n`)
    writeFileSync(join(notes, files[1]!), `${frontMatter}Apple change\n`)
    git('add', '.')
    git('commit', '--quiet', '-m', 'Add two changesets')
    const base = git('rev-parse', 'HEAD').trim()

    runRelease('prepare', join(root, 'release.patch'))
    const generated = readFileSync(changelog, 'utf8')
    assert.match(
      generated,
      /## 0\.0\.0-alpha\.2\n\n### Patch Changes\n\n- [a-f0-9]+: Apple change\n- [a-f0-9]+: Zebra change\n  \n  - Its own bullet\n/,
    )
    assert.ok(generated.endsWith(older))
    git('commit', '--quiet', '-m', 'Regenerate the release')
    runRelease('check', base)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
