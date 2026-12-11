import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Decision, Evidence } from '../src/model.ts'
import { readConfig } from '../src/project.ts'
import { cliEnvironment, runCli } from './cli.ts'
import { previousReport, readinessProject, reportVerdicts } from './html-report-project.ts'

function project(
  t: TestContext,
  outcome: Decision['status'] = 'pass',
  app = trackedHandler(),
  missing: 'registration' | 'scenario' = 'registration',
) {
  const root = readinessProject(t, outcome, app, {
    missing,
    modulePackage: true,
    prefix: 'bonsai-html-cli-',
  })
  // The changed-cwd probes need the consuming project's real Node type dependencies.
  symlinkSync(
    fileURLToPath(new URL('../node_modules', import.meta.url)),
    join(root, 'node_modules'),
    'dir',
  )
  return root
}

function trackedHandler(imports: string[] = [], afterCall = '') {
  return `import { ${['appendFileSync', ...imports].join(', ')} } from 'node:fs'
export function ready() {
  appendFileSync(new URL('./handler-calls', import.meta.url), 'called\\n')
${afterCall}  return { status: 'ok' }
}
`
}

function invoke(root: string, args: string[], cwd?: string) {
  const result = runCli(['check', '--root', root, ...args], { cwd, timeout: 30000 })
  assert.equal(result.error, undefined, String(result.error))
  assert.equal(result.signal, null, result.stderr)
  return result
}

function checkJson(result: ReturnType<typeof invoke>, exitCode: number) {
  assert.equal(result.status, exitCode, result.stderr || result.stdout)
  assert.equal(result.stderr, '')
  return JSON.parse(result.stdout)
}

function preflightError(result: ReturnType<typeof invoke>) {
  assert.equal(result.status, 2, result.stderr || result.stdout)
  assert.equal(result.stdout, '')
  return JSON.parse(result.stderr)
}

function assertHandlerCalls(root: string, count: number) {
  const marker = join(root, 'handler-calls')
  if (count === 0) assert.equal(existsSync(marker), false)
  else assert.equal(readFileSync(marker, 'utf8'), 'called\n'.repeat(count))
}

