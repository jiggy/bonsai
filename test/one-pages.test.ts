import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Decision, Snapshot } from '../src/model.ts'
import { runCli } from './cli.ts'
import { createProject } from './project.ts'

test('a reviewed One page connects an action to the maintained TSX export', (t) => {
  const file = 'routes/preview.tsx'
  const augmentation = 'preview-types.ts#"widget"'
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
  const page = (attributes = '') =>
    `import * as Parts from "~/copy.ts"; import { Row } from "widget"; export default function Preview() { return <><Parts.title {...{}} /><Row base={1}${attributes} /></> }`
  const widget =
    'export interface Options {}\nexport declare function Row(props: {base: number} & { [K in keyof Options]: Options[K] }): any'
  const project = createProject({
    'package.json': '{"type":"module"}',
    'bunfig.toml': 'env = false\n',
    'tsconfig.json': JSON.stringify({
      include: ['routes'],
      typeAcquisition: { enable: true },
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
        paths: { '~/*': ['./*'] },
      },
    }),
    'node_modules/@types/bun/index.d.ts': 'export {}',
    'node_modules/react/package.json':
      '{"name":"react","exports":{"./jsx-runtime":"./jsx-runtime.d.ts"}}',
    'node_modules/react/jsx-runtime.d.ts': 'export namespace JSX { interface Element {} }',
    'node_modules/widget/package.json': '{"name":"widget","types":"./index.d.ts"}',
    'node_modules/widget/index.d.ts': widget,
    'preview-types.ts':
      'export {}; declare module "widget" { interface Options { spacing?: string } }',
    'bindings.ts':
      'import { open } from "./tests/preview-action.ts"; export const actions = { open: open }',
    'tests/preview-action.ts': 'export function open() { return { available: true } }',
    'copy.ts': 'function parts() { return { title: () => null } } export const { title } = parts()',
    'label.ts': [
      'type Caption = "Preview"',
      'export function label(value: Caption): Caption',
      'export function label(value: number): number',
      'export function label(value: string | number) { return value }',
    ].join('\n'),
    'routes/_layout.tsx':
      'import { label } from "~/label.ts"; export default function Layout() { const meta = { label }; return <>{meta.label("Preview")}</> }',
    [file]: page(' spacing="m"'),
    'preview.feature':
      'Feature: Open preview\n Scenario: Open\n  When I invoke "open" with {}\n  Then response "available" equals true\n',
    [buildInfo]: JSON.stringify(manifest),
  })
  t.after(project.dispose)
  project.config.exclude = ['node_modules']
  project.config.onePages = { buildInfo, actions: { open: '/preview' } }
  project.save()
  const check = () => {
    const result = runCli(['check', '--root', project.root, '--json', '--no-report'])
    assert.ok(result.stdout, result.stderr)
    const report = JSON.parse(result.stdout) as { snapshot: Snapshot; decision: Decision }
    return { status: result.status, ...report }
  }
  const connected = check()
  const observation = connected.snapshot.contracts.checks[0]!.id
  assert.equal(connected.snapshot.source.actions.open, `${file}#Preview`)
  assert.deepEqual(connected.snapshot.ancestry[`${file}#Preview`], [observation])
  assert.deepEqual(connected.snapshot.ancestry[augmentation], [observation])
  assert.ok(
    connected.snapshot.source.relationships.some(
      (edge) =>
        edge.from === `${file}#Preview` && edge.to === augmentation && edge.runtime === false,
    ),
  )
  assert.deepEqual(connected.snapshot.ancestry['tests/preview-action.ts#open'], [observation])
  assert.deepEqual(connected.snapshot.ancestry['routes/_layout.tsx#Layout'], [observation])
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
  assert.equal(connected.status, 0, connected.decision.violations.join('\n'))
  assert.equal(connected.snapshot.evidence?.complete, true)
  assert.equal(connected.snapshot.source.controlDepth?.complete, true)
  assert.equal(
    connected.snapshot.source.files.some(({ file }) => file === buildInfo),
    true,
  )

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
    'import { unrelated } from "../unrelated.ts"; export function open() { return { available: unrelated() } }',
  )
  project.config.maintained.push('unrelated.ts')
  project.save()
  const disconnected = check()
  assert.equal(disconnected.status, 1, disconnected.decision.violations.join('\n'))
  assert.ok(disconnected.snapshot.unrooted.includes('unrelated.ts#unrelated'))
  assert.ok(disconnected.snapshot.unrooted.includes(augmentation))
  assert.ok(
    (disconnected.snapshot.source.files.find(({ file }) => file === 'preview-types.ts')?.tokens ??
      0) > 0,
  )

  writeFileSync(
    join(project.root, buildInfo),
    JSON.stringify({
      ...manifest,
      pathToRoute: { '/preview': './different.tsx' },
    }),
  )
  const mismatch = check()
  assert.equal(mismatch.status, 2, mismatch.decision.violations.join('\n'))
  assert.equal(mismatch.snapshot.ancestry[`${file}#Preview`], undefined)
  assert.equal(mismatch.snapshot.ancestry['routes/_layout.tsx#Layout'], undefined)
  assert.ok(
    mismatch.snapshot.source.problems.some((problem) => problem.includes('One page /preview')),
  )

  writeFileSync(join(project.root, buildInfo), JSON.stringify(manifest))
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

