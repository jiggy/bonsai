import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Decision, Snapshot } from '../src/model.ts'
import { createProject } from './project.ts'
import { runCli } from './cli.ts'
import { fingerprint, inventory } from '../src/inventory.ts'
import { evaluate } from '../src/policy.ts'
import { snapshot } from '../src/project.ts'

function typeScriptProject(overlapping = false) {
  const runtime = 'app/tsconfig.json'
  const alternative = 'app/preview.json'
  const projects = [runtime, 'jobs/tsconfig.json']
  if (overlapping) projects.push(alternative)
  const installed = {
    'app/node_modules/@check/render/package.json': JSON.stringify({
      name: '@check/render',
      type: 'module',
      exports: {
        './jsx-runtime': { types: './jsx.d.ts', default: './jsx.js' },
        './jsx-dev-runtime': './jsx.js',
      },
    }),
    'app/node_modules/@check/render/jsx.d.ts':
      'export namespace JSX { interface Element { text: string } interface IntrinsicElements { h1: { children: string } } }',
    'app/node_modules/@check/render/jsx.js':
      'export const jsx = (tag, props) => ({ text: tag + ":" + props.children }); export const jsxs = jsx; export const jsxDEV = jsx',
  }
  const sources = {
    'package.json': '{"type":"module"}',
    'report.feature': `Feature: An inventory report
  Scenario: Display a report heading
    When I invoke "view" with {}
    Then response "text" equals "h1:inventory"
  Scenario: Name the report that a background job exports
    When I invoke "export" with {}
    Then response "text" equals "csv:inventory"
`,
    'bindings.ts': `import { view } from './app/screen.tsx'
import { download } from './jobs/export.ts'
export const actions = { view: view, 'export': download }
`,
    'app/generated/base.json': JSON.stringify({
      compilerOptions: {
        target: 'ESNext',
        module: 'Preserve',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        jsxImportSource: '@check/render',
        allowImportingTsExtensions: true,
        paths: { '@report/title': ['../title.ts'] },
      },
    }),
    [runtime]: JSON.stringify({
      extends: './generated/base.json',
      files: ['screen.tsx', 'title.ts'],
    }),
    [alternative]: JSON.stringify({
      extends: './tsconfig.json',
      compilerOptions: { jsxImportSource: '@check/alternate' },
    }),
    'jobs/tsconfig.json': JSON.stringify({
      compilerOptions: {
        target: 'ES2023',
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        allowImportingTsExtensions: true,
      },
      files: ['export.ts'],
    }),
    'app/title.ts': 'export const title = "inventory"',
    'app/screen.tsx': `import { title } from '@report/title'
function Heading() { return <h1>{title}</h1> }
export function view() { return Heading() }
`,
    'jobs/export.ts': `import { title } from '../app/title.ts'
export function download() { return { text: 'csv:' + title } }
`,
  }
  const fixture = createProject({ ...sources, ...installed })
  fixture.config.maintained = Object.keys(sources)
  fixture.config.typescript = { projects, runtime }
  fixture.save()
  return fixture
}

function check(root: string, status: number) {
  const result = runCli(['check', '--root', root, '--serial', '--no-report', '--json'])
  assert.ok(result.stdout, result.stderr)
  const report = JSON.parse(result.stdout) as { decision: Decision; snapshot: Snapshot }
  assert.equal(result.status, status, report.decision.violations.join('\n'))
  return report
}

test('one inventory traces a rendered heading and a job through their shared source', () => {
  const { root, dispose } = typeScriptProject()
  try {
    const { decision, snapshot: current } = check(root, 0)
    assert.equal(decision.status, 'pass')
    assert.equal(decision.surface, 2)
    assert.deepEqual(current.source.problems, [])
    assert.deepEqual(current.unrooted, [])
    assert.deepEqual(current.source.actions, {
      view: 'app/screen.tsx#view',
      export: 'jobs/export.ts#download',
    })
    const title = current.source.files.filter(({ file }) => file === 'app/title.ts')
    assert.equal(title.length, 1)
    assert.ok(title[0]!.tokens > 0)
    assert.deepEqual(
      current.ancestry['app/title.ts#title'],
      current.contracts.checks.map(({ id }) => id),
    )
    assert.deepEqual(
      current.evidence?.checks.map(({ status }) => status),
      ['passed', 'passed'],
    )

    const screen = join(root, 'app/screen.tsx')
    writeFileSync(
      screen,
      readFileSync(screen, 'utf8').replace('<h1>{title}', '<h1>{title.toUpperCase()}'),
    )
    const changed = check(root, 1)
    assert.equal(changed.decision.status, 'reject')
    assert.equal(changed.decision.surface, decision.surface)
    assert.deepEqual(
      changed.snapshot.evidence?.checks.map(({ status }) => status),
      ['failed', 'passed'],
    )
  } finally {
    dispose()
  }
})

