import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fingerprint, inventory } from '../../../src/inventory.ts'
import type { Snapshot } from '../../../src/model.ts'
import { readConfig } from '../../../src/project.ts'
import { ceiling } from '../../../src/policy.ts'
import { measureSource } from '../../../src/source.ts'

const directory = new URL('./raw-review-inputs/', import.meta.url)
const revisions = [
  ['546d09733e37c86ba1663cabf3b4a282209f7239', '60beeb7691312ebccda638fd33a6f76922ba3af8', 741703],
  ['3e710b6cbbb1b8c9700a7eeb671dd15cfd3528e2', '43d820b3397834b54c04d51c52974e8f5a9497d8', 741451],
  ['e854781e82f60b8d33ceca6828385e16b36d7a90', '690f3708e24fd6058ff0d741d2b1bc8c4d635d7b', 741100],
  ['516cc88ae03acde54ee57619bd74d42c68710935', '11503579900e97871588fa2f77da58db71123f46', 741097],
  ['08c94c088c6779e5f9bc2dfcc371f7b9458ccac6', '863b488862d08aa35d6be33f9a54c4602fefa474', 741166],
] as const
const sha256 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')
const records = revisions.map(([revision, tree, observedTotal]) => {
  const path = new URL(`${revision}/`, directory)
  const root = resolve(path.pathname, 'tree')
  const check = readFileSync(new URL('bonsai-self-check.json', path))
  const { snapshot, decision } = JSON.parse(check.toString('utf8')) as {
    snapshot: Snapshot
    decision: { status: string; retained: number; ceiling: number; surface: number; requiredReduction: number; violations: string[] }
  }
  const checkpoint = JSON.parse(readFileSync(new URL('bonsai-checkpoint.json', path), 'utf8')).checkpoints[0]
  assert.equal(checkpoint.revision, revision)
  assert.equal(checkpoint.reportDigest, sha256(check))
  assert.equal(decision.status, 'reject')
  assert.deepEqual(decision.violations, [`Retained size exceeds ceiling by ${decision.requiredReduction} tokens`])
  assert.deepEqual(snapshot.unrooted, [])
  assert.equal(snapshot.evidence?.complete, true)
  const requiredIds = snapshot.contracts.checks.map(({ id }) => id)
  const observedIds = snapshot.evidence?.checks.map(({ id, status }) => {
    assert.equal(status, 'passed')
    return id
  })
  assert.equal(requiredIds.length, 337)
  assert.deepEqual(observedIds, requiredIds)
  assert.ok(checkpoint.feedbackMs <= 20000)

  const config = readConfig(root)
  const files = inventory(root, config.maintained, config.exclude)
  assert.equal(fingerprint(root, files, config), snapshot.fingerprint)
  const raw = measureSource(root, files)
  assert.deepEqual(raw.problems, [])
  const counts = (entries: { file: string; tokens: number }[]) => entries.map(({ file, tokens }) => [file, tokens])
  assert.deepEqual(counts(raw.files), counts(snapshot.source.files))
  const retained = raw.files.reduce((sum, { tokens }) => sum + tokens, 0)
  assert.equal(retained, observedTotal)
  assert.equal(retained, decision.retained)
  assert.equal(ceiling(decision.surface, config.policy), decision.ceiling)
  assert.equal(retained - decision.ceiling, decision.requiredReduction)

  return {
    revision, tree, fingerprint: snapshot.fingerprint, reportDigest: checkpoint.reportDigest,
    configurationDigest: sha256(readFileSync(resolve(root, 'bonsai.json'))),
    scope: checkpoint.inventory.scope, budgetPolicy: checkpoint.inventory.budgetPolicy,
    lexicalIdentity: checkpoint.measurementIdentity.lexical,
    reportedChecker: checkpoint.identity.checker,
    runtime: checkpoint.identity.runtime, compiler: checkpoint.identity.compiler,
    profile: checkpoint.verification.profile, workers: checkpoint.verification.workers,
    observedAt: checkpoint.observedAt, feedbackMs: checkpoint.feedbackMs,
    observedBehaviorIds: sha256(JSON.stringify(requiredIds)),
    verifiedObservations: requiredIds.length, inventoryRowsMatched: files.length,
    recomputedRawTokens: retained, evaluatedCeiling: decision.ceiling, requiredReduction: decision.requiredReduction,
  }
})
for (const record of records.slice(1)) {
  for (const key of ['configurationDigest', 'scope', 'budgetPolicy', 'lexicalIdentity', 'runtime', 'compiler', 'profile', 'workers', 'observedBehaviorIds'] as const)
    assert.deepEqual(record[key], records[0]![key], key)
}
console.log(JSON.stringify({ records, reconstruction: 'The current raw measurer independently reproduced every archived file charge on each exact Git tree. Each original behavioral run keeps its own checker identity and observed verdict.' }, null, 2))
