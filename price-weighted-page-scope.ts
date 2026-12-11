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
const accounting = archived("454cfcfbd266ecbc30a5f8ebaa706b627b46699c")
const report = archived("b1fce4065ca47979b8d4a7deba450db4f94fcd63")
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


const trees = JSON.parse(readFileSync(resolve(path, 'weighted-page-scope-trees.json'), 'utf8')) as Record<string, string>
const [candidate, priorReport, priorInstructions] = Object.entries(trees).map(([name, tree]) => ({ name, tree, ...comparison(name) }))
assert.equal(candidate!.rawTokens, 736604)
assert.equal(candidate!.weightedUnits, 715456)
const specificPolicyFileCost = 166
const observedRepair = 348
const observedAuthorizedGrowth = 4363
const costWithPolicyAndStress = candidate!.weightedUnits + specificPolicyFileCost + observedRepair + observedAuthorizedGrowth
const roundedCeiling = Math.ceil(costWithPolicyAndStress / 1000) * 1000
assert.equal(roundedCeiling, 721000)
assert.ok(priorReport!.weightedUnits > roundedCeiling)
assert.ok(priorInstructions!.weightedUnits > roundedCeiling)
console.log(JSON.stringify({ trees: [candidate, priorReport, priorInstructions], estimateOfCostWithPolicyAndStress: costWithPolicyAndStress, provisionalCeilingAt91Pairs: roundedCeiling, currentScopeProposedCeiling: 703000, estimatedPolicyFileCharge: specificPolicyFileCost, observedRepair, observedAuthorizedGrowth, method: 'A separate, unapproved scope scenario. Each restoration is an exact Git source tree. Runtime verification is observed only for the current unmodified combined raw candidate. The same marginal costs and reviewed prices are used as the current-scope proposal, with estimated policy-file cost included. No second allowance and no active policy change.' }, null, 2))
