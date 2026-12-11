import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fingerprint, inventory, type RetainedFingerprint } from '../../src/inventory.ts'
import type { Config, Decision, Snapshot } from '../../src/model.ts'
import { projectRetainedCost, retainedInventory } from '../../src/retained-cost.ts'

const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const scratch = new URL('./maintenance/', import.meta.url).pathname
const candidate = {
  checkerSource: '3ec84ccbe2dca803bcb279ba11fcb052fa8c1827',
  draftPolicy: '6b8641cc07da18859af8c22184931311a562d929',
}
const draft = JSON.parse(readFileSync(resolve(scratch, 'draft.json'), 'utf8')) as Config
const cases = [
  {
    revision: '3e710b6cbbb1b8c9700a7eeb671dd15cfd3528e2',
    run: 48848096269,
    artifact: 16555633961,
    archive: 'cca2543-pr-root.zip',
  },
  {
    revision: '3b5c803e9bafffa7ade5d60b6a853ed9564c4810',
    run: 48847573074,
    artifact: 16557142974,
    archive: '2278427-pr-root.zip',
  },
].map(({ revision, run, artifact, archive }) => {
  const root = resolve(scratch, revision)
  const config = JSON.parse(readFileSync(resolve(root, 'bonsai.json'), 'utf8')) as Config
  const original = readFileSync(resolve(scratch, revision + '.json'))
  const report = JSON.parse(original.toString()) as { snapshot: Snapshot; decision: Decision }
  const { snapshot, decision } = report
  const files = inventory(root, config.maintained, config.exclude)
  assert.deepEqual(files, snapshot.source.files.map(({ file }) => file))
  assert.equal(fingerprint(root, files, config), snapshot.fingerprint)
  assert.equal(snapshot.evidence?.complete, true)
  assert.equal(snapshot.unrooted.length, 0)
  assert.equal(decision.status, 'reject')
  assert.equal(decision.violations.length, 1)
  const recalibrated = { ...config, policy: { ...config.policy, retainedCost: draft.policy.retainedCost } }
  const formats = new Map<string, RetainedFingerprint>()
  fingerprint(root, files, recalibrated, formats)
  const facts = retainedInventory(snapshot.source, recalibrated, formats)
  const priced = projectRetainedCost(facts, recalibrated.policy.retainedCost)
  assert.deepEqual(priced.problems, [])
  assert.ok(priced.measurement)
  assert.equal(priced.measurement.rawTokens, decision.retained)
  return {
    revision,
    run,
    artifact,
    archive,
    originalReportSha256: digest(original),
    original: {
      status: decision.status,
      retained: decision.retained,
      ceiling: decision.ceiling,
      surface: decision.surface,
      requiredReduction: decision.requiredReduction,
      recordedFeedbackMs: report.snapshot.timing?.feedback?.elapsedMs,
    },
    originalObservationCount: snapshot.evidence.checks.length,
    originalScope: facts.scope,
    reweighted: priced.measurement.units,
    roles: {
      fonts: priced.measurement.files.filter((file) => file.reason === 'declared-passive-font').length,
      instructionFiles: priced.measurement.files.filter((file) => file.role === 'instructions').length,
      copyTokens: priced.measurement.derivedTokens,
    },
  }
})
assert.equal(cases[0]!.originalScope, cases[1]!.originalScope)
assert.equal(cases[0]!.original.surface, cases[1]!.original.surface)
console.log(JSON.stringify({
  ...candidate,
  method: 'Reprice exact archived inventories, using matching original input fingerprints and fresh protected role proofs. No historical handlers or verification ran. Preserve the observed raw verdicts.',
  comparison: 'Each independently hosted PR has the same authorized surface and governing raw policy, with its own archived checkout verdict. Their weighted projections are advisory.',
  observations: cases,
  rawDelta: cases[1]!.original.retained - cases[0]!.original.retained,
  costDelta: cases[1]!.reweighted - cases[0]!.reweighted,
}, null, 2))
