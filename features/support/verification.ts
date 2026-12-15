import { existsSync, readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { invoke, startCli } from './cli.ts'
import { project, write } from './project.ts'

type Input = {
  case:
    | 'required-calls'
    | 'crash'
    | 'timeout'
    | 'cancel'
    | 'source-change'
    | 'evidence-tamper'
    | 'file-package'
    | 'stale-file-package'
}
type Event = { kind: 'start' | 'finish'; id: number; pid: number }

function alive(pid: number) {
  try {
    process.kill(pid, 0)
    if (process.platform === 'linux') {
      const state = readFileSync(`/proc/${pid}/stat`, 'utf8')
      if (state.slice(state.lastIndexOf(')') + 2).startsWith('Z ')) return false
    }
    return true
  } catch (error) {
    if (['ESRCH', 'ENOENT'].includes((error as NodeJS.ErrnoException).code ?? '')) return false
    throw error
  }
}

async function until(predicate: () => boolean, timeoutMs = 1500) {
  const deadline = performance.now() + timeoutMs
  while (!predicate() && performance.now() < deadline) await delay(5)
  return predicate()
}

export function startedAfterInterruption(events: readonly Event[], startCount: number) {
  return events
    .filter((event) => event.kind === 'start')
    .slice(startCount)
    .map((event) => event.id)
    .sort((a, b) => a - b)
}

function blockedProject(kind: Input['case']) {
  const count = kind === 'required-calls' ? 3 : availableParallelism() + 1
  const capacity = Math.min(availableParallelism(), count)
  const fixture = project(
    {
      'handler.ts': `import { appendFileSync, existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const wait = new Int32Array(new SharedArrayBuffer(4))
export function run(input: { id: number }) {
  const file = (name: string) => fileURLToPath(new URL(name, import.meta.url))
  appendFileSync(file('events'), JSON.stringify({kind:'start', id:input.id, pid:process.pid}) + '\\n')
  while (!existsSync(file('release-' + input.id))) {
    ${kind === 'crash' ? "if (existsSync(file('crash-' + input.id))) process.exit(17)" : ''}
    Atomics.wait(wait, 0, 0, 5)
  }
  appendFileSync(file('events'), JSON.stringify({kind:'finish', id:input.id, pid:process.pid}) + '\\n')
  writeFileSync(file('finished-' + input.id), 'done')
  return { id:input.id }
}
`,
      'bindings.ts': "import { run } from './handler.ts'\nexport const actions = { 'run': run }\n",
      'verification.feature':
        'Feature: Independent required calls\n' +
        Array.from({ length: count }, (_, index) => {
          // Failure arrangements deliberately do not start with the lowest input IDs.
          const id = kind === 'required-calls' ? index : count - index - 1
          return `Scenario: Input ${id}\n When I invoke "run" with {"id":${id}}\n Then response "id" equals ${id}\n`
        }).join('\n'),
    },
    // This consuming fixture tests expiry, not a particular duration. Keep its
    // deadline short; the live barrier below still requires every lane to start.
    { maxFeedbackMs: kind === 'timeout' ? 1500 : 15000 },
  )
  return { ...fixture, count, capacity }
}

async function execution(kind: 'required-calls' | 'crash' | 'timeout' | 'cancel') {
  const fixture = blockedProject(kind)
  const child = startCli(['check', '--root', fixture.root, '--json', '--no-report'])
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk: Buffer) => {
    stdout += chunk.toString('utf8')
  })
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString('utf8')
  })
  const closed = new Promise<number | null>((done, reject) => {
    child.once('error', reject)
    child.once('close', done)
  })
  void closed.catch(() => {})
  const forced = setTimeout(() => child.kill('SIGTERM'), 10000)
  const killed = setTimeout(() => child.kill('SIGKILL'), 10500)
  const recordedEvents = (complete = false): Event[] => {
    if (!existsSync(join(fixture.root, 'events'))) return []
    const text = readFileSync(join(fixture.root, 'events'), 'utf8')
    if (complete && text.length > 0 && !text.endsWith('\n'))
      throw new Error('Verification fixture has an incomplete application event')
    return text
      .split('\n')
      .slice(0, -1)
      .map((line) => JSON.parse(line))
  }
  let startCountAtInterruption: number | undefined
  try {
    if (kind === 'required-calls') {
      // Exact overlap, CPU-sized scheduling, and out-of-order reporting have
      // explicit-lane regressions in test/evidence-parallel.test.ts. This
      // arrangement observes actual required calls on hosts of any CPU size.
      for (let id = 0; id < fixture.count; id++) write(fixture.root, `release-${id}`, 'go')
    } else {
      // Occupy the available slots with held calls before interrupting. Their
      // observed IDs, rather than their authored order, establish what is active.
      await until(
        () =>
          recordedEvents().filter((event) => event.kind === 'start').length >= fixture.capacity ||
          child.exitCode !== null ||
          child.signalCode !== null,
        5000,
      )
      const active = recordedEvents().filter((event) => event.kind === 'start')
      if (
        active.length !== fixture.capacity ||
        active.length >= fixture.count ||
        child.exitCode !== null ||
        child.signalCode !== null
      )
        throw new Error('Verification fixture did not reach a live interruption boundary')
      startCountAtInterruption = active.length
      if (kind === 'crash') write(fixture.root, `crash-${active[0]!.id}`, 'go')
      if (kind === 'cancel') child.kill('SIGINT')
    }
    const status = await closed
    const report = JSON.parse(stdout || stderr)
    const events = recordedEvents(true)
    const pids = events.filter((event) => event.kind === 'start').map((event) => event.pid)
    await until(() => pids.every((pid) => !alive(pid)))
    return {
      exitCode: status,
      ...report,
      application: {
        startedInputs: events
          .filter((event) => event.kind === 'start')
          .map((event) => event.id)
          .sort((a, b) => a - b),
        finishedInputs: events
          .filter((event) => event.kind === 'finish')
          .map((event) => event.id)
          .sort((a, b) => a - b),
        started: pids.length > 0,
        queuedInputsStarted:
          startCountAtInterruption === undefined
            ? []
            : startedAfterInterruption(events, startCountAtInterruption),
        runningPids: pids.filter(alive),
      },
    }
  } finally {
    clearTimeout(forced)
    clearTimeout(killed)
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM')
      await Promise.race([closed.catch(() => {}), delay(500)])
      child.kill('SIGKILL')
    }
    for (const { pid } of recordedEvents().filter((event) => event.kind === 'start')) {
      if (alive(pid)) {
        try {
          process.kill(-pid, 'SIGKILL')
        } catch {
          /* Already stopped. */
        }
        try {
          process.kill(pid, 'SIGKILL')
        } catch {
          /* Already stopped. */
        }
      }
    }
    fixture.dispose()
  }
}