test('configured projects share overload signatures and destructured exports', async () => {
  const { root, config, dispose } = typeScriptProject()
  try {
    writeFileSync(
      join(root, 'app/title.ts'),
      `type Heading = 'inventory'
export function label(value: Heading): string
export function label(value: number): string
export function label(value: string | number) { return String(value) }
export const [{ text: title }] = [{ text: label('inventory') }]
export function unused() { return 'unused' }
`,
    )
    const job = join(root, 'jobs/export.ts')
    writeFileSync(
      job,
      readFileSync(job, 'utf8')
        .replace('{ title }', '{ label, title }')
        .replace(
          "'csv:' + title",
          "'csv:' + (title === 'inventory' ? label('inventory') : label(0))",
        ),
    )
    const current = await snapshot(root, config, false)
    const ids = current.contracts.checks.map(({ id }) => id)
    assert.deepEqual(current.source.problems, [])
    assert.deepEqual(current.unrooted, ['app/title.ts#unused'])
    assert.equal(
      current.source.components.filter(({ id }) => id === 'app/title.ts#label').length,
      1,
    )
    assert.deepEqual(current.ancestry['app/title.ts#label'], ids)
    assert.deepEqual(current.ancestry['app/title.ts#<binding:title>'], ids)
    assert.ok(
      current.source.relationships.some(
        ({ from, to }) => from === 'jobs/export.ts#download' && to === 'app/title.ts#label',
      ),
    )
    assert.ok(
      current.source.relationships.some(
        ({ from, to, runtime }) =>
          from === 'app/title.ts#label' && to === 'app/title.ts#Heading' && runtime === false,
      ),
    )
  } finally {
    dispose()
  }
})

test('inherited configs and nested lockfiles bind evidence outside retained scope', () => {
  const { root, config, dispose } = typeScriptProject()
  try {
    config.maintained = config.maintained.filter((file) => file !== 'app/generated/base.json')
    const files = inventory(root, config.maintained)
    const original = fingerprint(root, files, config)
    const inherited = join(root, 'app/generated/base.json')
    writeFileSync(inherited, readFileSync(inherited, 'utf8') + '\n')
    assert.notEqual(fingerprint(root, files, config), original)
    const inheritedFingerprint = fingerprint(root, files, config)
    const lock = join(root, 'jobs/bun.lockb')
    writeFileSync(lock, Buffer.of(0xff))
    const locked = fingerprint(root, files, config)
    assert.notEqual(locked, inheritedFingerprint)
    writeFileSync(lock, Buffer.of(0xfe))
    assert.notEqual(fingerprint(root, files, config), locked)
    unlinkSync(lock)
    assert.equal(fingerprint(root, files, config), inheritedFingerprint)
    assert.deepEqual(inventory(root, config.maintained), files)
  } finally {
    dispose()
  }
})

