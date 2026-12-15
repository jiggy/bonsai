import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const checker = resolve(process.argv[2] ?? '.')
const expectedSha = process.argv[3]
function git(...args: string[]) {
  const result = spawnSync('git', ['-C', checker, ...args], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}
const sha = git('rev-parse', 'HEAD')
assert.equal(sha, expectedSha, 'Use the approved candidate checkout and full SHA')
assert.equal(git('status', '--porcelain', '--untracked-files=no'), '')
const output = process.env.QUALIFICATION_OUTPUT ?? import.meta.dir
mkdirSync(output, { recursive: true })
const run = mkdtempSync(join(output, 'run-'))
console.log(JSON.stringify({ sha, bun: Bun.version, run }))

const shared = 'shared/availability.ts'
const component = shared + '#availableUnits'
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'
const variants = [
  { name: 'config-dir', configDir: true },
  { name: 'standard', expectedDecision: 'pass', expectedExit: 0 },
  { name: 'regression', expectedDecision: 'reject', expectedExit: 1 },
  { name: 'ambiguous-ownership', expectedDecision: 'incomplete', expectedExit: 2 },
  { name: 'analysis-disagreement', expectedDecision: 'incomplete', expectedExit: 2 },
  { name: 'runtime-disagreement', expectedDecision: 'incomplete', expectedExit: 2 },
] as const
const outcomes: unknown[] = []
const failures: unknown[] = []
for (const variant of variants) {
  const { name } = variant
  const root = join(run, name)
  const app = 'app/tsconfig.json'
  const jobs = 'jobs/tsconfig.json'
  const preview = 'app/preview.json'
  const overlap = name === 'ambiguous-ownership'
  const mismatch = name === 'analysis-disagreement'
  const runtimeMismatch = name === 'runtime-disagreement'
  const sources: Record<string, string> = {
    'package.json': json({ type: 'module' }),
    'availability.feature': `Feature: Stock availability
  A shopper needs to know whether a product can be ordered.
  The warehouse needs an export that excludes reserved units and never contains a negative quantity.

  Scenario: Offer a product with one unit remaining
    When I invoke "viewStock" with {"onHand":3,"reserved":2}
    Then response "heading" equals "In stock"

  Scenario: Mark a fully reserved product as sold out
    When I invoke "viewStock" with {"onHand":3,"reserved":3}
    Then response "heading" equals "Sold out"

  Scenario: Export only unreserved units
    When I invoke "exportStock" with {"onHand":3,"reserved":2}
    Then response "csv" equals "available,1"

  Scenario: Export zero after reservations exceed physical stock
    When I invoke "exportStock" with {"onHand":3,"reserved":5}
    Then response "csv" equals "available,0"
`,
    'bindings.ts': `import { viewStock } from './app/stock.tsx'
import { exportStock } from './jobs/export.ts'
export const actions = { viewStock: viewStock, exportStock: exportStock }
`,
    'config/app-base.json': json({ compilerOptions: {
      target: 'ES2023', module: 'Preserve', moduleResolution: 'Bundler', jsx: 'react-jsx',
      jsxImportSource: '@fixture/markup', allowImportingTsExtensions: true,
      paths: { '@stock/availability': ['configDir' in variant ? '${configDir}/../shared/availability.ts' : '../shared/availability.ts'] },
    } }),
    [app]: json({ extends: '../config/app-base.json', files: ['stock.tsx', '../shared/availability.ts'] }),
    [jobs]: json({
      compilerOptions: {
        target: 'ES2023', module: 'NodeNext', moduleResolution: 'NodeNext',
        allowImportingTsExtensions: true,
        ...(mismatch && { paths: { '@stock/availability': ['./alternate.ts'] } }),
      },
      files: mismatch ? ['export.ts', 'alternate.ts'] : ['export.ts'],
    }),
    [shared]: `export function availableUnits(onHand: number, reserved: number) {
  return Math.max(0, onHand - reserved)
}
`,
    'app/stock.tsx': `import { availableUnits } from '@stock/availability'
export function viewStock({ onHand, reserved }: { onHand: number; reserved: number }) {
  return <h1>{availableUnits(onHand, reserved) ${name === 'regression' ? '>=' : '>'} 0 ? 'In stock' : 'Sold out'}</h1>
}
`,
    'jobs/export.ts': `import { availableUnits } from '${mismatch ? '@stock/availability' : '../shared/availability.js'}'
export function exportStock({ onHand, reserved }: { onHand: number; reserved: number }) {
  return { csv: 'available,' + availableUnits(onHand, reserved) }
}
`,
  }
  if (overlap) sources[preview] = json({ extends: './tsconfig.json' })
  if (mismatch) sources['jobs/alternate.ts'] = sources[shared]!
  const config = json({
    maintained: [...Object.keys(sources), 'bonsai.json'],
    bindings: 'bindings.ts',
    typescript: { projects: [app, jobs, ...(overlap ? [preview] : [])], runtime: app },
    policy: { bootstrap: 1200, bootstrapSurface: 1, perDoubling: 100, hardLimit: 1600, maxFeedbackMs: 15000 },
  })
  const installed = {
    ...(runtimeMismatch && { 'shared/availability.js': sources[shared]!.replaceAll(': number', '') }),
    'app/node_modules/@fixture/markup/package.json': json({
      name: '@fixture/markup', type: 'module', exports: {
        './jsx-runtime': { types: './jsx.d.ts', default: './jsx.js' },
        './jsx-dev-runtime': './jsx.js',
      },
    }),
    'app/node_modules/@fixture/markup/jsx.d.ts': `export namespace JSX {
  interface Element { heading: string }
  interface IntrinsicElements { h1: { children: string } }
}
`,
    'app/node_modules/@fixture/markup/jsx.js': `export const jsx = (_tag, { children }) => ({ heading: children })
export const jsxs = jsx
export const jsxDEV = jsx
`,
  }
  for (const [file, contents] of Object.entries({ ...sources, ...installed, 'bonsai.json': config })) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, contents)
  }

  const cli = join(checker, 'src/cli.ts')
  const command = [process.execPath, cli, 'check', '--root', root, '--serial', '--no-report', '--json']
  const result = spawnSync(command[0]!, command.slice(1), {
    cwd: checker, encoding: 'utf8', timeout: 30000,
    env: { ...process.env, BONSAI_ROOT: undefined, BONSAI_BASE: undefined, BONSAI_POLICY: undefined, BUN_OPTIONS: undefined, NO_COLOR: '1', CI: '1' },
  })
  writeFileSync(join(run, `${name}.stdout.json`), result.stdout ?? '')
  writeFileSync(join(run, `${name}.stderr.txt`), result.stderr ?? '')
  try {
    if (result.error) throw result.error
    const { decision, snapshot } = JSON.parse(result.stdout || result.stderr)
    const checks = snapshot.contracts.checks
    const ancestry = snapshot.ancestry[component] ?? []
    const inventory = snapshot.source.files.filter(({ file }: { file: string }) => file === shared)
    const evidence = snapshot.evidence?.checks ?? []
    const outcome = {
      name, command, status: result.status, decision, analysis: snapshot.analysis,
      sourceProblems: snapshot.source.problems, unrooted: snapshot.unrooted,
      actions: snapshot.source.actions, component, ancestry, inventory, checks,
      verification: snapshot.verification, evidenceComplete: snapshot.evidence?.complete, evidence,
    }
    outcomes.push(outcome)
    assert.equal(decision.surface, 2)
    assert.equal(decision.ceiling, 1300)
    assert.equal(checks.length, 4)
    if ('expectedDecision' in variant) {
      assert.equal(decision.status, variant.expectedDecision)
      assert.equal(result.status, variant.expectedExit)
    }
    if (decision.status !== 'incomplete') {
      assert.equal(snapshot.analysis.status, 'complete')
      assert.deepEqual(snapshot.unrooted, [])
      assert.deepEqual(new Set(ancestry), new Set(checks.map(({ id }: { id: string }) => id)))
      assert.equal(inventory.length, 1)
      assert.ok(inventory[0].tokens > 0)
      assert.equal(snapshot.evidence.complete, true)
      assert.deepEqual(evidence.map(({ status }: { status: string }) => status),
        ['passed', name === 'regression' ? 'failed' : 'passed', 'passed', 'passed'])
    }
    if (overlap) assert.match(snapshot.source.problems.join('\n'), /multiple TypeScript project owners/)
    if (mismatch) assert.match(snapshot.source.problems.join('\n'), /TypeScript projects resolve different dependencies in jobs\/export\.ts/)
    if (runtimeMismatch) assert.match(snapshot.source.problems.join('\n'), /Bun and TypeScript resolve \.\.\/shared\/availability\.js differently in jobs\/export\.ts/)
    if (overlap || mismatch || runtimeMismatch) assert.equal(evidence.some(({ status }: { status: string }) => status === 'passed'), false)
  } catch (error) {
    failures.push({ name, command, status: result.status, error: String(error) })
  }
}
writeFileSync(join(run, 'summary.json'), json({ sha, bun: Bun.version, outcomes, failures }))
for (const { name, status, decision, sourceProblems, inventory, ancestry, evidence } of outcomes as any[]) {
  console.log(JSON.stringify({ name, status, decision, sourceProblems, inventory, ancestry, evidence }))
}
if (failures.length) console.error(failures)
process.exitCode = failures.length ? 1 : 0
