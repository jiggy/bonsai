import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fingerprint, inventory, type RetainedFingerprint } from '../../../src/inventory.ts'
import type { Config, Snapshot } from '../../../src/model.ts'
import { ceiling } from '../../../src/policy.ts'
import { readConfig } from '../../../src/project.ts'
import { projectRetainedCost, retainedInventory } from '../../../src/retained-cost.ts'

const root = process.cwd()
const scratch = new URL('./', import.meta.url)
const archivedBytes = readFileSync(new URL('bonsai-self-check.json', scratch))
const reportDigest = createHash('sha256').update(archivedBytes).digest('hex')
assert.equal(reportDigest, 'ec8c99835b092f22bedc8c7b2e7cb31f772827fdb86be3de30e2d213a4643821')
const { snapshot, decision } = JSON.parse(archivedBytes.toString('utf8')) as {
  snapshot: Snapshot
  decision: { retained: number; ceiling: number; surface: number }
}
const proposal = JSON.parse(readFileSync(new URL('compact-reviewed-price-proposal.json', scratch), 'utf8')) as Config
const governing = readConfig(root)
assert.deepEqual({ ...proposal, policy: governing.policy }, governing)
const files = inventory(root, governing.maintained, governing.exclude)
assert.deepEqual([...files].sort(), snapshot.source.files.map(({ file }) => file).sort())
assert.equal(fingerprint(root, files, governing), snapshot.fingerprint)
const weights = proposal.policy.retainedCost
assert.equal(weights?.model, 'weighted-v3')
const pricing = { ...governing, policy: { ...governing.policy, retainedCost: weights } }
const verifiedFormats = new Map<string, RetainedFingerprint>()
const repricedFingerprint = fingerprint(root, files, pricing, verifiedFormats)
const facts = retainedInventory(snapshot.source, pricing, verifiedFormats)
assert.equal(facts.scope, snapshot.retainedInventory?.scope)
const projected = projectRetainedCost(facts, weights)
assert.deepEqual(projected.problems, [])
assert.ok(projected.measurement)
const { units: weightedUnits, rawTokens, files: filePrices } = projected.measurement
assert.equal(rawTokens, decision.retained)
const fonts = filePrices.filter(({ reason }) => reason === 'declared-passive-font')
assert.equal(fonts.length, 3)
const quality = {
  originalReportDigest: reportDigest,
  retainedInventoryFingerprint: snapshot.fingerprint,
  repricedFingerprint,
  rawTokens,
  weightedUnits,
  surface: decision.surface,
  rawAllowance: decision.ceiling,
  ceilingUnderCompactProposal: ceiling(decision.surface, proposal.policy),
  files: filePrices.length,
  rawToWeightedByReason: Object.fromEntries([...new Set(filePrices.map(({ reason }) => reason))].sort().map((reason) => {
    const same = filePrices.filter((file) => file.reason === reason)
    return [reason, {
      files: same.length,
      rawTokens: same.reduce((total, { rawTokens }) => total + rawTokens, 0),
      chargedThousandths: same.reduce((total, { chargedThousandths }) => total + chargedThousandths, 0),
    }]
  })),
  projectedPrices: filePrices,
}
console.log(JSON.stringify(quality, null, 2))
