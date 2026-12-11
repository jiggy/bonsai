import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Decision, Snapshot } from '../src/model.ts'
import { runCli } from './cli.ts'
import { createProject } from './project.ts'

test('a literal action traces maintained React TSX and its dependencies', (t) => {
  const file = 'views/preview.tsx'
  const augmentation = 'preview-types.ts#"widget"'
  const page = (attributes = '') =>
    `import * as Parts from "../copy.ts"; import { Row } from "widget"; import Layout from "./layout.tsx"; export default function Preview() { return <><Layout /><Parts.title {...{}} /><Row base={1}${attributes} /></> }`
  const widget =
    'export interface Options {}\nexport declare function Row(props: {base: number} & { [K in keyof Options]: Options[K] }): any'
  const project = createProject({
    'package.json': '{"type":"module"}',
    'bunfig.toml': 'env = false\n',
    'tsconfig.json': JSON.stringify({
      include: ['views'],
      compilerOptions: {
        target: 'ESNext',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        allowImportingTsExtensions: true,
        lib: ['dom', 'esnext'],
        types: ['bun'],
        esModuleInterop: true,
        allowArbitraryExtensions: true,
        strictFunctionTypes: false,
      },
    }),
    'node_modules/@types/bun/index.d.ts': 'export {}',
    'node_modules/react/package.json': JSON.stringify({
      name: 'react',
      type: 'module',
      exports: {
        './jsx-runtime': { types: './jsx-runtime.d.ts', default: './jsx-runtime.js' },
        './jsx-dev-runtime': './jsx-runtime.js',
      },
    }),
    'node_modules/react/jsx-runtime.d.ts': 'export namespace JSX { interface Element {} }',
    'node_modules/react/jsx-runtime.js':
      'export const Fragment = Symbol(); export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const jsxDEV = jsx',
    'node_modules/widget/package.json':
      '{"name":"widget","type":"module","types":"./index.d.ts","main":"./index.js"}',
    'node_modules/widget/index.d.ts': widget,
    'node_modules/widget/index.js': 'export function Row() { return null }',
    'preview-types.ts':
      'export {}; declare module "widget" { interface Options { spacing?: string } }',
    'bindings.ts':
      'import { open } from "./preview-action.ts"; export const actions = { open: open }',
    'preview-action.ts':
      'import Preview from "./views/preview.tsx"; export function open() { const preview = Preview() as { props: { children: unknown[] } }; return { available: preview.props.children.length === 3 } }',
    'copy.ts': 'function parts() { return { title: () => null } } export const { title } = parts()',
    'label.ts': [
      'type Caption = "Preview"',
      'export function label(value: Caption): Caption',
      'export function label(value: number): number',
      'export function label(value: string | number) { return value }',
    ].join('\n'),
    'views/layout.tsx':
      'import { label } from "../label.ts"; export default function Layout() { const meta = { label }; return <>{meta.label("Preview")}</> }',
    [file]: page(' spacing="m"'),
    'preview.feature':
      'Feature: Open preview\n Scenario: Open\n  When I invoke "open" with {}\n  Then response "available" equals true\n',
  })
  t.after(project.dispose)
  project.config.exclude = ['node_modules']
  project.save()
  const check = () => {
    const result = runCli(['check', '--root', project.root, '--json', '--no-report'])
    assert.ok(result.stdout, result.stderr)
    const report = JSON.parse(result.stdout) as { snapshot: Snapshot; decision: Decision }
    return { status: result.status, ...report }
  }
  const connected = check()
  assert.equal(connected.status, 0, connected.decision.violations.join('\n'))
  const observation = connected.snapshot.contracts.checks[0]!.id
  assert.equal(connected.snapshot.source.actions.open, 'preview-action.ts#open')
  assert.deepEqual(connected.snapshot.ancestry[`${file}#Preview`], [observation])
  assert.deepEqual(connected.snapshot.ancestry[augmentation], [observation])
  assert.ok(
    connected.snapshot.source.relationships.some(
      (edge) =>
        edge.from === `${file}#Preview` && edge.to === augmentation && edge.runtime === false,
    ),
  )
  assert.deepEqual(connected.snapshot.ancestry['views/layout.tsx#Layout'], [observation])
  assert.deepEqual(connected.snapshot.ancestry['label.ts#label'], [observation])
  assert.deepEqual(connected.snapshot.ancestry['label.ts#Caption'], [observation])
  assert.equal(
    connected.snapshot.source.components.filter(({ id }) => id === 'label.ts#label').length,
    1,
  )
  assert.ok(
    connected.snapshot.source.relationships.some(
      (edge) =>
        edge.from === 'label.ts#label' && edge.to === 'label.ts#Caption' && edge.runtime === false,
    ),
  )
  const pattern = connected.snapshot.source.components.find(
    (component) => component.file === 'copy.ts' && component.name.startsWith('<binding:'),
  )
  assert.ok(pattern)
  assert.deepEqual(connected.snapshot.ancestry[pattern.id], [observation])
  assert.ok(
    connected.snapshot.source.relationships.some(
      (edge) => edge.from === `${file}#Preview` && edge.to === pattern.id && edge.runtime !== false,
    ),
  )
  assert.equal(connected.snapshot.evidence?.complete, true)
  assert.equal(connected.snapshot.source.controlDepth?.complete, true)

  const assetTypes = 'passive-assets.d.ts'
  const assetModule = `${assetTypes}#"*.brochure"`
  writeFileSync(
    join(project.root, assetTypes),
    'declare module "*.brochure" { const location: string; export default location }',
  )
  project.config.maintained.push(assetTypes)
  project.save()
  const unusedAsset = check()
  assert.equal(unusedAsset.status, 1, unusedAsset.decision.violations.join('\n'))
  assert.equal(unusedAsset.snapshot.evidence?.complete, true)
  assert.ok(unusedAsset.snapshot.unrooted.includes(assetModule))
  const assetTokens = (snapshot: Snapshot) =>
    snapshot.source.files.find(({ file }) => file === assetTypes)?.tokens ?? 0
  assert.ok(assetTokens(unusedAsset.snapshot) > 0)

  const widgetTypes = join(project.root, 'node_modules/widget/index.d.ts')
  writeFileSync(
    widgetTypes,
    widget + '\nexport type Asset = typeof import("./external.brochure").default',
  )
  const externalAsset = check()
  assert.equal(externalAsset.status, 2, externalAsset.decision.violations.join('\n'))
  assert.ok(
    externalAsset.snapshot.source.problems.includes(`Unsupported declaration: ${assetModule}`),
  )
  writeFileSync(widgetTypes, widget)

  writeFileSync(
    join(project.root, file),
    'import "./preview.\\u0062rochure"; ' + page(' spacing="m"'),
  )
  const usedAsset = check()
  assert.equal(usedAsset.status, 2, usedAsset.decision.violations.join('\n'))
  assert.ok(usedAsset.snapshot.source.problems.includes(`Unsupported declaration: ${assetModule}`))
  assert.equal(assetTokens(usedAsset.snapshot), assetTokens(unusedAsset.snapshot))

  writeFileSync(join(project.root, file), page())
  writeFileSync(join(project.root, 'unrelated.ts'), 'export function unrelated() { return true }')
  writeFileSync(
    join(project.root, 'tests/preview-action.ts'),
    'import Preview from "../views/preview.tsx"; import { unrelated } from "../unrelated.ts"; export function checkPreview() { return Preview() && unrelated() }',
  )
  project.config.maintained.push('unrelated.ts', 'tests/preview-action.ts')
  project.save()
  const disconnected = check()
  assert.equal(disconnected.status, 1, disconnected.decision.violations.join('\n'))
  assert.ok(disconnected.snapshot.unrooted.includes('unrelated.ts#unrelated'))
  assert.ok(disconnected.snapshot.unrooted.includes(augmentation))
  assert.ok(
    (disconnected.snapshot.source.files.find(({ file }) => file === 'preview-types.ts')?.tokens ??
      0) > 0,
  )

  project.config.maintained = project.config.maintained.filter((path) => path !== 'bunfig.toml')
  project.save()
  const unmeasuredBunfig = check()
  assert.equal(unmeasuredBunfig.status, 2, unmeasuredBunfig.decision.violations.join('\n'))
  assert.ok(unmeasuredBunfig.snapshot.source.problems.some((problem) => problem.includes('bunfig')))

  project.config.maintained.push('bunfig.toml')
  project.config.maintained = project.config.maintained.filter((path) => path !== 'tsconfig.json')
  project.save()
  const missingConfig = check()
  assert.equal(missingConfig.status, 2, missingConfig.decision.violations.join('\n'))
  assert.ok(
    missingConfig.snapshot.source.problems.some((problem) => problem.includes('tsconfig.json')),
  )
})