test('a One journey requires matching evidence from each occurrence and roots both pages', (t) => {
  const buildInfo = 'dist/buildInfo.json'
  const start = './start+ssg.tsx'
  const destination = './studio/preview+spa.tsx'
  const document = 'dist/client/start.html'
  const chunk = 'dist/client/assets/preview.js'
  const manifest = {
    oneOptions: { router: { root: 'routes' } },
    manifest: {
      pageRoutes: [
        { urlPath: '/start', file: start, type: 'ssg', layouts: [{ contextKey: './_layout.tsx' }] },
        {
          urlPath: '/studio/preview',
          file: destination,
          type: 'spa',
          layouts: [{ contextKey: './studio/_layout.tsx' }],
        },
      ],
    },
    pathToRoute: { '/start': start, '/studio/preview': destination },
    routeToBuildInfo: {
      [start]: { htmlPath: '/start.html' },
      [destination]: { clientJsPath: chunk },
    },
  }
  const action = (fault = '') => `
import { createHash } from 'node:crypto'
import { readFileSync, appendFileSync } from 'node:fs'
let previous: unknown
export function open(input: unknown, journey: unknown) {
  const digest = (file: string) => createHash('sha256')
    .update(readFileSync(new URL('../' + file, import.meta.url))).digest('hex')
  const url = 'http://127.0.0.1/studio/preview?from=start'
  const receipt = {
    journey, opened: 'http://127.0.0.1/start', activatedHref: url, arrivedUrl: url,
    manifestDigest: digest('${buildInfo}'), documentDigest: digest('${document}'),
    chunkDigest: digest('${chunk}'),
  }
  ${fault}
  previous = receipt
  return { available: true, 'one-page-journey': receipt }
}`
  const project = createProject({
    'package.json': '{"type":"module"}',
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        target: 'ESNext',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        allowImportingTsExtensions: true,
        types: ['bun'],
        paths: { '~/*': ['./*'] },
      },
    }),
    'node_modules/@types/bun/index.d.ts': `
declare module 'node:crypto' { export const createHash: any }
declare module 'node:fs' { export const readFileSync: any; export const appendFileSync: any }
`,
    'bindings.ts': 'import { open } from "./tests/open.ts"; export const actions = { open: open }',
    'tests/open.ts': action(),
    'routes/start+ssg.tsx': 'export default function Start() { return null }',
    'routes/_layout.tsx': 'export default function Layout() { return null }',
    'routes/studio/preview+spa.tsx': 'export default function Preview() { return null }',
    'routes/studio/_layout.tsx': 'export default function Studio() { return null }',
    'preview.feature': `Feature: Open preview
 Scenario: Use the preview link twice
  When I invoke "open" with {}
  Then response "available" equals true
  When I invoke "open" with {}
  Then response "available" equals true
`,
    [buildInfo]: JSON.stringify(manifest),
    [document]: '<a href="/studio/preview?from=start">Preview</a>',
    [chunk]: 'export const page = "Preview"',
  })
  t.after(project.dispose)
  project.config.exclude = ['node_modules']
  project.config.maintained = project.config.maintained.filter(
    (file) => file !== document && file !== chunk,
  )
  project.config.onePages = { buildInfo, actions: { open: ['/start', '/studio/preview'] } }
  project.save()
  const write = (file: string, value: string) => writeFileSync(join(project.root, file), value)
  const check = (status: number, ...args: string[]) => {
    const result = runCli(['check', '--root', project.root, '--json', '--no-report', ...args])
    assert.ok(result.stdout, result.stderr)
    const report = JSON.parse(result.stdout) as { snapshot: Snapshot; decision: Decision }
    assert.equal(result.status, status, report.decision.violations.join('\n'))
    return report
  }
  const passing = check(0)
  const observations = passing.snapshot.contracts.checks.map(({ id }) => id)
  for (const component of [
    'routes/start+ssg.tsx#Start',
    'routes/_layout.tsx#Layout',
    'routes/studio/preview+spa.tsx#Preview',
    'routes/studio/_layout.tsx#Studio',
    'tests/open.ts#open',
  ])
    assert.deepEqual(passing.snapshot.ancestry[component], observations)
  assert.equal(passing.decision.surface, 1)
  assert.equal(passing.snapshot.evidence?.onePageJourneys?.verified.length, 2)
  assert.equal(check(0, '--serial').snapshot.evidence?.onePageJourneys?.verified.length, 2)

  for (const fault of [
    'if (previous) return { available: true, "one-page-journey": previous }',
    'return { available: true }',
    'receipt.opened = "http://127.0.0.2/start"',
    'receipt.arrivedUrl = url + "&wrong=true"',
    'receipt.chunkDigest = "0".repeat(64)',
  ]) {
    write('tests/open.ts', action(fault))
    const incomplete = check(2)
    assert.ok(incomplete.snapshot.evidence?.checks.every(({ status }) => status === 'passed'))
    assert.match(
      incomplete.decision.violations.join('\n'),
      /journey receipts are missing or mismatched/,
    )
  }
  write(
    'tests/open.ts',
    action('if (previous) return { available: true, "one-page-journey": previous }'),
  )
  assert.equal(check(2, '--serial').snapshot.evidence?.onePageJourneys?.verified.length, 1)
  write('tests/open.ts', action(`appendFileSync(new URL('../${chunk}', import.meta.url), ' ')`))
  assert.match(check(2).decision.violations.join('\n'), /build output changed during verification/)
  write('tests/open.ts', action())
  rmSync(join(project.root, chunk))
  assert.match(check(2).decision.violations.join('\n'), /preview\.js/)
  write(chunk, 'export const page = "Preview"')

  const routes = manifest.manifest.pageRoutes
  for (const pageRoutes of [routes.slice(0, 1), [...routes, routes[0]!]]) {
    write(buildInfo, JSON.stringify({ ...manifest, manifest: { pageRoutes } }))
    const invalid = check(2)
    assert.equal(invalid.snapshot.source.actions.open, undefined)
    assert.equal(invalid.snapshot.ancestry['routes/start+ssg.tsx#Start'], undefined)
  }
  write(buildInfo, JSON.stringify(manifest))
  write('unused.ts', 'export function unused() { return null }')
  project.config.maintained.push('unused.ts')
  project.save()
  write('tests/open.ts', `import { unused } from '../unused.ts'\n${action('unused()')}`)
  const disconnected = check(1).snapshot
  assert.ok(disconnected.unrooted.includes('unused.ts#unused'))
  assert.ok(disconnected.source.files.find(({ file }) => file === 'unused.ts')?.tokens)
})