test('generated declaration inputs bind evidence while authored ambient imports remain charged', async () => {
  const { root, config, dispose } = typeScriptProject()
  try {
    const generated = 'app/generated/title.d.ts'
    const authored = 'app/assets.d.ts'
    writeFileSync(join(root, generated), 'export type Title = string')
    writeFileSync(
      join(root, authored),
      `declare module '*?raw' { const text: string; export default text }
declare module '*?unused' { const text: string; export default text }`,
    )
    const runtime = join(root, config.typescript!.runtime)
    const project = JSON.parse(readFileSync(runtime, 'utf8'))
    project.files.push('assets.d.ts')
    writeFileSync(runtime, JSON.stringify(project))
    const screen = join(root, 'app/screen.tsx')
    const body = readFileSync(screen, 'utf8').replace(
      'return <h1>{title}',
      'const text: Title & typeof RawAsset = title; return <h1>{text}',
    )
    writeFileSync(
      screen,
      `import { type Title } from './generated/title'
import type RawAsset from './manual?raw'
${body}`,
    )
    config.maintained.push(authored)
    config.typescript!.generatedDeclarations = ['app/generated']
    const current = await snapshot(root, config, false)
    assert.deepEqual(current.source.problems, [])
    assert.deepEqual(current.unrooted, [`${authored}#'*?unused'`])
    assert.equal(
      current.source.files.some(({ file }) => file === generated),
      false,
    )
    assert.equal(
      current.source.components.some(({ file }) => file === generated),
      false,
    )
    assert.ok(current.source.files.find(({ file }) => file === authored)!.tokens > 0)
    assert.ok(
      current.source.relationships.some(
        ({ from, to, runtime }) =>
          from === 'app/screen.tsx#Heading' && to === `${authored}#'*?raw'` && runtime === false,
      ),
    )

    const files = inventory(root, config.maintained)
    const original = fingerprint(root, files, config)
    writeFileSync(join(root, generated), 'export type Title = string | never')
    assert.notEqual(fingerprint(root, files, config), original)

    delete config.typescript!.generatedDeclarations
    const unlisted = await snapshot(root, config, false)
    assert.ok(
      unlisted.source.problems.includes(
        `Local dependency outside maintained inventory: ${generated}`,
      ),
    )
    config.typescript!.generatedDeclarations = ['app/generated']

    // The same reviewed directory cannot substitute for maintaining executable source.
    writeFileSync(
      screen,
      readFileSync(screen, 'utf8').replace('./generated/title', './generated/code'),
    )
    writeFileSync(
      join(root, 'app/generated/code.ts'),
      'export type Title = string; export const content = "kept"',
    )
    const missing = await snapshot(root, config, false)
    assert.ok(
      missing.source.problems.includes(
        'Local dependency outside maintained inventory: app/generated/code.ts',
      ),
    )
  } finally {
    dispose()
  }
})

test('a second compiler owner and a conflicting imported view block ancestry', async () => {
  const overlap = typeScriptProject(true)
  const divergence = typeScriptProject()
  try {
    const { decision, snapshot: current } = check(overlap.root, 2)
    assert.match(
      current.source.problems.join('\n'),
      /screen\.tsx has multiple TypeScript project owners/,
    )
    assert.equal(decision.status, 'incomplete')

    const app = join(divergence.root, 'app/tsconfig.json')
    const jobs = join(divergence.root, 'jobs/tsconfig.json')
    const rootConfig = JSON.parse(readFileSync(app, 'utf8'))
    const jobConfig = JSON.parse(readFileSync(jobs, 'utf8'))
    rootConfig.files.push('prefix.ts')
    jobConfig.files.push('prefix.ts')
    jobConfig.compilerOptions.paths = { '@report/prefix': ['./prefix.ts'] }
    writeFileSync(app, JSON.stringify(rootConfig))
    writeFileSync(jobs, JSON.stringify(jobConfig))
    writeFileSync(join(divergence.root, 'app/prefix.ts'), 'export const prefix = "app"')
    writeFileSync(join(divergence.root, 'jobs/prefix.ts'), 'export const prefix = "job"')
    writeFileSync(
      join(divergence.root, 'app/title.ts'),
      'import { prefix } from "@report/prefix"; export const title = prefix',
    )
    const inherited = join(divergence.root, 'app/generated/base.json')
    const inheritedConfig = JSON.parse(readFileSync(inherited, 'utf8'))
    inheritedConfig.compilerOptions.paths['@report/prefix'] = ['../prefix.ts']
    writeFileSync(inherited, JSON.stringify(inheritedConfig))
    divergence.config.maintained.push('app/prefix.ts', 'jobs/prefix.ts')
    const conflict = await snapshot(divergence.root, divergence.config, false)
    assert.match(
      conflict.source.problems.join('\n'),
      /projects resolve different dependencies in app\/title\.ts/,
    )
    assert.equal(evaluate(undefined, conflict, divergence.config.policy).status, 'incomplete')
  } finally {
    overlap.dispose()
    divergence.dispose()
  }
})
