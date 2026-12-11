import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fingerprint, inventory, type RetainedFingerprint } from '../../src/inventory.ts'
import { projectRetainedCost, retainedInventory } from '../../src/retained-cost.ts'
import type { Config, Decision, Snapshot } from '../../src/model.ts'

const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const root = new URL('./factory-board-status-tree/', import.meta.url).pathname
const config = await Bun.file(resolve(root, 'bonsai.json')).json() as Config
const proposal: Config = { ...config, policy: { ...config.policy, retainedCost: {
  model: 'weighted-v3', weights: { instructions: 1500, content: 250 },
} } }
const files = inventory(root, config.maintained, config.exclude)
const prepared = resolve(root, 'src/analysis.ts')
const baseline = readFileSync(prepared)
const previous = 'New task; reconcile to assign an identity.'
assert.equal(baseline.toString().split(previous).length, 2)
const observations = []
try {
  for (const id of ['baseline','changed-guidance','recovered']) {
    writeFileSync(prepared, id === 'changed-guidance'
      ? baseline.toString().replace(previous, 'No action is required.')
      : baseline)
    const bytes = Buffer.from(await Bun.file(new URL(`./factory-${id}.json`, import.meta.url)).arrayBuffer())
    const { snapshot, decision } = JSON.parse(bytes.toString()) as {snapshot: Snapshot; decision: Decision}
    assert.equal(fingerprint(root, files, config), snapshot.fingerprint)
    assert.deepEqual(files, snapshot.source.files.map(({ file }) => file))
    assert.equal(snapshot.evidence?.complete, true)
    assert.equal(snapshot.unrooted.length, 0)
    const formats = new Map<string, RetainedFingerprint>()
    fingerprint(root, files, proposal, formats)
    const facts = retainedInventory(snapshot.source, proposal, formats)
    const priced = projectRetainedCost(facts, proposal.policy.retainedCost)
    assert.deepEqual(priced.problems, [])
    assert.ok(priced.measurement)
    assert.equal(priced.measurement.rawTokens, decision.retained)
    observations.push({ id, reportDigest: digest(bytes), scope: facts.scope,
      actual: { verdict: decision.status, rawTokens: decision.retained, ceiling: decision.ceiling,
        surface: decision.surface, passing: snapshot.evidence.checks.filter(({status})=>status === 'passed').length,
        required: snapshot.evidence.checks.length },
      projection: { charge: priced.measurement.units, nominalCeiling: decision.ceiling,
        fitsAtNominalCeiling: priced.measurement.units <= decision.ceiling,
        automaticInstructionFiles: priced.measurement.files.filter(r=>r.role === 'instructions').map(r=>r.path) },
    })
  }
} finally { writeFileSync(prepared,baseline) }
console.log(JSON.stringify({ revision: 'd4796d05d076098bd7d28a99eb04113b75543229', gitTree: '916c30b2f354c95983fcff8aefd2e8db9cde4ecc',
  originalChecker: '10ce638755f67cb8e82fdbaa388cf57b5894423f', replayChecker: '531b9754f74a8672b6f21085d53bad4b59163dba',
  run: 48802757518, attempt: 1, artifact: 16532110658, artifactSha256: 'a614b63df98a3a19f463fb0b18401a14300cbf27de4f61ac1cd0f0f371541e20',
  policy: proposal.policy,
  method: 'Reprice exact observed maintained inventory. The authored guidance mutation is reconstructed from the pinned original workflow. Input fingerprints match all three archived reports. The nominal ceiling is for comparison and is not an approved weighted target. No new behavior checks ran.', observations },null,2))
