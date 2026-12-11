import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { availableParallelism } from 'node:os'
import { compileContracts } from '../src/contracts.ts'
import { readConfig } from '../src/project.ts'
import { ceiling, retainedOverage } from '../src/policy.ts'
import { inventory } from '../src/source.ts'
import type { CheckTiming, Config, Decision, Snapshot } from '../src/model.ts'

const repository = fileURLToPath(new URL('../', import.meta.url))

function contracts() {
  return compileContracts(
    readdirSync(new URL('../features/', import.meta.url))
      .filter((file) => file.endsWith('.feature'))
      .sort()
      .map((file) => ({
        file: `features/${file}`,
        text: readFileSync(new URL(`../features/${file}`, import.meta.url), 'utf8'),
      })),
  )
}

function check(root: string) {
  const result = spawnSync(
    process.execPath,
    [resolve(root, 'src/cli.ts'), 'check', '--root', root, '--json'],
    {
      cwd: root,
      encoding: 'utf8',
      timeout: 75000,
      // Capture the complete root graph and observation evidence.
      maxBuffer: 32 * 1024 * 1024,
      env: {
        ...process.env,
        BONSAI_ROOT: undefined,
        BONSAI_BASE: undefined,
        BONSAI_POLICY: undefined,
        FORCE_COLOR: undefined,
        NO_COLOR: '1',
        CI: '1',
      },
    },
  )
  assert.equal(result.error, undefined, String(result.error))
  assert.equal(result.signal, null, result.stderr)
  const report = JSON.parse(result.stdout) as {
    snapshot: Snapshot
    decision: Decision
    timing: CheckTiming
  }
  return { ...result, ...report }
}

function fulfilled(
  report: ReturnType<typeof check>,
  config: Config,
  files: string[],
  required: ReturnType<typeof contracts>,
  form: 'checkout' | 'archive',
) {
  const candidate = report.snapshot
  console.info(
    JSON.stringify({
      selfHost: form,
      feedback: candidate.timing?.feedback,
      expectedObservations: required.checks.length,
      recordedObservations: candidate.evidence?.checks.length ?? 0,
      complete: candidate.evidence?.complete ?? false,
    }),
  )
  const { decision } = report
  assert.notEqual(
    decision.status,
    'incomplete',
    JSON.stringify({ violations: decision.violations, timing: candidate.timing }, null, 2),
  )
  assert.deepEqual(
    candidate.source.files.map((file) => file.file),
    files,
  )
  assert.deepEqual(candidate.source.problems, [], report.stderr)
  assert.deepEqual(candidate.unrooted, [], 'Every retained component needs contract ancestry')
  assert.deepEqual(candidate.contracts, required)
  assert.equal(candidate.source.bindingImports?.length, 1)
  assert.equal(candidate.source.bindingImports[0]!.from, 'src/worker.ts#loadActions')
  assert.equal(candidate.source.bindingImports[0]!.file, 'src/worker.ts')
  assert.equal(candidate.source.bindingImports[0]!.bindings, config.bindings)
  for (const [from, file] of [
    ['features/support/cli.ts#runCli', 'src/cli.ts'],
    ['features/support/cli.ts#startCli', 'src/cli.ts'],
    ['src/action-process.ts#runActionPlan', 'src/worker.ts'],
    ['src/native-session.ts#spawnNativeWorker', 'src/tsrs-worker.ts'],
  ] as const) {
    const entry = candidate.source.components
      .filter((component) => component.file === file && component.name.startsWith('<top-level:'))
      .at(-1)
    assert.ok(entry, `Missing executable entry point: ${file}`)
    assert.ok(
      candidate.source.relationships.some(
        (edge) =>
          edge.from === from &&
          edge.to === entry.id &&
          edge.kind === 'entry-point' &&
          edge.origin === 'static' &&
          edge.sourceRef.file === from.split('#')[0],
      ),
      `Missing subprocess ancestry: ${from} → ${entry.id}`,
    )
    assert.ok(candidate.ancestry[entry.id]?.length, `Unrooted executable entry point: ${entry.id}`)
  }
  const evidence = candidate.evidence
  assert.ok(evidence, report.stderr)
  assert.deepEqual(candidate.verification, {
    profile: 'isolated-scenarios-v1',
    workers: Math.min(availableParallelism(), Math.max(1, required.cases.length)),
  })
  assert.equal(evidence.profile, 'isolated-scenarios-v1')
  assert.equal(evidence.complete, true)
  assert.equal(evidence.fingerprint, candidate.fingerprint)
  assert.deepEqual(evidence.bindingImport, {
    adapter: 'project-bindings-v1',
    file: config.bindings,
    fingerprint: candidate.fingerprint,
  })
  assert.deepEqual(
    evidence.checks.map((check) => check.id).sort(),
    required.checks.map((check) => check.id).sort(),
    'Every declared observation must have exactly one execution result',
  )
  assert.deepEqual(
    evidence.checks.filter((check) => check.status !== 'passed'),
    [],
  )
  assert.equal(candidate.timing?.feedback?.limitMs, config.policy.maxFeedbackMs)
  assert.ok(evidence.elapsedMs <= config.policy.maxFeedbackMs)
  const model = config.policy.retainedCost?.model
  assert.equal(decision.allowanceUnit, model ? 'cost-units' : undefined)
  assert.equal(decision.retainedCost?.model, model)
  const raw = candidate.source.files.reduce((sum, file) => sum + file.tokens, 0)
  assert.equal(decision.retained, raw)
  assert.equal(decision.retainedMeasurement?.model, model ?? 'raw-v1')
  assert.equal(decision.retainedMeasurement?.rawTokens, raw)
  const charged = model ? decision.retainedCost!.units : raw
  assert.equal(decision.retainedMeasurement?.units, charged)
  assert.equal(
    decision.surface,
    (candidate.intent?.mode === 'enforce' ? candidate.intent.pairs : required.pairs).length,
  )
  assert.equal(decision.ceiling, ceiling(decision.surface, config.policy))
  const reduction = Math.max(0, charged - decision.ceiling)
  assert.equal(decision.requiredReduction, reduction)
  assert.equal(decision.status, reduction ? 'reject' : 'pass')
  assert.equal(report.status, reduction ? 1 : 0)
  assert.deepEqual(
    decision.violations,
    reduction ? [retainedOverage(reduction, Boolean(model))] : [],
    'Only the deferred size overage may reject the root',
  )
}

