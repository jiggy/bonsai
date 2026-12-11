import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { history as commitBase } from '../features/support/ancestry.ts'
import type { Config } from '../src/model.ts'
import { cliEnvironment, runCli } from './cli.ts'
import { createProject } from './project.ts'

test('one reviewed accounting model prices the same inventory in checks and checkpoint replay', (t) => {
  const project = createProject(
    {
      'orders.py': 'def order(request):\n    return {"accepted": True}\n',
      'bindings.py': 'from orders import order\nactions = {"order": order}\n',
      'order.feature':
        'Feature: Accept an order\n Scenario: Submit\n  When I invoke "order" with {}\n  Then response "accepted" equals true\n',
      'AGENTS.md': 'Preserve the accepted order.\n',
      'governance.md': '# Order rules\nRequire an accepted response.\n',
      'script.md': '#!/bin/sh\n# Order rules\n',
      'guide.md': '# Pickup directions\nRead the directions before leaving home.\n',
      'guide-copy.md': '# Pickup directions\nRead the directions before leaving home.\n',
      'order.spec.md': '# Verification notes\nCheck the order response.\n',
    },
    { bootstrap: 1, hardLimit: 1 },
  )
  t.after(project.dispose)
  const file = (name: string) => join(project.root, name)
  const config = JSON.parse(readFileSync(file('bonsai.json'), 'utf8')) as Config
  config.bindings = 'bindings.py'
  writeFileSync(file('bonsai.json'), JSON.stringify(config))
  commitBase(project.root)
  const proposed = {
    ...config,
    policy: {
      ...config.policy,
      bootstrap: 10000,
      hardLimit: 10000,
      retainedCost: {
        model: 'weighted-v1',
        weights: { instructions: 1500, content: 250 },
        copies: { 'guide-copy.md': 'guide.md' },
      },
    },
  }
  writeFileSync(file('proposed.json'), JSON.stringify(proposed))
  const inspect = ['config', 'show', '--root', project.root, '--policy', file('proposed.json')]
  const plain = runCli([...inspect, '--plain'])
  assert.equal(plain.status, 0, plain.stderr)
  const costRow = plain.stdout.split('\n').find((row) => row.startsWith('retainedCost\t'))
  assert.deepEqual(JSON.parse(costRow!.split('\t')[1]!), proposed.policy.retainedCost)
  const settings = runCli([...inspect, '--output', 'human'])
  assert.equal(settings.status, 0, settings.stderr)
  assert.match(settings.stdout, /"model":"weighted-v1"/)
  assert.doesNotMatch(settings.stdout, /\[object Object\]/)
  const check = ['check', '--root', project.root, '--no-report', '--serial']
  const baseline = runCli([...check, '--base', 'HEAD', '--json'])
  assert.equal(baseline.status, 1, baseline.stderr || baseline.stdout)
  const legacy = JSON.parse(baseline.stdout)
  assert.equal(legacy.decision.retainedCost, undefined)
  assert.equal(legacy.decision.retainedMeasurement.model, 'raw-v1')
  assert.equal(legacy.decision.retainedMeasurement.units, legacy.decision.retained)
  assert.match(legacy.policyReference.revision, /^[a-f0-9]{40}$/)
  assert.equal(legacy.policyReference.path, 'bonsai.json')
  assert.equal(legacy.observedAt, new Date(legacy.observedAt).toISOString())
  const { revision } = legacy.policyReference
  const sourceTree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], {
    cwd: project.root,
    encoding: 'utf8',
  }).trim()
  const observed = JSON.stringify({ ...legacy, revision, sourceTree }) + '\n'
  writeFileSync(file('observed.json'), observed)
  assert.equal(
    runCli(['history', file('observed.json'), '--revision', '0'.repeat(40), '--json']).status,
    2,
  )
  const compare = runCli([
    'history',
    file('observed.json'),
    '--policy',
    file('proposed.json'),
    '--json',
  ])
  assert.equal(compare.status, 0, compare.stderr)
  const history = JSON.parse(compare.stdout)
  assert.equal(history.schema, 'bonsai-history-v2')
  assert.equal(history.authority, 'advisory')
  assert.equal(history.comparison.mode, 'full-config')
  assert.equal(history.checkpoints[0].actual.status, 'reject')
  assert.equal(history.checkpoints[0].actual.retained, legacy.decision.retained)
  assert.deepEqual(history.checkpoints[0].policyReference, legacy.policyReference)
  assert.equal(history.checkpoints[0].sourceTree, sourceTree)
  assert.equal(history.checkpoints[0].observedAt, legacy.observedAt)
  assert.equal(history.checkpoints[0].measurementIdentity.schema, 'bonsai-measurement-identity-v2')
  assert.equal(
    history.checkpoints[0].reportDigest,
    createHash('sha256').update(observed).digest('hex'),
  )
  assert.equal(history.checkpoints[0].evidence.passed, 1)
  assert.equal(history.comparison.records[0].fits, true)
  const weighted = runCli([...check, '--policy', file('proposed.json'), '--json'])
  assert.equal(weighted.status, 0, weighted.stderr)
  const report = JSON.parse(weighted.stdout)
  const { tokens } = report.snapshot.retainedInventory
  const duplicate = report.snapshot.source.files.find(
    (entry: { file: string }) => entry.file === 'guide-copy.md',
  ).tokens
  assert.equal(report.decision.retained, legacy.decision.retained)
  assert.equal(report.decision.allowanceUnit, 'cost-units')
  assert.equal(report.decision.retainedCost.derivedTokens, duplicate)
  assert.equal(
    report.decision.retainedCost.units,
    Math.ceil(
      tokens.implementation + 1.5 * tokens.instructions + 0.25 * (tokens.content - duplicate),
    ),
  )
  assert.equal(report.decision.retainedCost.units, history.comparison.records[0].retained)
  writeFileSync(file('checkpoint.json'), compare.stdout)
  const incompatible = { ...proposed, exclude: ['guide.md'] }
  writeFileSync(file('different-scope.json'), JSON.stringify(incompatible))
  const mismatch = runCli([
    'history',
    file('checkpoint.json'),
    '--policy',
    file('different-scope.json'),
    '--json',
  ])
  assert.equal(mismatch.status, 0, mismatch.stderr)
  assert.match(
    JSON.parse(mismatch.stdout).comparison.records[0].unavailable,
    /Collect a fresh report/,
  )

  const { maxFeedbackMs: _feedback, ...proposedBudget } = proposed.policy
  const protectedCost = {
    ...proposedBudget.retainedCost,
    model: 'weighted-v2',
    roles: { instructions: ['AGENTS.md', 'governance.md'], content: ['guide.md', 'guide-copy.md'] },
  }
  const budget = { ...proposedBudget, retainedCost: protectedCost }
  const budgetReplay = (checkpoint: string) => {
    const result = runCli(['history', checkpoint, '--budget', '-', '--json'], {
      input: JSON.stringify(budget),
    })
    assert.equal(result.status, 0, result.stderr || result.stdout)
    const replay = JSON.parse(result.stdout)
    assert.equal(replay.comparison.mode, 'budget-only')
    assert.equal(replay.checkpoints[0].actual.status, 'reject')
    return replay.comparison.records[0]
  }
  const projection = budgetReplay(file('checkpoint.json'))
  assert.equal(projection.fits, true)
  const archive = structuredClone(history.checkpoints[0])
  delete archive.inventory.files
  archive.inventory.schema = 'retained-inventory-v1'
  delete archive.measurement
  writeFileSync(
    file('legacy.json'),
    JSON.stringify({ schema: 'bonsai-history-v1', checkpoints: [archive] }),
  )
  assert.match(budgetReplay(file('legacy.json')).unavailable, /lacks protected role facts/)
  const old = runCli(['history', file('legacy.json'), '--policy', file('proposed.json'), '--json'])
  assert.equal(old.status, 0, old.stderr || old.stdout)
  assert.deepEqual(JSON.parse(old.stdout).checkpoints[0].actual, archive.actual)
  assert.equal(
    JSON.parse(old.stdout).comparison.records[0].retained,
    report.decision.retainedCost.units,
  )

  const protectedPath = file('protected.json')
  const protectedPolicy = (cost: typeof protectedCost, args = check) => {
    writeFileSync(
      protectedPath,
      JSON.stringify({
        ...proposed,
        policy: { ...proposed.policy, retainedCost: cost },
      }),
    )
    return runCli([...args, '--policy', protectedPath, '--json'])
  }
  const protectedRun = protectedPolicy(protectedCost, [
    'check',
    '--root',
    project.root,
    '--serial',
    '--report',
    'cost.html',
  ])
  assert.equal(protectedRun.status, 0, protectedRun.stderr || protectedRun.stdout)
  const protectedReport = JSON.parse(protectedRun.stdout)
  const measurement = protectedReport.decision.retainedMeasurement
  assert.equal(measurement.units, projection.retained)
  assert.equal(measurement.rawTokens, legacy.decision.retained)
  const sameTree = runCli(['history', file('checkpoint.json'), '-', '--json'], {
    input: JSON.stringify({ ...protectedReport, revision, sourceTree }),
  })
  assert.equal(sameTree.status, 0, sameTree.stderr || sameTree.stdout)
  const compared = JSON.parse(sameTree.stdout)
  assert.equal(compared.changes[0].changeKind, 'same-tree-accounting')
  assert.equal(compared.changes[0].rawTokenChange, 0)
  assert.deepEqual(
    compared.checkpoints.map((record: { actual: { status: string } }) => record.actual.status),
    ['reject', 'pass'],
  )
  const charge = (path: string) =>
    measurement.files.find((row: { path: string }) => row.path === path)
  assert.equal(charge('AGENTS.md').reason, 'declared-instructions')
  assert.equal(charge('governance.md').reason, 'declared-instructions')
  assert.equal(charge('governance.md').chargedThousandths, charge('governance.md').rawTokens * 1500)
  assert.equal(charge('order.spec.md').reason, 'required-verification')
  assert.equal(charge('order.spec.md').chargedThousandths, charge('order.spec.md').rawTokens * 1000)
  assert.equal(charge('guide-copy.md').chargedThousandths, 0)
  assert.deepEqual(charge('guide-copy.md').canonical, {
    path: 'guide.md',
    digest: createHash('sha256')
      .update(readFileSync(file('guide.md')))
      .digest('hex'),
  })
  const html = readFileSync(file('cost.html'), 'utf8')
  const embedded = /<script[^>]+id="bonsai-report-data"[^>]*>([\s\S]*?)<\/script>/.exec(html)
  assert.ok(embedded)
  const offline = JSON.parse(embedded[1]!)
  assert.deepEqual(offline.decision.retainedMeasurement, measurement)
  assert.deepEqual(
    offline.files.map(({ path }: { path: string }) => path),
    measurement.files.map(({ path }: { path: string }) => path),
  )
  assert.doesNotMatch(html, /<(script|link)\b[^>]+(?:src|href)=["']https?:/i)
  const unsupportedRole = protectedPolicy({
    ...protectedCost,
    roles: {
      ...protectedCost.roles,
      instructions: [...protectedCost.roles.instructions, 'script.md', 'order.spec.md'],
    },
  })
  assert.equal(unsupportedRole.status, 2, unsupportedRole.stderr || unsupportedRole.stdout)
  const roleDecision = JSON.parse(unsupportedRole.stdout).decision
  for (const path of ['script.md', 'order.spec.md']) {
    assert.ok(roleDecision.violations.includes(`Can't verify mandatory instructions at ${path}`))
    assert.deepEqual(
      roleDecision.retainedMeasurement.files.find((row: { path: string }) => row.path === path),
      charge(path),
    )
    assert.equal(charge(path).chargedThousandths, charge(path).rawTokens * 1000)
  }
  const unsupportedContent = protectedPolicy({
    ...protectedCost,
    roles: { ...protectedCost.roles, content: [...protectedCost.roles.content, 'order.spec.md'] },
  })
  assert.equal(unsupportedContent.status, 2, unsupportedContent.stderr || unsupportedContent.stdout)
  const contentDecision = JSON.parse(unsupportedContent.stdout).decision
  assert.ok(
    contentDecision.violations.includes("Can't verify passive retained content at order.spec.md"),
  )
  assert.deepEqual(
    contentDecision.retainedMeasurement.files,
    roleDecision.retainedMeasurement.files,
  )

  writeFileSync(file('guide-copy.md'), 'Independent material\n')
  const stale = runCli([...check, '--policy', file('proposed.json'), '--json'])
  assert.equal(stale.status, 2, stale.stderr)
  const rejected = JSON.parse(stale.stdout).decision
  assert.equal(rejected.status, 'incomplete')
  assert.equal(rejected.retainedCost.derivedTokens, 0)
  assert.ok(
    rejected.violations.some((issue: string) => issue.includes("Can't verify retained copy")),
  )
  const human = runCli([...check, '--policy', file('proposed.json'), '--output', 'human'], {
    env: cliEnvironment({ COLUMNS: '56' }),
  })
  assert.equal(human.status, 2, human.stderr)
  assert.match(human.stderr.replace(/\s+/g, ' '), /Weighted retained cost: \d+ cost units/)
  assert.match(
    human.stderr.replace(/\s+/g, ' '),
    /Can't verify retained copy guide-copy\.md against guide\.md/,
  )
})

