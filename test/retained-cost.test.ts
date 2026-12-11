import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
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
      'guide.md': 'Read the pickup directions before leaving home.\n'.repeat(20),
      'guide-copy.md': 'Read the pickup directions before leaving home.\n'.repeat(20),
    },
    { bootstrap: 1, hardLimit: 1 },
  )
  t.after(project.dispose)
  const file = (name: string) => join(project.root, name)
  const config = JSON.parse(readFileSync(file('bonsai.json'), 'utf8')) as Config
  config.bindings = 'bindings.py'
  writeFileSync(file('bonsai.json'), JSON.stringify(config))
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
  const baseline = runCli([...check, '--json'])
  assert.equal(baseline.status, 1, baseline.stderr || baseline.stdout)
  const legacy = JSON.parse(baseline.stdout)
  assert.equal(legacy.decision.retainedCost, undefined)
  writeFileSync(file('observed.json'), baseline.stdout)
  const compare = runCli([
    'history',
    file('observed.json'),
    '--policy',
    file('proposed.json'),
    '--json',
  ])
  assert.equal(compare.status, 0, compare.stderr)
  const history = JSON.parse(compare.stdout)
  assert.equal(history.checkpoints[0].actual.status, 'reject')
  assert.equal(history.checkpoints[0].actual.retained, legacy.decision.retained)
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
