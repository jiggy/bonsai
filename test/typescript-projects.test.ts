import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Decision } from '../src/model.ts'
import { createProject } from './project.ts'
import { runCli } from './cli.ts'
import { collectEvidence } from '../src/evidence.ts'
import { fingerprint, inventory } from '../src/inventory.ts'
import { evaluate } from '../src/policy.ts'
import { snapshot } from '../src/project.ts'

type View = 'selected' | 'overlapping' | 'regression'

function typeScriptProject(view: View) {
  const runtime = 'app/tsconfig.json'
  const alternative = 'app/preview.json'
  const projects = [runtime, 'jobs/tsconfig.json']
  if (view === 'overlapping') projects.push(alternative)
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
function Heading() { return <h1>{${view === 'regression' ? "'summary' + title.slice(0, 0)" : 'title'}}</h1> }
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

test('the CLI reports one complete check and rejects an ambiguous TypeScript view', () => {
  for (const [view, status, code] of [
    ['selected', 'pass', 0],
    ['overlapping', 'incomplete', 2],
  ] as const) {
    const { root, dispose } = typeScriptProject(view)
    try {
      const result = runCli(['check', '--root', root, '--serial', '--no-report', '--json'])
      const report = JSON.parse(result.stdout || result.stderr) as { decision: Decision }
      assert.equal(result.status, code, result.stdout || result.stderr)
      assert.equal(report.decision.status, status)
    } finally {
      dispose()
    }
  }
})

test('one inventory traces a rendered heading and a job through their shared source', async () => {
  for (const [view, expected] of [
    ['selected', 'pass'],
    ['regression', 'reject'],
  ] as const) {
    const { root, config, dispose } = typeScriptProject(view)
    try {
      const current = await snapshot(root, config, false)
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
      current.verification = { profile: 'in-process-v1', workers: 1 }
      current.evidence = await collectEvidence(
        root,
        config,
        current.contracts,
        current.fingerprint,
        current.identity,
      )
      assert.deepEqual(
        current.evidence.checks.map(({ status }) => status),
        [expected === 'pass' ? 'passed' : 'failed', 'passed'],
      )
      assert.equal(evaluate(undefined, current, config.policy).status, expected)
    } finally {
      dispose()
    }
  }
})

test('inherited configuration bytes are evidence inputs even outside retained scope', () => {
  const { root, config, dispose } = typeScriptProject('selected')
  try {
    config.maintained = config.maintained.filter((file) => file !== 'app/generated/base.json')
    const files = inventory(root, config.maintained)
    const original = fingerprint(root, files, config)
    const inherited = join(root, 'app/generated/base.json')
    writeFileSync(inherited, readFileSync(inherited, 'utf8') + '\n')
    assert.notEqual(fingerprint(root, files, config), original)
    assert.deepEqual(inventory(root, config.maintained), files)
  } finally {
    dispose()
  }
})

test('a second compiler owner and a conflicting imported view block ancestry', async () => {
  const overlap = typeScriptProject('overlapping')
  const divergence = typeScriptProject('selected')
  try {
    const current = await snapshot(overlap.root, overlap.config, false)
    assert.match(
      current.source.problems.join('\n'),
      /screen\.tsx has multiple TypeScript project owners/,
    )
    assert.equal(evaluate(undefined, current, overlap.config.policy).status, 'incomplete')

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
