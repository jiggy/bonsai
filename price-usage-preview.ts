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


const compact = comparison('weighted-policy-compact')
const pageSupport = comparison('weighted-policy-page-preview')
const compactWithShorterUsage = comparison('weighted-policy-usage-preview')
const pageSupportWithShorterUsage = comparison('weighted-policy-page-and-usage-preview')
assert.equal(compact.rawTokens - compactWithShorterUsage.rawTokens, 1346)
assert.equal(compact.weightedUnits - compactWithShorterUsage.weightedUnits, 1346)
assert.equal(pageSupport.weightedUnits - pageSupportWithShorterUsage.weightedUnits, 1346)
console.log(JSON.stringify({
  authorCommit: '3593e16fd19e83c6b24a51f8680b99436fb73565',
  authorBase: 'cca25439570177e9a143b8ba0337b339465d321d',
  standaloneIntegrationTree: '471fe6a019170953961d92e41c193ee1bc9e97c2',
  pageIntegrationTree: 'fcf963322c66c7be45ba7c3ea864ff242b204d76',
  compact, pageSupport, compactWithShorterUsage, pageSupportWithShorterUsage,
  method: 'Source-only role-verified measurements of clean merges with the canonical usage guide patch. The patch also regenerates the packaged copy. Neither merge carries fresh executed evidence.',
}, null, 2))
