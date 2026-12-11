import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runCli } from './cli.ts'
import { createProject } from './project.ts'

const entry = fileURLToPath(new URL('../.github/action/run.ts', import.meta.url))
const handler = 'export function handle() { return { status: "ok" } }\n'
const sources = {
  'package.json': '{"type":"module"}\n',
  'handler.ts': handler,
  'bindings.ts':
    'import { handle } from "./handler.ts"\nexport const actions = { "handle": handle }\n',
  'app.feature':
    'Feature: Read status\nScenario: Read status\n When I invoke "handle" with {}\n Then response "status" equals "ok"\n',
}
const pythonSources = {
  'handler.py': 'def handle(request):\n    return {"status": "ok", "ready": True}\n',
  'bindings.py': 'from handler import handle\nactions = {"handle": handle}\n',
}
function git(root: string, ...args: string[]) {
  return execFileSync(
    'git',
    [
      '-C',
      root,
      '-c',
      'core.hooksPath=/dev/null',
      '-c',
      'commit.gpgSign=false',
      '-c',
      'user.name=Bonsai Test',
      '-c',
      'user.email=test@example.invalid',
      ...args,
    ],
    { encoding: 'utf8' },
  ).trim()
}
function fixture(files: Record<string, string> = sources) {
  const project = createProject(files)
  git(project.root, 'init', '-b', 'main')
  return project
}
function commit(root: string) {
  git(root, 'add', '.')
  git(root, 'commit', '-m', 'Reviewed policy')
  return git(root, 'rev-parse', 'HEAD')
}
function invoke(root: string, base: string, overrides: NodeJS.ProcessEnv = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'bonsai-action-test-'))
  try {
    const output = join(directory, 'outputs')
    const summary = join(directory, 'summary')
    writeFileSync(output, '')
    writeFileSync(summary, '')
    const result = spawnSync(process.execPath, [entry], {
      encoding: 'utf8',
      timeout: 30000,
      maxBuffer: 16 * 1024 * 1024,
      env: {
        ...process.env,
        BONSAI_ACTION_ROOT: root,
        BONSAI_ACTION_BASE: base,
        BONSAI_ACTION_SERIAL: 'false',
        BONSAI_ROOT: undefined,
        BONSAI_BASE: undefined,
        BONSAI_POLICY: undefined,
        GITHUB_WORKSPACE: root,
        GITHUB_OUTPUT: output,
        GITHUB_STEP_SUMMARY: summary,
        RUNNER_TEMP: directory,
        ...overrides,
      },
    })
    assert.equal(result.error, undefined, String(result.error))
    assert.equal(result.signal, null, result.stderr)
    const outputs = Object.fromEntries(
      readFileSync(output, 'utf8')
        .trim()
        .split('\n')
        .map((line) => {
          const index = line.indexOf('=')
          return [line.slice(0, index), line.slice(index + 1)]
        }),
    )
    const text = readFileSync(summary, 'utf8')
    const report = outputs['report-path']
      ? JSON.parse(readFileSync(outputs['report-path'], 'utf8'))
      : undefined
    return { ...result, outputs, text, report }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

test('the action accepts a complete consumer check and publishes its actual measurements', () => {
  const project = fixture()
  try {
    const result = invoke(project.root, commit(project.root))
    assert.equal(result.status, 0, result.text)
    assert.equal(result.outputs.status, 'pass')
    assert.equal(result.outputs['exit-code'], '0')
    assert.equal(result.outputs['retained-tokens'], String(result.report.decision.retained))
    assert.equal(result.outputs.allowance, String(result.report.decision.ceiling))
    assert.equal(result.outputs['required-reduction'], '0')
    assert.match(result.text, /Bonsai · Passed/)
    assert.match(result.text, /Reviewed policy and inventory/)
    assert.equal(result.report.snapshot.evidence.complete, true)
  } finally {
    project.dispose()
  }
})

test('the action reports weighted charges under the pinned policy and retains raw inventory', (t) => {
  const project = fixture({
    'app.feature': sources['app.feature'],
    ...pythonSources,
    'guide.md': '# Status guide\nRead the service status.\n',
  })
  t.after(project.dispose)
  const path = join(project.root, 'bonsai.json')
  const config = JSON.parse(readFileSync(path, 'utf8'))
  config.bindings = 'bindings.py'
  config.policy.retainedCost = {
    model: 'weighted-v2',
    weights: { instructions: 1500, content: 250 },
    roles: { content: ['guide.md'] },
  }
  writeFileSync(path, JSON.stringify(config))
  const base = commit(project.root)
  delete config.policy.retainedCost
  writeFileSync(path, JSON.stringify(config))

  const result = invoke(project.root, base)
  assert.equal(result.status, 0, result.text)
  const { decision, snapshot } = result.report
  assert.match(result.text, new RegExp(base))
  assert.equal(result.outputs['retained-model'], 'weighted-v2')
  assert.equal(result.outputs['retained-cost'], String(decision.retainedMeasurement.units))
  assert.equal(result.outputs['retained-tokens'], String(decision.retained))
  assert.equal(snapshot.evidence.complete, true)
  assert.match(result.text, /cost units/)
})

test('added retained code crossing the allowance fails even when the candidate raises its own limit', () => {
  const project = fixture()
  try {
    const configPath = join(project.root, 'bonsai.json')
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    config.policy.bootstrap = config.policy.hardLimit = 1000
    writeFileSync(configPath, JSON.stringify(config))
    const base = commit(project.root)
    const control = invoke(project.root, base)
    assert.equal(control.status, 0, control.text)
    assert.ok(control.report.decision.retained < 1000)
    writeFileSync(
      join(project.root, 'handler.ts'),
      'export function handle() { return { status: "ok", detail: [' + '0,'.repeat(1200) + '] } }\n',
    )
    config.policy.bootstrap = config.policy.hardLimit = 100000
    config.maintained = ['bindings.ts']
    writeFileSync(configPath, JSON.stringify(config))
    const result = invoke(project.root, base, {
      BONSAI_POLICY: configPath,
    })
    assert.equal(result.status, 1, result.text)
    assert.equal(result.outputs.status, 'reject')
    assert.equal(result.outputs.allowance, '1000')
    assert.ok(Number(result.outputs['required-reduction']) > 0)
    assert.ok(result.report.decision.retained > control.report.decision.retained)
    assert.match(result.text, /Bonsai · Rejected/)
    assert.match(result.stdout, /::error title=Bonsai check::/)
  } finally {
    project.dispose()
  }
})

test('a reduction that still exceeds the ceiling remains rejected', () => {
  const project = fixture()
  try {
    const configPath = join(project.root, 'bonsai.json')
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    config.policy.bootstrap = config.policy.hardLimit = 1
    writeFileSync(configPath, JSON.stringify(config))
    writeFileSync(
      join(project.root, 'handler.ts'),
      'export function handle() { return { status: "ok", detail: [' + '0,'.repeat(50) + '] } }\n',
    )
    const base = commit(project.root)
    const before = invoke(project.root, base)
    writeFileSync(join(project.root, 'handler.ts'), handler)
    const result = invoke(project.root, base)
    assert.equal(result.status, 1, result.text)
    assert.equal(result.outputs.status, 'reject')
    assert.ok(result.report.decision.retained < before.report.decision.retained)
    assert.ok(Number(result.outputs['required-reduction']) > 0)
  } finally {
    project.dispose()
  }
})

test('spare allowance cannot conceal failed required behavior or missing analysis', () => {
  for (const [candidate, exitCode, status] of [
    ['export function handle() { return { status: "broken" } }', 1, 'reject'],
    ['export function handle() { return missingValue }', 2, 'incomplete'],
  ] as const) {
    const project = fixture()
    try {
      const base = commit(project.root)
      writeFileSync(join(project.root, 'handler.ts'), candidate)
      const result = invoke(project.root, base)
      assert.equal(result.status, exitCode, result.text)
      assert.equal(result.outputs.status, status)
      assert.equal(result.outputs['required-reduction'], '0')
      if (status === 'incomplete') assert.match(result.text, /provisional/)
    } finally {
      project.dispose()
    }
  }
})

test('missing base history fails without claiming a passing budget', () => {
  const project = fixture()
  try {
    commit(project.root)
    const result = invoke(project.root, 'not-a-fetched-base')
    assert.equal(result.status, 1, result.text)
    assert.equal(result.outputs.status, 'error')
    assert.equal(result.outputs['retained-tokens'], undefined)
    assert.match(result.text, /No passing verdict/)
  } finally {
    project.dispose()
  }
})

test('malformed UTF-8 in the reviewed policy fails before measuring the candidate', () => {
  const project = fixture({ ...pythonSources, 'app.feature': sources['app.feature'] })
  try {
    const configPath = join(project.root, 'bonsai.json')
    const reviewed = JSON.stringify({
      ...JSON.parse(readFileSync(configPath, 'utf8')),
      bindings: 'bindings.py',
      intent: { mode: 'review', purpose: 'Report café status', jobs: {}, commitments: {} },
    })
    writeFileSync(configPath, reviewed)
    const validBase = commit(project.root)
    // The Latin-1 é becomes a replacement character under lossy UTF-8 decoding.
    writeFileSync(configPath, Buffer.from(reviewed, 'latin1'))
    const invalidBase = commit(project.root)
    git(project.root, 'tag', 'reviewed', invalidBase)
    git(project.root, 'replace', invalidBase, validBase)
    writeFileSync(configPath, reviewed)

    const control = invoke(project.root, validBase)
    assert.equal(control.status, 0, control.text)
    assert.equal(control.report.snapshot.evidence.complete, true)

    const cli = runCli([
      'check',
      '--root',
      project.root,
      '--intent-base',
      invalidBase,
      '--json',
      '--no-report',
    ])
    assert.equal(cli.status, 2, cli.stderr)
    const diagnostic = JSON.parse(cli.stderr)
    assert.equal(diagnostic.status, 'incomplete')
    assert.equal(diagnostic.code, 'BASE_INCOMPLETE')
    assert.match(diagnostic.error, /bonsai\.json/)

    const result = invoke(project.root, 'reviewed', { BONSAI_POLICY: configPath })
    assert.equal(result.status, 1, result.text)
    assert.equal(result.outputs.status, 'error')
    assert.equal(result.outputs['exit-code'], '2')
    assert.equal(result.outputs['retained-tokens'], undefined)
    assert.equal(result.outputs.allowance, undefined)
    assert.equal(result.outputs['required-reduction'], undefined)
    assert.equal(result.report.status, diagnostic.status)
    assert.equal(result.report.code, diagnostic.code)
    assert.equal(result.report.error, diagnostic.error)
    assert.match(result.text, /No passing verdict/)
  } finally {
    project.dispose()
  }
})

test('the action requires a base on events that do not provide one', () => {
  const project = fixture()
  try {
    const result = invoke(project.root, '')
    assert.equal(result.status, 1)
    assert.equal(result.outputs.status, 'error')
    assert.match(result.text, /Set base to a reviewed commit/)
  } finally {
    project.dispose()
  }
})

test('the action supports explicitly ordered scenarios', () => {
  const project = fixture()
  try {
    const result = invoke(project.root, commit(project.root), { BONSAI_ACTION_SERIAL: 'true' })
    assert.equal(result.status, 0, result.text)
    assert.equal(result.report.snapshot.verification.profile, 'in-process-v1')
  } finally {
    project.dispose()
  }
})

test('enforced intent uses the reviewed base plan and retains the replay findings', () => {
  const feature = 'Feature: Read service status\n'
  const current = `@intent:health
Scenario: Read the service status
 When I invoke "handle" with {}
 Then response "status" equals "ok"
`
  const next = `@intent:readiness
Scenario: Read whether the service is ready
 When I invoke "handle" with {}
 Then response "status" equals "ok"
 Then response "ready" equals true
`
  const project = fixture({
    ...pythonSources,
    'app.feature': feature + current + next,
  })
  try {
    const configPath = join(project.root, 'bonsai.json')
    const spec = join(project.root, 'app.feature')
    const config = { ...JSON.parse(readFileSync(configPath, 'utf8')), bindings: 'bindings.py' }
    Object.assign(config.policy, { bootstrap: 1000, perDoubling: 250, hardLimit: 2000 })
    const intent = {
      purpose: 'Let users confirm service health',
      jobs: { inspect: 'Tell whether the service is available' },
      commitments: {
        health: { title: 'Report service health', jobs: ['inspect'], state: 'established' },
        readiness: {
          title: 'Try a readiness indicator',
          jobs: ['inspect'],
          state: 'experimental',
          bet: {
            hypothesis: 'Readiness helps users diagnose setup',
            review: 'Review <client feedback>',
            reviewBy: '2020-06-30',
          },
        },
      },
    }
    const review = JSON.stringify({ ...config, intent: { ...intent, mode: 'review' } })
    writeFileSync(configPath, review)
    const reviewBase = commit(project.root)
    const reviewed = invoke(project.root, reviewBase)
    assert.equal(reviewed.status, 0, reviewed.text)
    assert.equal(reviewed.report.decision.base, undefined)
    assert.doesNotMatch(reviewed.text, /Enduring allowance|Temporary allowance/)
    const { cases } = reviewed.report.snapshot.intent
    assert.equal(cases.length, 2)
    const approved = [cases[0].fingerprint]
    const transition = [cases[1].fingerprint]

    const enforced = { ...intent, mode: 'enforce', approved, transition }
    writeFileSync(
      configPath,
      '// Reviewed approval and transition\n' + JSON.stringify({ ...config, intent: enforced }),
    )
    writeFileSync(spec, feature + current)
    const currentBase = commit(project.root)
    writeFileSync(spec, feature + next)
    const nextBase = commit(project.root)
    const adoption = invoke(project.root, currentBase, {
      BONSAI_BASE: reviewBase,
    })
    assert.equal(adoption.status, 0, adoption.text)
    assert.equal(adoption.outputs.status, 'pass')
    assert.equal(adoption.report.snapshot.intent.mode, 'enforce')
    assert.equal(adoption.outputs.allowance, '1250')
    assert.match(adoption.text, /\| Enduring allowance \| 1,000 \|/)
    assert.match(adoption.text, /\| Temporary allowance \| 250 \|/)
    assert.match(adoption.text, new RegExp(currentBase))
    assert.match(adoption.text, /### Product intent review/)
    assert.match(adoption.text, /Experiment review due 2020-06-30/)
    assert.match(adoption.text, /Review &lt;client feedback&gt;/)

    writeFileSync(spec, feature + current)
    writeFileSync(configPath, review)
    commit(project.root)
    const replay = invoke(project.root, nextBase, { BONSAI_BASE: currentBase })
    assert.equal(replay.status, 1, replay.text)
    assert.equal(replay.outputs.status, 'reject')
    assert.equal(replay.report.snapshot.intent.mode, 'enforce')
    assert.match(replay.text, /\| Enduring allowance \| 1,000 \|/)
    assert.match(replay.text, /\| Temporary allowance \| 0 \|/)
    assert.deepEqual(
      replay.report.snapshot.evidence.checks.map((check: { status: string }) => check.status),
      ['passed'],
    )
    assert.match(replay.report.decision.violations.join('\n'), /approval|approved|intent/i)
    assert.match(replay.text, new RegExp(nextBase))
    assert.match(replay.text, /### Blocking issues/)
    assert.match(replay.text, /approval|approved|intent/i)
  } finally {
    project.dispose()
  }
})

test('enforced intent reads historical TypeScript steps without resolving base dependencies', () => {
  const feature = '@intent:health\nFeature: Read service status\n'
  const current = ` @intent:status
 Rule: Report status
  Scenario Outline: Read the service status
   When I request status for <service>
   Then I see <service> as ready
   Examples:
    | service |
    | "web"   |
`
  const next = ` Rule: Report readiness
  Scenario Outline: Read whether the service is ready
   When I request readiness for <service>
   Then I see <service> as ready
   @intent:status
   Examples:
    | service |
    | "api"   |
`
  const binds = (requests: string[]) => {
    const when = requests.map(
      (request) => `  { when: 'I request ${request} for {service:string}', action: 'handle',
    input: { service: { parameter: 'service' } } },`,
    )
    return (
      sources['bindings.ts'] +
      `export const steps = [
${when.join('\n')}
  { then: 'I see {service:string} as ready',
    observations: [
      { selector: 'service', equals: { parameter: 'service' } },
      { selector: 'ready', equals: true },
    ] },
] as const
`
    )
  }
  const project = fixture({
    ...sources,
    'package.json': '{"type":"module","dependencies":{"@cucumber/gherkin":"36.0.0"}}\n',
    'bindings.ts': binds(['status', 'readiness']),
    'handler.ts':
      'export function handle(input: {service: string}) { return { service: input.service, ready: true } }\n',
    'app.feature': feature + current + next,
  })
  try {
    const configPath = join(project.root, 'bonsai.json')
    const spec = join(project.root, 'app.feature')
    const binding = join(project.root, 'bindings.ts')
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    const intent = {
      purpose: 'Let users confirm service health',
      jobs: { inspect: 'Tell whether the service is available' },
      commitments: {
        health: { title: 'Report service health', jobs: ['inspect'], state: 'established' },
        status: { title: 'Identify the service', jobs: ['inspect'], state: 'established' },
      },
    }
    const review = JSON.stringify({ ...config, intent: { ...intent, mode: 'review' } })
    writeFileSync(configPath, review)
    writeFileSync(join(project.root, '.gitattributes'), 'app.feature export-ignore\n')
    const reviewBase = commit(project.root)
    const explain = (args: string[] = []) => {
      const result = runCli(['explain', 'handler.ts', '--root', project.root, '--json', ...args])
      assert.equal(result.status, 0, result.stderr)
      return JSON.parse(result.stdout).intent
    }
    const { cases } = explain()
    assert.equal(cases.length, 2)
    const enforced = {
      ...intent,
      mode: 'enforce',
      approved: [cases[0].fingerprint],
      transition: [cases[1].fingerprint],
    }
    writeFileSync(configPath, JSON.stringify({ ...config, intent: enforced }))
    git(project.root, 'rm', '.gitattributes')
    writeFileSync(spec, feature + current)
    writeFileSync(
      binding,
      "import type { Parser } from '@cucumber/gherkin'\nexport type BaseParser = Parser\n" +
        binds(['status']),
    )
    const currentBase = commit(project.root)
    writeFileSync(spec, feature + next)
    writeFileSync(binding, binds(['readiness']))
    const nextBase = commit(project.root)

    const full = runCli([
      'check',
      '--root',
      project.root,
      '--base',
      currentBase,
      '--json',
      '--no-report',
    ])
    assert.equal(full.status, 2, full.stderr)
    const fullProblem = JSON.parse(full.stderr)
    assert.equal(fullProblem.code, 'BASE_INCOMPLETE')
    assert.match(fullProblem.error, /Cannot find module '@cucumber\/gherkin'/)

    const projected = explain(['--intent-base', currentBase])
    assert.deepEqual(projected.problems, [])
    assert.deepEqual(projected.violations, [])
    assert.equal(projected.cases[0].fingerprint, cases[1].fingerprint)
    assert.deepEqual(projected.cases[0].commitments, ['health', 'status'])
    assert.equal(projected.cases[0].authorized, true)
    const wrongBase = explain(['--intent-base', reviewBase, '--policy', configPath])
    assert.deepEqual(wrongBase.problems, ['The selected base matches neither reviewed intent plan'])

    const adoption = invoke(project.root, currentBase, { BONSAI_BASE: reviewBase })

    writeFileSync(spec, feature + current)
    writeFileSync(binding, binds(['status']))
    writeFileSync(configPath, review)
    const stale = explain(['--intent-base', nextBase])
    assert.deepEqual(stale.problems, [])
    assert.equal(stale.cases[0].authorized, false)
    assert.match(stale.violations.join('\n'), /outside the reviewed intent plan/)
    const replay = invoke(project.root, nextBase, { BONSAI_BASE: currentBase })

    assert.deepEqual([adoption.status, replay.status], [0, 1], adoption.text + '\n' + replay.text)
    assert.equal(adoption.outputs.status, 'pass')
    assert.equal(adoption.report.decision.base, undefined)
    assert.equal(adoption.report.snapshot.intent.cases[0].fingerprint, cases[1].fingerprint)
    assert.deepEqual(
      adoption.report.snapshot.evidence.checks.map((check: { status: string }) => check.status),
      ['passed', 'passed'],
    )
    assert.match(adoption.text, new RegExp(currentBase))

    assert.equal(replay.outputs.status, 'reject')
    assert.deepEqual(
      replay.report.snapshot.evidence.checks.map((check: { status: string }) => check.status),
      ['passed', 'passed'],
    )
    assert.match(replay.report.decision.violations.join('\n'), /approval|approved|intent/i)
    assert.match(replay.text, new RegExp(nextBase))
  } finally {
    project.dispose()
  }
})

test('malformed, missing, and contradictory checker reports cannot pass the action', () => {
  const project = fixture({ ...pythonSources, 'app.feature': sources['app.feature'] })
  const copy = mkdtempSync(join(tmpdir(), 'bonsai-action-reports-'))
  try {
    const configPath = join(project.root, 'bonsai.json')
    const config = { ...JSON.parse(readFileSync(configPath, 'utf8')), bindings: 'bindings.py' }
    writeFileSync(configPath, JSON.stringify(config))
    const base = commit(project.root)
    const control = invoke(project.root, base)
    assert.equal(control.status, 0, control.text)
    cpSync(new URL('../src/', import.meta.url), join(copy, 'src'), { recursive: true })
    cpSync(new URL('../package.json', import.meta.url), join(copy, 'package.json'))
    symlinkSync(
      fileURLToPath(new URL('../node_modules', import.meta.url)),
      join(copy, 'node_modules'),
      'dir',
    )
    mkdirSync(join(copy, '.github/action'), { recursive: true })
    const copiedEntry = join(copy, '.github/action/run.ts')
    writeFileSync(copiedEntry, readFileSync(entry, 'utf8'))
    writeFileSync(
      configPath,
      JSON.stringify({
        ...config,
        intent: {
          mode: 'enforce',
          purpose: 'Let users confirm service health',
          jobs: {},
          commitments: {},
          approved: ['a'.repeat(64)],
        },
      }),
    )
    const enforcedBase = commit(project.root)
    const enforcedRef = 'reviewed-intent'
    git(project.root, 'tag', enforcedRef, enforcedBase)
    const invocation = join(copy, 'invocation')
    for (const [payload, exit, selectedBase = base] of [
      ['not JSON', 0],
      [JSON.stringify({ decision: control.report.decision }), 0],
      [
        JSON.stringify({
          ...control.report,
          decision: { ...control.report.decision, status: 'reject' },
        }),
        0,
      ],
      [
        JSON.stringify({
          ...control.report,
          snapshot: { ...control.report.snapshot, evidence: undefined },
        }),
        0,
      ],
      [
        JSON.stringify({
          ...control.report,
          snapshot: {
            ...control.report.snapshot,
            evidence: { ...control.report.snapshot.evidence, fingerprint: 'different' },
          },
        }),
        0,
      ],
      [JSON.stringify(control.report), 0, enforcedRef],
    ] as const) {
      writeFileSync(
        join(copy, 'src/cli.ts'),
        `
        import { writeFileSync } from 'node:fs'
        writeFileSync(${JSON.stringify(invocation)}, JSON.stringify(process.argv.slice(2)))
        process.stdout.write(${JSON.stringify(payload)})
        process.exit(${exit})
      `,
      )
      const output = join(copy, 'outputs')
      const summary = join(copy, 'summary')
      writeFileSync(output, '')
      writeFileSync(summary, '')
      const result = spawnSync(process.execPath, [copiedEntry], {
        encoding: 'utf8',
        timeout: 30000,
        env: {
          ...process.env,
          BONSAI_ACTION_ROOT: project.root,
          BONSAI_ACTION_BASE: selectedBase,
          BONSAI_ACTION_SERIAL: 'false',
          GITHUB_OUTPUT: output,
          GITHUB_STEP_SUMMARY: summary,
          RUNNER_TEMP: copy,
        },
      })
      assert.equal(result.error, undefined, String(result.error))
      assert.equal(result.status, 1, result.stderr)
      assert.equal(result.signal, null, result.stderr)
      const outputs = readFileSync(output, 'utf8')
      const args: string[] = JSON.parse(readFileSync(invocation, 'utf8'))
      assert.ok(args.includes('--no-report'))
      assert.ok(!args.includes('--base'))
      const intentBaseIndex = args.indexOf('--intent-base')
      if (selectedBase === enforcedRef) {
        assert.ok(intentBaseIndex >= 0)
        assert.equal(args[intentBaseIndex + 1], enforcedBase)
      } else assert.equal(intentBaseIndex, -1)
      assert.match(outputs, /status=error/, result.stderr)
      assert.doesNotMatch(outputs, /status=pass/)
      const text = readFileSync(summary, 'utf8')
      assert.match(text, /No passing verdict/)
      if (selectedBase === enforcedRef) assert.match(text, /without a successful intent assessment/)
    }
  } finally {
    project.dispose()
    rmSync(copy, { recursive: true, force: true })
  }
})