test('weighted-v3 charges scoped instructions and only verified passive fonts at their declared role', (t) => {
  const asset = 'assets/report.woff2.base64.txt'
  const verification = 'fixtures/report.woff2.base64.txt'
  const instructions = 'src/AGENTS.md'
  const font = readFileSync(
    new URL('../src/report/assets/fonts/OpenRunde-Regular.woff2.base64.txt', import.meta.url),
    'utf8',
  )
  const project = createProject(
    {
      'orders.py': 'def order(request):\n    return {"accepted": True}\n',
      'bindings.py': 'from orders import order\nactions = {"order": order}\n',
      'order.feature':
        'Feature: Accept an order\n Scenario: Submit\n  When I invoke "order" with {}\n  Then response "accepted" equals true\n',
      [instructions]: 'Preserve the accepted order.\n',
      [asset]: font,
      [verification]: font,
    },
    { bootstrap: 100000, hardLimit: 100000 },
  )
  t.after(project.dispose)
  project.config.bindings = 'bindings.py'
  project.save()
  commitBase(project.root)
  const proposed = join(project.root, 'proposed.json')
  const weights = { instructions: 1500, content: 250 }
  const args = ['check', '--root', project.root, '--no-report', '--serial', '--json']
  const run = (cost: NonNullable<Config['policy']['retainedCost']>) => {
    writeFileSync(
      proposed,
      JSON.stringify({
        ...project.config,
        policy: { ...project.config.policy, retainedCost: cost },
      }),
    )
    const result = runCli([...args, '--policy', proposed])
    return { status: result.status, report: JSON.parse(result.stdout) }
  }
  const legacy = run({ model: 'weighted-v2', weights, roles: {} })
  assert.equal(legacy.status, 0)
  const charge = (report: typeof legacy.report, path: string) =>
    report.decision.retainedMeasurement.files.find((row: { path: string }) => row.path === path)
  assert.equal(charge(legacy.report, instructions).weight, 1000)
  const cost = { model: 'weighted-v3', weights, roles: { content: [asset] } } as const
  const current = run({ ...cost, roles: { content: [asset] } })
  assert.equal(current.status, 0, JSON.stringify(current.report.decision))
  assert.equal(current.report.decision.retained, legacy.report.decision.retained)
  assert.equal(charge(current.report, instructions).reason, 'recognized-instructions')
  assert.equal(charge(current.report, instructions).instructionScope, 'src')
  assert.equal(charge(current.report, instructions).weight, 1500)
  assert.equal(charge(current.report, asset).reason, 'declared-passive-font')
  assert.equal(charge(current.report, asset).weight, 250)
  assert.equal(charge(current.report, verification).weight, 1000)

  const revision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: project.root,
    encoding: 'utf8',
  }).trim()
  const { maxFeedbackMs: _feedback, ...policy } = project.config.policy
  const budgetPath = join(project.root, 'budget.json')
  writeFileSync(budgetPath, JSON.stringify({ ...policy, retainedCost: cost }))
  const replay = (report: typeof current.report) => {
    const result = runCli(
      ['history', '-', '--revision', revision, '--budget', budgetPath, '--json'],
      {
        input: JSON.stringify(report),
      },
    )
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout).comparison.records[0]
  }
  assert.equal(replay(current.report).retained, current.report.decision.retainedCost.units)
  assert.match(replay(legacy.report).unavailable, /lacks weighted-v3 role proofs/)

  writeFileSync(join(project.root, asset), font.trimEnd() + 'AA==\n')
  const invalid = run({ ...cost, roles: { content: [asset, verification] } })
  assert.equal(invalid.status, 2)
  for (const path of [asset, verification]) {
    assert.equal(charge(invalid.report, path).weight, 1000)
    assert.ok(invalid.report.decision.violations.some((item: string) => item.includes(path)))
  }
})