function inspectHtml(path: string) {
  const html = readFileSync(path, 'utf8')
  assert.match(html, /^<!doctype html>/i)
  const data = /<script\b[^>]*\bid=["']bonsai-report-data["'][^>]*>([\s\S]*?)<\/script>/.exec(html)
  assert.ok(data, 'The standalone report embeds its own private data')
  assert.doesNotThrow(() => JSON.parse(data[1]))
}

const checkStatuses = (evidence?: Evidence) =>
  evidence?.checks.map(({ id, status }) => ({ id, status }))

test('redirected human report hints keep the full destination without terminal styling', (t) => {
  const root = project(t)
  const path = 'reports-with-a-long-directory-name/check-report.html'
  const result = runCli(['check', '--root', root, '--output', 'human', '--report', path], {
    env: cliEnvironment({ COLUMNS: '40', FORCE_COLOR: '1' }),
    timeout: 30000,
  })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.equal(result.stderr, `HTML report: ${join(root, path)}\n`)
  assert.equal(existsSync(join(root, path)), true)
})

for (const { outcome, checkExit } of reportVerdicts) {
  test(`default and explicit HTML preserve ${outcome} JSON and one handler execution per check`, (t) => {
    const root = project(t, outcome)
    const original = checkJson(invoke(root, ['--json']), checkExit)
    inspectHtml(join(root, '.bonsai', 'report.html'))
    const generated = invoke(root, ['--json', '--report', 'report.html'])
    const report = checkJson(generated, checkExit)
    assert.equal(generated.stdout.trim().split('\n').length, 1)
    assert.deepEqual(Object.keys(report).sort(), Object.keys(original).sort())
    assert.deepEqual(report.decision, original.decision)
    assert.equal(report.decision.status, outcome)
    assert.equal(report.snapshot.fingerprint, original.snapshot.fingerprint)
    assert.deepEqual(report.snapshot.source, original.snapshot.source)
    assert.deepEqual(report.snapshot.ancestry, original.snapshot.ancestry)
    assert.deepEqual(
      checkStatuses(report.snapshot.evidence),
      checkStatuses(original.snapshot.evidence),
    )
    inspectHtml(join(root, 'report.html'))
    assertHandlerCalls(root, outcome === 'incomplete' ? 0 : 2)
  })
}

test('effective policy files stay protected through a selected root alias before execution', (t) => {
  const root = project(t)
  const alias = root + '-alias'
  t.after(() => rmSync(alias, { force: true }))
  const policy = join(root, 'trusted-policy.json')
  const original = readFileSync(join(root, 'bonsai.json'))
  writeFileSync(policy, original)
  symlinkSync(root, alias, 'dir')
  const result = invoke(alias, ['--json', '--policy', policy, '--report', 'trusted-policy.json'])
  const error = preflightError(result)
  assert.equal(error.code, 'REPORT_PATH')
  assert.match(error.error, /effective policy file/)
  assert.deepEqual(readFileSync(policy), original)
  assertHandlerCalls(root, 0)
})

test('delivery revalidates an effective policy alias changed after report preflight', (t) => {
  const app = trackedHandler(
    ['symlinkSync', 'unlinkSync'],
    `\
  unlinkSync(new URL('./trusted-policy.json', import.meta.url))
  symlinkSync('report.html', new URL('./trusted-policy.json', import.meta.url))
`,
  )
  const root = project(t, 'pass', app)
  const policy = join(root, 'trusted-policy.json')
  writeFileSync(policy, readFileSync(join(root, 'bonsai.json')))
  writeFileSync(join(root, 'report.html'), previousReport)
  const result = invoke(root, ['--json', '--policy', policy, '--report', 'report.html'])
  assert.equal(result.status, 1, result.stderr || result.stdout)
  const report = JSON.parse(result.stdout)
  assert.equal(report.decision.status, 'pass')
  assert.equal(report.snapshot.evidence.checks[0].status, 'passed')
  const error = JSON.parse(result.stderr)
  assert.equal(error.code, 'REPORT_WRITE')
  assert.match(error.error, /effective policy file/)
  assert.equal(readFileSync(join(root, 'report.html'), 'utf8'), previousReport)
  assert.equal(readFileSync(policy, 'utf8'), previousReport)
  assertHandlerCalls(root, 1)
})

for (const { path, options } of [
  { path: '.bonsai/report.html', options: [] },
  { path: 'reports/check.html', options: ['--report', 'reports/check.html'] },
]) {
  test(`quiet HTML at ${path} follows the selected root and leaves both streams empty`, (t) => {
    const root = project(t)
    const caller = join(root, 'caller')
    mkdirSync(caller)
    const result = invoke(root, ['--quiet', ...options], caller)
    assert.equal(result.status, 0, result.stderr || result.stdout)
    assert.equal(result.stdout, '')
    assert.equal(result.stderr, '')
    inspectHtml(join(root, path))
    assert.equal(existsSync(join(caller, path)), false)
    assertHandlerCalls(root, 1)
  })
}

test('no-report leaves a fresh project without an artifact and preserves an existing report', (t) => {
  const root = project(t)
  const destination = join(root, '.bonsai', 'report.html')
  const original = checkJson(invoke(root, ['--no-report', '--json']), 0)
  assert.equal(existsSync(join(root, '.bonsai')), false)

  const report = checkJson(invoke(root, ['--json']), 0)
  assert.deepEqual(report.decision, original.decision)
  assert.equal(report.snapshot.fingerprint, original.snapshot.fingerprint)
  assert.deepEqual(report.snapshot.contracts, original.snapshot.contracts)
  inspectHtml(destination)
  const bytes = readFileSync(destination)

  const existing = invoke(root, ['--no-report', '--quiet'])
  assert.equal(existing.status, 0, existing.stderr || existing.stdout)
  assert.equal(existing.stdout, '')
  assert.equal(existing.stderr, '')
  assert.deepEqual(readFileSync(destination), bytes)
  assertHandlerCalls(root, 3)
})

test('the default destination cannot silently escape effective maintained scope', (t) => {
  const root = project(t)
  const config = readConfig(root)
  config.maintained.push('.bonsai')
  writeFileSync(join(root, 'bonsai.json'), JSON.stringify(config))
  const result = invoke(root, ['--json'])
  const error = preflightError(result)
  assert.equal(error.code, 'REPORT_PATH')
  assert.match(error.run, /--report PATH.*--no-report/)
  assertHandlerCalls(root, 0)
  assert.equal(existsSync(join(root, '.bonsai')), false)
  assert.deepEqual(readConfig(root), config)
})

test('saved exclusions permit an output directory without narrowing maintained source', (t) => {
  const root = project(t)
  mkdirSync(join(root, 'reports'))
  const config = readConfig(root)
  config.maintained.push('reports')
  config.exclude = ['reports/**']
  writeFileSync(join(root, 'bonsai.json'), JSON.stringify(config))
  const result = invoke(root, ['--json', '--report', 'reports/check.html'])
  assert.equal(result.status, 0, result.stderr || result.stdout)
  const report = JSON.parse(result.stdout)
  assert(report.snapshot.source.files.some(({ file }: { file: string }) => file === 'app.ts'))
  assert.equal(
    report.snapshot.source.files.some(({ file }: { file: string }) => file.startsWith('reports/')),
    false,
  )
  inspectHtml(join(root, 'reports/check.html'))
  assert.deepEqual(readConfig(root), config)
})

for (const destination of ['app.ts', 'linked-report.html']) {
  test(`maintained input stays intact before execution when reporting to ${destination}`, (t) => {
    const root = project(t)
    const source = join(root, 'app.ts')
    const original = readFileSync(source)
    if (destination === 'linked-report.html') symlinkSync(source, join(root, destination))
    const result = invoke(root, ['--json', '--report', destination])
    assert.equal(preflightError(result).status, 'incomplete')
    assert.deepEqual(readFileSync(source), original)
    assertHandlerCalls(root, 0)
    if (destination === 'linked-report.html')
      assert.equal(lstatSync(join(root, destination)).isSymbolicLink(), true)
  })
}

for (const { outcome, deliveryFailureExit } of reportVerdicts) {
  test(`a late artifact failure preserves the ${outcome} verdict and exits unsuccessfully`, (t) => {
    const app = trackedHandler(
      ['mkdirSync'],
      "  mkdirSync(new URL('./report.html', import.meta.url))\n",
    )
    const root = project(t, outcome, app, 'scenario')
    const result = invoke(root, ['--json', '--serial', '--report', 'report.html'])
    assert.equal(result.status, deliveryFailureExit, result.stderr || result.stdout)
    const report = JSON.parse(result.stdout)
    assert.equal(report.decision.status, outcome)
    assert.equal(report.snapshot.evidence.checks[0].status, 'passed')
    const error = JSON.parse(result.stderr)
    assert.equal(error.code, 'REPORT_WRITE')
    assert.match(error.error, /report\.html/)
    assert.equal(lstatSync(join(root, 'report.html')).isDirectory(), true)
    assertHandlerCalls(root, 1)
  })
}
