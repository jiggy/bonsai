import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Snapshot } from '../src/model.ts'
import { runCli } from './cli.ts'
import { createProject } from './project.ts'

test('a reviewed One page connects an action to the maintained TSX export', (t) => {
  const file = 'routes/preview.tsx'
  const buildInfo = 'dist/buildInfo.json'
  const entry = './preview.tsx'
  const manifest = {
    oneOptions: { router: { root: 'routes' } },
    manifest: {
      pageRoutes: [
        {
          urlPath: '/preview',
          file: entry,
          type: 'spa',
          layouts: [{ contextKey: './_layout.tsx' }],
        },
      ],
    },
    pathToRoute: { '/preview': entry },
  }
  const project = createProject({
    'package.json': '{"type":"module"}',
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        target: 'ESNext',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        paths: { '~/*': ['./*'] },
      },
    }),
    'bindings.ts': 'import { open } from "./preview-action.ts"; export const actions = { open }',
    'preview-action.ts': 'export function open() { return { available: true } }',
    'copy.ts': 'export function previewTitle() { return "Preview" }',
    'routes/_layout.tsx': 'export default function Layout() { return null }',
    [file]:
      'import { previewTitle } from "~/copy.ts"; export default function Preview() { return previewTitle() }',
    'preview.feature':
      'Feature: Open preview\n Scenario: Open\n  When I invoke "open" with {}\n  Then response "available" equals true\n',
    [buildInfo]: JSON.stringify(manifest),
  })
  t.after(project.dispose)
  project.config.onePages = { buildInfo, actions: { open: '/preview' } }
  project.save()
  const check = () => {
    const result = runCli(['check', '--root', project.root, '--json', '--no-report'])
    const report = JSON.parse(result.stdout) as { snapshot: Snapshot }
    return { ...result, snapshot: report.snapshot }
  }
  const connected = check()
  assert.equal(connected.status, 0, connected.stderr || connected.stdout)
  const observation = connected.snapshot.contracts.checks[0]!.id
  assert.deepEqual(connected.snapshot.ancestry[`${file}#Preview`], [observation])
  assert.deepEqual(connected.snapshot.ancestry['routes/_layout.tsx#Layout'], [observation])
  assert.deepEqual(connected.snapshot.ancestry['copy.ts#previewTitle'], [observation])
  assert.equal(connected.snapshot.evidence?.complete, true)
  assert.equal(
    connected.snapshot.source.files.some(({ file }) => file === buildInfo),
    true,
  )

  writeFileSync(
    join(project.root, buildInfo),
    JSON.stringify({
      ...manifest,
      pathToRoute: { '/preview': './different.tsx' },
    }),
  )
  const mismatch = check()
  assert.equal(mismatch.status, 2, mismatch.stderr || mismatch.stdout)
  assert.equal(mismatch.snapshot.ancestry[`${file}#Preview`], undefined)
  assert.equal(mismatch.snapshot.ancestry['routes/_layout.tsx#Layout'], undefined)
  assert.ok(
    mismatch.snapshot.source.problems.some((problem) => problem.includes('One page /preview')),
  )
})