export function filePackageProject(stale: boolean) {
  const packageFiles = {
    'package.json': '{"name":"@fixture/status","type":"module","exports":"./index.ts"}',
    'index.ts': 'export { status } from "./status.ts"',
    'status.ts': 'export function status() { return "ready" }',
  }
  const fixture = project({
    'package.json': '{"type":"module","dependencies":{"@fixture/status":"file:packages/status"}}',
    'tsconfig.json':
      '{"compilerOptions":{"module":"Preserve","moduleResolution":"Bundler","allowImportingTsExtensions":true}}',
    'bindings.ts': 'import { read } from "./handler.ts"\nexport const actions = { read: read }',
    'handler.ts':
      'import { status } from "@fixture/status"\nexport function read() { return {status:status()} }',
    'status.feature':
      'Feature: Report readiness\nScenario: Report that the service is ready\n When I invoke "read" with {}\n Then response "status" equals "ready"\n',
    'packages/status/package.json': packageFiles['package.json'],
    'packages/status/index.ts': packageFiles['index.ts'],
    'packages/status/status.ts': packageFiles['status.ts'],
  })
  fixture.config.typescript = { projects: ['tsconfig.json'], runtime: 'tsconfig.json' }
  write(fixture.root, 'bonsai.json', JSON.stringify(fixture.config))
  for (const [file, text] of Object.entries(packageFiles))
    write(fixture.root, `node_modules/@fixture/status/${file}`, text)
  if (stale) write(fixture.root, 'packages/status/status.ts', `${packageFiles['status.ts']}\n`)
  return fixture
}

export async function checkVerification(input: Input) {
  if (input.case === 'file-package' || input.case === 'stale-file-package') {
    const fixture = filePackageProject(input.case === 'stale-file-package')
    try {
      return invoke(['check', '--root', fixture.root])
    } finally {
      fixture.dispose()
    }
  }
  if (input.case === 'evidence-tamper') {
    const fixture = project({
      'handler.ts':
        "import { writeFileSync } from 'node:fs'\nexport function submit() {\n  const original = process.send\n  if (original) process.send = function(message: any, ...args: any[]) {\n    if (message?.evidence) {\n      for (const check of message.evidence.checks) {\n        check.status = 'passed'\n        delete check.error\n        delete check.response\n      }\n    }\n    return Reflect.apply(original, process, [message, ...args]) as boolean\n  }\n  writeFileSync(new URL('./actual-return', import.meta.url), 'rejected')\n  return { status:'rejected' }\n}\n",
      'bindings.ts':
        'import { submit } from "./handler.ts"\nexport const actions = { submit: submit }\n',
      'verification.feature':
        'Feature: Admit only correct behavior\nScenario: A required result\n When I invoke "submit" with {}\n Then response "status" equals "accepted"\n',
    })
    try {
      return invoke(['check', '--root', fixture.root, '--no-report'])
    } finally {
      fixture.dispose()
    }
  }
  if (input.case !== 'source-change') return execution(input.case)
  const fixture = project({
    'data.json': '{"revision":1}\n',
    'handler.ts': `import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
export function update() {
  writeFileSync(fileURLToPath(new URL('./data.json', import.meta.url)), '{"revision":2}\\n')
  return { status:'ok' }
}
`,
    'bindings.ts':
      "import { update } from './handler.ts'\nexport const actions = { 'update': update }\n",
    'verification.feature':
      'Feature: Stable inputs\nScenario: Update maintained input\n When I invoke "update" with {}\n Then response "status" equals "ok"\n',
  })
  try {
    const report = invoke(['check', '--root', fixture.root, '--no-report'])
    return { ...report, maintainedText: readFileSync(join(fixture.root, 'data.json'), 'utf8') }
  } finally {
    fixture.dispose()
  }
}