test('the native root gate verifies its full committed inventory within the saved feedback policy', {
  timeout: 30000,
}, () => {
  const config = readConfig(repository)
  const files = inventory(repository, config.maintained, config.exclude)
  assert.ok(
    !files.some((file) => file.endsWith('.rs')),
    'The obsolete collector must be removed, not excluded',
  )
  const report = check(repository)
  const reportPath = process.env.BONSAI_SELF_CHECK_REPORT
  if (reportPath) writeFileSync(reportPath, report.stdout)
  fulfilled(report, config, files, contracts(), 'checkout')
  assert.equal(report.snapshot.analysis?.backend, 'tsrs')
  assert.equal(report.snapshot.analysis?.status, 'complete')
})

test('the native checker fulfills every feature from a complete archived project', {
  timeout: 30000,
}, () => {
  const required = contracts()
  assert.deepEqual(required.problems, [])
  assert.ok(required.cases.length >= 10)
  assert.ok(required.checks.length > required.pairs.length)
  const config = readConfig(repository)
  // Copy the same complete inventory for archive and loader coverage.
  const files = inventory(repository, config.maintained, config.exclude)
  const work = resolve(repository, 'work')
  mkdirSync(work, { recursive: true })
  const root = mkdtempSync(resolve(work, 'native-self-host-'))
  try {
    for (const file of files) {
      const target = resolve(root, file)
      mkdirSync(dirname(target), { recursive: true })
      cpSync(resolve(repository, file), target)
    }
    const scoped = { ...config, maintained: files }
    writeFileSync(resolve(root, 'bonsai.json'), JSON.stringify(scoped))
    symlinkSync(resolve(repository, 'node_modules'), resolve(root, 'node_modules'), 'dir')
    const report = check(root)
    fulfilled(report, scoped, files, required, 'archive')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
