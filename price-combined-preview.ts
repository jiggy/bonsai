import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fingerprint, inventory, type RetainedFingerprint } from '../../src/inventory.ts'
import { measureSource } from '../../src/source.ts'
import type { Config, Snapshot } from '../../src/model.ts'
import { projectRetainedCost, retainedInventory } from '../../src/retained-cost.ts'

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
console.log(JSON.stringify({ ids, method: 'Source-only measurement. Two controls match exact archived inventory, role facts and prior independently computed v3 charges. Integration candidates inherit executable and resource facts for unchanged responsibilities. There is no combined-tree verification or gate verdict.', accountingControl, reportControl, combined: comparison('combined-preview'), combinedAndFixture: comparison('combined-fixture-preview') }, null, 2))
