import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { readConfig } from '../src/project.ts'
import { resolveReportDestination, writeHtmlReport } from '../src/report/output.ts'
import { previousReport, reportProject } from './html-report-project.ts'

test('report destinations protect effective maintained paths and the temporary sibling scope', (t) => {
  const root = reportProject(t)
  const config = readConfig(root)
  const original = readFileSync(join(root, 'bindings.ts'))
  assert.throws(() => resolveReportDestination(root, config, 'bindings.ts'))
  assert.throws(() => resolveReportDestination(root, config, 'bonsai.json'))
  assert.throws(
    () => resolveReportDestination(root, config, 'bindings.ts/report.html'),
    /HTML report parent is not a directory/,
  )
  mkdirSync(join(root, 'reports'))
  config.maintained.push('reports')
  assert.throws(() => resolveReportDestination(root, config, 'reports/check.html'))
  config.exclude = ['reports/check.html']
  assert.throws(
    () => resolveReportDestination(root, config, 'reports/check.html'),
    'Excluding the final filename alone must not authorize temporary maintained files',
  )
  config.exclude = ['reports/**']
  assert.equal(
    resolveReportDestination(root, config, 'reports/check.html'),
    join(root, 'reports/check.html'),
  )
  assert.equal(
    resolveReportDestination(root, config, join(root, 'reports/check.html')),
    join(root, 'reports/check.html'),
  )
  assert.throws(() => resolveReportDestination(root, config, 'reports'))
  assert.deepEqual(readFileSync(join(root, 'bindings.ts')), original)
  assert.deepEqual(readdirSync(join(root, 'reports')), [])
})

test('final and parent symlinks cannot redirect report output onto authored input', (t) => {
  const root = reportProject(t)
  const source = join(root, 'bindings.ts')
  const original = readFileSync(source)
  const finalAlias = join(root, 'report.html')
  const directoryAlias = join(root, 'linked')
  symlinkSync(source, finalAlias)
  symlinkSync(root, directoryAlias, 'dir')
  const config = readConfig(root)
  for (const path of ['report.html', 'linked/bindings.ts', 'linked/new-report.html'])
    assert.throws(() => resolveReportDestination(root, config, path))
  assert.deepEqual(readFileSync(source), original)
  assert.equal(lstatSync(finalAlias).isSymbolicLink(), true)
  assert.equal(lstatSync(directoryAlias).isSymbolicLink(), true)
})

test('Python dependency lockfiles stay protected even when excluded or absent', (t) => {
  const root = reportProject(t, { 'bindings.py': 'actions = {}\n' })
  const config = readConfig(root)
  config.bindings = 'bindings.py'
  const lockfiles = ['uv.lock', 'poetry.lock', 'Pipfile.lock', 'pylock.toml']
  config.exclude = lockfiles
  for (const file of lockfiles) {
    assert.throws(
      () => resolveReportDestination(root, config, file),
      /overlaps project input/,
      `Absent ${file} is still an evidence input`,
    )
    const original = '# Reviewed dependency resolution\n'
    writeFileSync(join(root, file), original)
    assert.throws(
      () => resolveReportDestination(root, config, file),
      /overlaps project input/,
      `Excluded ${file} is still an evidence input`,
    )
    assert.equal(readFileSync(join(root, file), 'utf8'), original)
  }
})

const replacement = '<!doctype html><title>Replacement</title>'

function existingArtifact(t: TestContext) {
  const root = reportProject(t)
  const destination = join(root, 'report.html')
  writeFileSync(destination, previousReport)
  const before = readdirSync(root).sort()
  return { root, destination, before }
}

test('an atomic report replacement leaves no temporary file', async (t) => {
  const { root, destination, before } = existingArtifact(t)
  const html = '<!doctype html><title>New complete report</title><p>Measured facts</p>'
  await writeHtmlReport(destination, html)
  assert.equal(readFileSync(destination, 'utf8'), html)
  assert.deepEqual(readdirSync(root).sort(), before)
})

for (const mode of ['aborted', 'deadline', 'cancel-during-write'] as const) {
  test(`report delivery preserves the previous artifact when ${mode}`, async (t) => {
    const { root, destination, before } = existingArtifact(t)
    const controller = new AbortController()
    if (mode === 'aborted') controller.abort(new Error('Report request cancelled'))
    let observedTemporary = false
    const checkDeadline = () => {
      if (
        !readdirSync(root).some(
          (name) => !before.includes(name) && lstatSync(join(root, name)).size > 0,
        )
      )
        return
      observedTemporary = true
      if (mode === 'deadline') throw new Error('Command deadline expired during report write')
      if (mode === 'cancel-during-write') controller.abort(new Error('Report request cancelled'))
    }
    await assert.rejects(
      writeHtmlReport(destination, replacement, {
        signal: controller.signal,
        checkDeadline,
      }),
    )
    if (mode !== 'aborted') assert.equal(observedTemporary, true)
    assert.equal(readFileSync(destination, 'utf8'), previousReport)
    assert.deepEqual(readdirSync(root).sort(), before)
  })
}

test('queued cancellation from final validation cannot publish over the previous complete report', async (t) => {
  const { root, destination, before } = existingArtifact(t)
  const controller = new AbortController()
  const reason = new Error('Cancelled before report publication')
  let validations = 0
  await assert.rejects(
    writeHtmlReport(destination, replacement, {
      signal: controller.signal,
      validatePath: () => {
        if (++validations === 4) queueMicrotask(() => controller.abort(reason))
      },
    }),
    (error) => error === reason,
  )
  assert.equal(validations, 4)
  assert.equal(readFileSync(destination, 'utf8'), previousReport)
  assert.deepEqual(readdirSync(root).sort(), before)
})
