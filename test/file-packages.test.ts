import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, rmSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { write as writeFixture } from '../features/support/project.ts'
import { runActionPlan } from '../src/action-process.ts'
import { collectRustSource } from '../src/collector.ts'
import { collectEvidence } from '../src/evidence.ts'
import {
  packageFingerprint,
  recaptureFilePackageReceipt,
  verifyFilePackageReceipt,
} from '../src/file-package-receipt.ts'
import { fingerprint, inventory } from '../src/inventory.ts'
import type { Config } from '../src/model.ts'
import { snapshot } from '../src/project.ts'
import { measureSource } from '../src/source.ts'
import { createFixture } from './project.ts'

test('a copied file package retains authored ancestry and requires fresh installed closure bytes', async () => {
  const { root, dispose } = createFixture({}, 'file-packages-', resolve('work'))
  const application = join(root, 'app')
  const leaf = 'vendor/labels/leaf.tsx'
  const copy = 'node_modules/labels/leaf.tsx'
  const entry = 'node_modules/labels/index.ts'
  const marker = join(application, 'registry-loaded')
  const write = (file: string, text: string) => writeFixture(application, file, text)
  const read = (file: string) => readFileSync(join(application, file), 'utf8')
  const bun = (...args: string[]) => {
    const result = spawnSync(process.execPath, args, {
      cwd: application,
      encoding: 'utf8',
      env: { ...process.env, BUN_INSTALL_CACHE_DIR: join(root, 'cache') },
    })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim()
  }
  const authored = {
    'package.json': JSON.stringify({
      type: 'module',
      dependencies: { labels: 'file:./vendor/labels', react: 'file:./vendor/react' },
    }),
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        target: 'ESNext',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        allowImportingTsExtensions: true,
        paths: { '~/*': ['./*'] },
      },
    }),
    'vendor/labels/package.json': JSON.stringify({
      name: 'labels',
      version: '1.0.0',
      type: 'module',
      exports: {
        '.': { 'react-native': './native.ts', default: './index.ts' },
        './unused': './unused.ts',
        './examples/*': './examples/*.ts',
      },
    }),
    'vendor/labels/index.ts': "export { label as title } from './leaf'\n",
    [leaf]:
      "import { format } from 'react'; import type { Tone } from 'react/shape'\n" +
      "export function label() { const text: Tone = 'fresh'; return <mark title={format(text)} /> }\n" +
      "export function unused() { return 'unused' }\n",
    'vendor/labels/unused.ts': "export function untouched() { return 'unused subpath' }\n",
    'vendor/labels/native.ts': "export function title() { return { title: 'native' } }",
    'vendor/labels/examples/plain.ts': 'export function decoration(title: string) { return title }',
    'views/view.tsx':
      "import { title } from 'labels'\nimport { decoration } from 'labels/examples/plain'\n" +
      'export function view() { return { title: decoration(title().title) } }\n',
    'bindings.ts':
      "import { view } from './views/view.tsx'\n" +
      'const runtime = globalThis as { Bun?: { write(path: string, value: string): Promise<number> } }\n' +
      `await runtime.Bun!.write(${JSON.stringify(marker)}, 'loaded')\nexport const actions = { 'view': view }\n`,
    'view.feature':
      'Feature: View title\n Scenario: Read the title\n  When I invoke "view" with {}\n  Then response "title" equals "fresh"\n',
  }
  const config: Config = {
    maintained: Object.keys(authored).map((file) => 'app/' + file),
    bindings: 'app/bindings.ts',
    policy: {
      bootstrap: 1000,
      bootstrapSurface: 1,
      perDoubling: 0,
      hardLimit: 1000,
      maxFeedbackMs: 15000,
    },
  }
  const raw = () =>
    bun('-e', 'import { actions } from "./bindings.ts"; console.log(actions.view().title)')
  try {
    writeFixture(root, 'package.json', '{"type":"module"}')
    for (const [file, text] of Object.entries(authored)) write(file, text)
    write(
      'vendor/react/package.json',
      '{"name":"react","version":"1.0.0","type":"module","exports":{".":"./index.ts","./shape":{"types":"./shape.d.ts"},"./jsx-runtime":"./runtime.ts","./jsx-dev-runtime":"./runtime.ts"}}',
    )
    write('vendor/react/shape.d.ts', 'export type Tone = string')
    write(
      'vendor/react/index.ts',
      'export function format(value: string) { return "outer:" + value }',
    )
    write(
      'vendor/react/runtime.ts',
      'export namespace JSX { export interface Element { title: string }; export interface IntrinsicElements { mark: Element } }\n' +
        'export function jsx(_: string, props: JSX.Element) { return props }\nexport const jsxDEV = jsx',
    )
    bun('install', '--lockfile-only', '--ignore-scripts')
    bun('install', '--frozen-lockfile', '--ignore-scripts', '--backend', 'copyfile')
    const dependency = 'node_modules/labels/node_modules/react'
    write(dependency + '/package.json', read('vendor/react/package.json'))
    write(dependency + '/index.ts', 'export function format(value: string) { return value }')
    write(dependency + '/runtime.ts', read('vendor/react/runtime.ts'))
    write(dependency + '/shape.d.ts', read('vendor/react/shape.d.ts'))
    const maintained = inventory(root, config.maintained)
    const baseline = fingerprint(root, maintained, config)
    const collected = await collectRustSource(root, maintained, config.bindings)
    assert.deepEqual(collected.source.problems, [])
    const receipt = collected.filePackages
    assert.ok(receipt)
    assert.equal(receipt.manifest, 'app/package.json')
    assert.equal(
      receipt.imports.find(({ specifier }) => specifier === 'react')?.to,
      'app/' + dependency + '/index.ts',
    )
    assert.ok(!receipt.imports.some(({ specifier }) => specifier === 'react/shape'))
    const candidate = await snapshot(root, config, false)
    assert.deepEqual(candidate.source.problems, [])
    assert.equal(candidate.fingerprint, packageFingerprint(baseline, receipt))
    assert.notEqual(candidate.fingerprint, baseline)
    assert.equal(candidate.ancestry['app/' + leaf + '#label']?.length, 1)
    assert.ok(candidate.unrooted.includes('app/' + leaf + '#unused'))
    assert.ok(candidate.unrooted.includes('app/vendor/labels/unused.ts#untouched'))
    assert.ok(candidate.unrooted.includes('app/vendor/labels/native.ts#title'))
    assert.deepEqual(
      candidate.source.files.map(({ file, tokens }) => [file, tokens]),
      measureSource(root, maintained).files.map(({ file, tokens }) => [file, tokens]),
    )
    assert.equal(existsSync(marker), false)
    const evidence = await collectEvidence(
      root,
      config,
      candidate.contracts,
      candidate.fingerprint,
      candidate.identity,
      { filePackages: receipt },
    )
    assert.equal(evidence.bindingImport?.fingerprint, candidate.fingerprint)
    assert.deepEqual(
      evidence.checks.map(({ status }) => status),
      ['passed'],
    )
    assert.equal(existsSync(marker), true)

    const external = await collectRustSource(
      root,
      maintained.filter((file) => !file.startsWith('app/vendor/labels/')),
      config.bindings,
    )
    assert.deepEqual(external.source.problems, [])
    assert.equal(external.filePackages, undefined)

    const lock = read('bun.lock')
    const unchangedEntry = read(entry)
    const good = read(copy)
    write(copy, good.replace("'fresh'", "'stale'"))
    assert.equal(read(leaf), good)
    assert.equal(read(entry), unchangedEntry)
    assert.equal(read('bun.lock'), lock)
    assert.equal(fingerprint(root, maintained, config), baseline)
    assert.equal(raw(), 'stale')
    rmSync(marker)
    await assert.rejects(
      runActionPlan(
        root,
        config,
        candidate.fingerprint,
        [],
        5000,
        undefined,
        undefined,
        false,
        undefined,
        undefined,
        undefined,
        receipt,
      ),
      /Local package input changed at app\/node_modules\/labels\/leaf\.tsx/,
    )
    assert.equal(existsSync(marker), false)
    assert.throws(() => verifyFilePackageReceipt(root, receipt), /Local package input changed/)
    const stale = await snapshot(root, config, false)
    assert.equal(stale.analysis?.status, 'unsupported')
    assert.match(stale.source.problems.join('\n'), /Installed package bytes differ.*leaf\.ts/)

    write(copy, good)
    assert.equal(raw(), 'fresh')
    verifyFilePackageReceipt(root, receipt)
    rmSync(marker)

    const shadow = 'views/node_modules/labels'
    write(shadow + '/package.json', read('node_modules/labels/package.json'))
    write(shadow + '/index.ts', unchangedEntry)
    write(shadow + '/leaf.tsx', good.replace("'fresh'", "'shadowed'"))
    write(shadow + '/examples/plain.ts', read('vendor/labels/examples/plain.ts'))
    assert.equal(raw(), 'outer:shadowed')
    rmSync(marker)
    await assert.rejects(
      recaptureFilePackageReceipt(root, receipt),
      /Bun now resolves labels differently/,
    )
    rmSync(join(application, 'views/node_modules'), { recursive: true })

    // Archive contents may have a parent installation, which must not stand in for the base.
    const historical = join(root, 'archive')
    for (const file of [...maintained, 'app/bun.lock'])
      writeFixture(historical, file, readFileSync(join(root, file), 'utf8'))
    const base = await snapshot(historical, config, false, undefined, undefined, {
      historical: true,
    })
    assert.equal(base.analysis?.status, 'unsupported')
    assert.match(
      base.source.problems.join('\n'),
      /regular local package input.*archive.*node_modules/,
    )
    assert.equal(existsSync(marker), false)
  } finally {
    dispose()
  }
})
