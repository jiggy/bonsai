import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { filePackageProject } from '../features/support/verification.ts'
import { collectRustSource } from '../src/collector.ts'
import { collectEvidence } from '../src/evidence.ts'
import { recheckFilePackageProof } from '../src/file-package-proof.ts'
import { inventory } from '../src/inventory.ts'
import { snapshot } from '../src/project.ts'
import { evaluate } from '../src/policy.ts'

const install = (root: string, ...args: string[]) => {
  const result = spawnSync(
    process.execPath,
    ['install', '--ignore-scripts', '--no-env-file', ...args],
    { cwd: root, encoding: 'utf8' },
  )
  assert.equal(result.status, 0, result.stderr || result.stdout)
}

test('direct execution binds fresh copies and a reinstall restores stale transitive source', async () => {
  const { root, config, dispose } = filePackageProject(false)
  try {
    rmSync(join(root, 'node_modules'), { recursive: true })
    install(root, '--lockfile-only')
    install(root, '--frozen-lockfile', '--backend=copyfile')
    const graph = await snapshot(root, config, false)
    assert.deepEqual(graph.source.problems, [])
    assert.deepEqual(graph.unrooted, [])
    assert.deepEqual(
      graph.ancestry['packages/status/status.ts#status'],
      graph.contracts.checks.map(({ id }) => id),
    )
    assert.equal(
      graph.source.files.filter(({ file }) => file === 'packages/status/status.ts').length,
      1,
    )
    assert.ok(graph.source.files.every(({ file }) => !file.startsWith('node_modules/')))
    const collect = () =>
      collectRustSource(
        root,
        inventory(root, config.maintained),
        config.bindings,
        undefined,
        undefined,
        undefined,
        undefined,
        config.typescript,
      )
    const { filePackages } = await collect()
    assert.ok(filePackages)
    const run = () =>
      collectEvidence(root, config, graph.contracts, graph.fingerprint, graph.identity, {
        filePackages,
      })
    assert.deepEqual(
      (await run()).checks.map(({ status }) => status),
      ['passed'],
    )
    writeFileSync(
      join(root, 'node_modules/@fixture/status/status.ts'),
      'export function status() { return "ready" }\n',
    )
    await assert.rejects(run, /Local package input changed/)
    await assert.rejects(
      recheckFilePackageProof(root, root, filePackages),
      /Local package input changed/,
    )
    const stale = await snapshot(root, config, false)
    assert.match(
      stale.source.problems.join('\n'),
      /Installed package differs from packages\/status\/status\.ts/,
    )
    rmSync(join(root, 'node_modules'), { recursive: true })
    install(root, '--frozen-lockfile', '--backend=copyfile')
    await recheckFilePackageProof(root, root, filePackages)
    assert.equal((await snapshot(root, config, false)).fingerprint, graph.fingerprint)
    assert.deepEqual(
      (await run()).checks.map(({ status }) => status),
      ['passed'],
    )
  } finally {
    dispose()
  }
})

test('identical package bytes cannot establish ancestry when Bun selects a different entry', async () => {
  const { root, config, dispose } = filePackageProject(false)
  try {
    const manifest =
      '{"name":"@fixture/status","type":"module","exports":{"types":"./index.ts","default":"./status.ts"}}'
    for (const directory of ['packages/status', 'node_modules/@fixture/status'])
      writeFileSync(join(root, directory, 'package.json'), manifest)
    const graph = await snapshot(root, config, false)
    assert.match(
      graph.source.problems.join('\n'),
      /Bun and TypeScript disagree on local package import @fixture\/status/,
    )
    assert.deepEqual(graph.source.actions, {})
  } finally {
    dispose()
  }
})

test('a passing action cannot authorize a copy that changed during verification', async () => {
  const { root, config, dispose } = filePackageProject(false)
  try {
    writeFileSync(
      join(root, 'handler.ts'),
      `
import { status } from '@fixture/status'
declare const Bun: { write(path: URL, text: string): Promise<number> }
export async function read() {
  const result = status()
  await Bun.write(new URL('./node_modules/@fixture/status/status.ts', import.meta.url), 'export function status() { return "expired" }')
  return { status: result }
}
`,
    )
    const report = await snapshot(root, config, true, undefined, undefined, { serial: true })
    assert.deepEqual(
      report.evidence?.checks.map(({ status }) => status),
      ['passed'],
    )
    assert.match(report.source.problems.join('\n'), /Local package input changed/)
    assert.equal(evaluate(undefined, report, config.policy).status, 'incomplete')
  } finally {
    dispose()
  }
})
