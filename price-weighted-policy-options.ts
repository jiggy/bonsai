import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fingerprint, inventory, type RetainedFingerprint } from '../../src/inventory.ts'
import { measureSource } from '../../src/source.ts'
import type { Config, Snapshot } from '../../src/model.ts'
import { projectRetainedCost, retainedInventory } from '../../src/retained-cost.ts'
import { ceiling } from '../../src/policy.ts'

const path = new URL('./', import.meta.url).pathname
const ids = JSON.parse(readFileSync(resolve(path, 'combined-preview-identities.json'), 'utf8'))
const archived = (rev: string): Snapshot =>
  JSON.parse(readFileSync(resolve(path, 'maintenance', rev + '.json'), 'utf8')).snapshot
const accounting = archived(ids.accounting)
const report = archived(ids.report)
const draft = JSON.parse(readFileSync(resolve(path, 'maintenance', 'draft.json'), 'utf8')) as Config
const inheritedFacts = new Map([...report.source.files, ...accounting.source.files].map((row) => [row.file, row]))
const components = accounting.source.components
assert.deepEqual(
  components.filter(({name}) => name === '<resource>').map(({file}) => file).sort(),
  report.source.components.filter(({name}) => name === '<resource>').map(({file}) => file).sort(),
)

const comparison = (location: string, captured?: Snapshot) => {
  const root = resolve(path, location)
  const config = JSON.parse(readFileSync(resolve(root, 'bonsai.json'), 'utf8')) as Config
  const files = inventory(root, config.maintained, config.exclude)
  const measured = measureSource(root, files)
  assert.deepEqual(measured.problems, [])
  const classified = measured.files.map(({ file, tokens }) => {
    const historical = inheritedFacts.get(file)
    assert.ok(historical, file)
    return { ...historical, tokens }
  })
  if (captured) {
    assert.equal(fingerprint(root, files, config), captured.fingerprint)
    assert.deepEqual(measured.files.map(({tokens}) => tokens), captured.source.files.map(({tokens}) => tokens))
  }
  const policy = { ...config.policy, retainedCost: draft.policy.retainedCost }
  const proposal = { ...config, policy }
  const formats = new Map<string, RetainedFingerprint>()
  fingerprint(root, files, proposal, formats)
  const facts = retainedInventory({ ...measured, files: classified, components }, proposal, formats)
  const priced = projectRetainedCost(facts, policy.retainedCost)
  assert.deepEqual(priced.problems, [])
  assert.ok(priced.measurement)
  return { files: files.length, rawTokens: priced.measurement.rawTokens, weightedUnits: priced.measurement.units, scope: facts.scope }
}
const accountingControl = comparison('maintenance/' + ids.accounting, accounting)
const reportControl = comparison('maintenance/' + ids.report, report)
assert.equal(accountingControl.weightedUnits, 724744)
assert.equal(reportControl.weightedUnits, 713042)

const sourceTrees = JSON.parse(readFileSync(resolve(path, 'weighted-policy-tree-identities.json'), 'utf8')) as Record<string, string>
const [compact, priorReport, priorInstructions] = Object.entries(sourceTrees).map(([name, tree]) => ({ name, tree, ...comparison(name) }))
assert.equal(compact!.rawTokens, 718705)
assert.equal(compact!.weightedUnits, 697359)
assert.equal(priorInstructions!.weightedUnits, 712503)
const [, maintenance] = JSON.parse(readFileSync(resolve(path, 'maintenance-reprice.json'), 'utf8')).observations
const observedMaintenance = JSON.parse(readFileSync(resolve(path, 'maintenance-reprice.json'), 'utf8')).costDelta as number
const observedAuthorizedGrowth = JSON.parse(readFileSync(resolve(path, 'scope-transition-reprice.json'), 'utf8')).costDelta as number
assert.equal(observedMaintenance, 348)
assert.equal(observedAuthorizedGrowth, 4363)
assert.equal(maintenance.reweighted, 725193)
const rounded = (cost: number) => Math.ceil(cost / 1000) * 1000
const surface = 91
const base = JSON.parse(readFileSync(resolve(path, 'weighted-policy-compact', 'bonsai.json'), 'utf8')).policy as Config['policy']
const options = [
  { id: 'existing-numerical-rule', policy: { ...base, retainedCost: draft.policy.retainedCost } },
  { id: 'maintenance-margin', target: rounded(compact!.weightedUnits + observedMaintenance) },
  { id: 'scope-and-maintenance-margin', target: rounded(compact!.weightedUnits + observedMaintenance + observedAuthorizedGrowth) },
  { id: 'earlier-report-only-margin', target: 713390 },
].map(({ id, policy, target }) => {
  const relative = ceiling(surface, base) - base.bootstrap
  const bootstrap = target === undefined ? base.bootstrap : target - relative
  const calibrated = policy ?? {
    ...base,
    bootstrap,
    hardLimit: bootstrap + base.hardLimit - base.bootstrap,
    retainedCost: draft.policy.retainedCost,
  }
  const ceilingAtSurface = ceiling(surface, calibrated)
  assert.equal(ceilingAtSurface, target ?? 24371)
  return { id, policy: calibrated, ceilingAtSurface }
})
const scenarios = [
  { case: 'compact-candidate', evidence: 'source-projection', charge: compact!.weightedUnits },
  { case: 'compact-plus-observed-maintenance-cost', evidence: 'additive-stress', charge: compact!.weightedUnits + observedMaintenance },
  { case: 'compact-plus-observed-authorized-growth-and-maintenance-cost', evidence: 'additive-stress', charge: compact!.weightedUnits + observedMaintenance + observedAuthorizedGrowth },
  { case: 'restore-prior-report', evidence: 'source-projection', charge: priorReport!.weightedUnits },
  { case: 'restore-prior-instructions', evidence: 'source-projection', charge: priorInstructions!.weightedUnits },
  { case: 'guarded-page-analysis-draft', evidence: 'exact-archived-tree-reprice', charge: 730376 },
].map(row => ({
  ...row,
  comparisons: Object.fromEntries(options.map(({ id, ceilingAtSurface }) => [
    id, { fitsBySize: row.charge <= ceilingAtSurface, headroom: ceilingAtSurface - row.charge },
  ])),
}))
console.log(JSON.stringify({
  surface, observedMaintenance, observedAuthorizedGrowth,
  method: 'Raw source inventory is measured on exact Git trees. Data roles for unchanged responsibilities come from archived full reports. Role facts and charged costs are recomputed by the v3 evaluator. The allowance evaluator applies each proposed rule with the observed compact surface held fixed; the historical authorized growth is a cost stress, not a reconstruction of surface or historical verification. No proposed budget or gate status is active.',
  trees: [compact, priorReport, priorInstructions], options, scenarios,
}, null, 2))
