import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cliEnvironment, runCli } from './cli.ts'
import {
  previousReport,
  readinessProject,
  reportProject,
  reportVerdicts,
} from './html-report-project.ts'

// Dispatch the already registered command deadline only after report projection
// begins. No CPU-dependent sleep decides whether the check reached delivery.
const preload = `import { createRequire, syncBuiltinESMExports } from 'node:module'
const require = createRequire(import.meta.url)
const fs = require('node:fs')
const read = fs.readFileSync
const write = fs.writeFileSync
const schedule = globalThis.setTimeout
let deadline
let dispatched = false
if (process.argv[1]?.endsWith('/src/cli.ts')) {
  globalThis.setTimeout = function (callback, delay, ...args) {
    if (!deadline && typeof callback === 'function' && delay > 20000) deadline = callback
    return schedule(callback, delay, ...args)
  }
  fs.readFileSync = function (path, ...args) {
    const text = Reflect.apply(read, fs, [path, ...args])
    if (!dispatched && String(path).endsWith('/src/report/template.html')) {
      dispatched = true
      queueMicrotask(() => {
        if (!deadline) throw new Error('Command deadline was not registered')
        write(process.env.BONSAI_REPORT_TIMEOUT_MARKER, 'deadline dispatched')
        deadline()
      })
    }
    return text
  }
  syncBuiltinESMExports()
}
`

function installDeadlinePreload(root: string, markerName: string) {
  const path = join(root, 'report-timeout.js')
  writeFileSync(path, preload)
  const marker = join(root, markerName)
  const env = cliEnvironment({
    BONSAI_REPORT_TIMEOUT_MARKER: marker,
    BUN_OPTIONS: [process.env.BUN_OPTIONS, `--preload=${path}`].filter(Boolean).join(' '),
  })
  return { marker, env }
}

for (const { outcome, checkExit, deliveryFailureExit } of reportVerdicts) {
  test(`delivery timeout preserves the ${outcome} verdict and matching exit code`, (t) => {
    const root = readinessProject(
      t,
      outcome,
      "export function ready() { return { status: 'ok' } }\n",
      { missing: 'scenario', prefix: 'bonsai-report-timeout-' },
    )
    const command = ['check', '--root', root, '--serial', '--json']
    const deadline = ['--timeout', '30']
    const options = { cwd: root, timeout: 45000 }
    const control = runCli([...command, ...deadline], options)
    assert.equal(control.error, undefined, String(control.error))
    assert.equal(control.signal, null, control.stderr)
    assert.notEqual(control.stdout, '', control.stderr)
    const controlReport = JSON.parse(control.stdout)
    assert.equal(
      control.status,
      checkExit,
      JSON.stringify({
        decision: controlReport.decision,
        sourceProblems: controlReport.snapshot.source.problems,
        contractProblems: controlReport.snapshot.contracts.problems,
        stderr: control.stderr,
      }),
    )
    assert.equal(controlReport.decision.status, outcome)
    const { marker, env } = installDeadlinePreload(root, 'timeout-dispatched')
    const destination = join(root, 'report.html')
    writeFileSync(destination, previousReport)
    const result = runCli([...command, '--report', 'report.html', ...deadline], { ...options, env })
    assert.equal(result.error, undefined, String(result.error))
    assert.equal(result.signal, null, result.stderr)
    assert.equal(
      existsSync(marker),
      true,
      'The positive marker proves the deadline dispatched during HTML delivery: ' +
        (result.stderr || result.stdout).slice(0, 2000),
    )
    assert.equal(result.status, deliveryFailureExit, result.stderr || result.stdout)
    assert.equal(JSON.parse(result.stdout).decision.status, outcome)
    const error = JSON.parse(result.stderr)
    assert.equal(error.code, 'TIMEOUT')
    assert.equal(error.exit_code, deliveryFailureExit)
    assert.equal(readFileSync(destination, 'utf8'), previousReport)
    assert.equal(
      readdirSync(root).some((path) => path.startsWith('.bonsai-report-')),
      false,
    )
  })
}

test('the absolute deadline-dispatch preload observes named filesystem imports from another cwd', (t) => {
  const root = reportProject(t)
  mkdirSync(join(root, 'src', 'report'), { recursive: true })
  const { marker, env } = installDeadlinePreload(root, 'deadline-marker')
  writeFileSync(join(root, 'src', 'report', 'template.html'), '<!doctype html>')
  writeFileSync(
    join(root, 'src', 'cli.ts'),
    `import { readFileSync } from 'node:fs'
const timer = setTimeout(() => { process.exitCode = 7 }, 30000)
readFileSync(new URL('./report/template.html', import.meta.url), 'utf8')
await new Promise(resolve => setImmediate(resolve))
clearTimeout(timer)
`,
  )
  const result = spawnSync(process.execPath, [join(root, 'src', 'cli.ts')], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8',
  })
  assert.equal(result.status, 7, result.stderr)
  assert.equal(readFileSync(marker, 'utf8'), 'deadline dispatched')
})
