import type { Config, Decision, Snapshot } from './model.ts'
import { validSnapshot } from './snapshot-schema.ts'
import { ceiling } from './policy.ts'
import { digest, replayBasis, validRetainedInventory, weightedCost } from './retained-cost.ts'
import type { RetainedInventory } from './retained-cost.ts'
import { validExecutionIdentity, type ExecutionIdentity } from './identity.ts'

type Checkpoint = {
  fingerprint: string
  revision?: string
  reportDigest: string
  inventory?: RetainedInventory
  inventorySource?: 'archived-reclassification'
  identity?: ExecutionIdentity
  actual: Pick<
    Decision,
    | 'status'
    | 'surface'
    | 'retained'
    | 'ceiling'
    | 'requiredReduction'
    | 'allowanceUnit'
    | 'retainedCost'
  >
  analysisComplete: boolean
  evidence: { complete: boolean; passed: number; required: number }
  feedbackMs: number | null
}

const schema = 'bonsai-history-v1'
const count = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const hash = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const gitRevision = (value: unknown) =>
  typeof value === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)
function actualDecision(value: Checkpoint['actual']) {
  return (
    value &&
    ['pass', 'reject', 'incomplete'].includes(value.status) &&
    count(value.surface) &&
    count(value.retained) &&
    count(value.ceiling) &&
    count(value.requiredReduction) &&
    (value.allowanceUnit === undefined || value.allowanceUnit === 'cost-units') &&
    (value.retainedCost === undefined ||
      (value.allowanceUnit === 'cost-units' &&
        value.retainedCost.model === 'weighted-v1' &&
        count(value.retainedCost.units) &&
        count(value.retainedCost.derivedTokens)))
  )
}

function validCheckpoint(value: Checkpoint) {
  return (
    value &&
    hash(value.fingerprint) &&
    hash(value.reportDigest) &&
    (value.revision === undefined || gitRevision(value.revision)) &&
    (value.inventory === undefined || validRetainedInventory(value.inventory)) &&
    (value.inventorySource === undefined ||
      (value.inventorySource === 'archived-reclassification' &&
        value.revision !== undefined &&
        value.inventory !== undefined)) &&
    actualDecision(value.actual) &&
    (value.identity === undefined || validExecutionIdentity(value.identity)) &&
    (!value.inventory ||
      Object.values(value.inventory.tokens).reduce((total, amount) => total + amount, 0) ===
        value.actual.retained) &&
    typeof value.analysisComplete === 'boolean' &&
    value.evidence &&
    typeof value.evidence.complete === 'boolean' &&
    count(value.evidence.passed) &&
    count(value.evidence.required) &&
    value.evidence.passed <= value.evidence.required &&
    (value.feedbackMs === null ||
      (typeof value.feedbackMs === 'number' &&
        Number.isFinite(value.feedbackMs) &&
        value.feedbackMs >= 0))
  )
}

export function readCheckpoints(input: string, revision?: string): Checkpoint[] {
  const report = JSON.parse(input)
  if (report?.schema === schema) {
    if (revision) throw new Error('Use --revision with a saved check report')
    if (
      Array.isArray(report.checkpoints) &&
      report.checkpoints.length &&
      report.checkpoints.every(validCheckpoint)
    )
      return report.checkpoints
    throw new Error('Invalid retained-cost checkpoint')
  }
  if (revision !== undefined && !gitRevision(revision))
    throw new Error('--revision needs the full commit ID associated with the saved report')
  if (!validSnapshot(report?.snapshot) || !actualDecision(report.decision))
    throw new Error('Expected a saved check report or a retained-cost checkpoint')
  const snapshot: Snapshot = report.snapshot
  const decision: Decision = report.decision
  const { status, surface, retained, ceiling, requiredReduction, allowanceUnit, retainedCost } =
    decision
  const evidence = snapshot.evidence
  const checkpoint = {
    fingerprint: snapshot.fingerprint,
    ...(revision && { revision }),
    reportDigest: digest(input),
    ...(snapshot.retainedInventory && { inventory: snapshot.retainedInventory }),
    ...(snapshot.identity && { identity: snapshot.identity }),
    actual: { status, surface, retained, ceiling, requiredReduction, allowanceUnit, retainedCost },
    analysisComplete:
      snapshot.analysis?.status === 'complete' &&
      !snapshot.source.problems.length &&
      !snapshot.contracts.problems.length,
    evidence: {
      complete: evidence?.complete === true && evidence.fingerprint === snapshot.fingerprint,
      passed: evidence?.checks.filter((check) => check.status === 'passed').length ?? 0,
      required: snapshot.contracts.checks.length,
    },
    feedbackMs: snapshot.timing?.feedback?.elapsedMs ?? null,
  }
  if (!validCheckpoint(checkpoint)) throw new Error('Saved check measurements disagree')
  return [checkpoint]
}

export function retainedHistory(checkpoints: Checkpoint[], proposed?: Config) {
  const comparison = proposed && {
    policy: digest(JSON.stringify(proposed)),
    records: checkpoints.map(
      ({ inventory, fingerprint, reportDigest, actual, analysisComplete }) => {
        const subject = { fingerprint, reportDigest }
        if (!analysisComplete)
          return { ...subject, unavailable: 'The saved report has incomplete analysis' }
        if (!inventory || inventory.replayBasis !== replayBasis(proposed))
          return {
            ...subject,
            unavailable: 'Inventory or non-budget policy changed. Collect a fresh report',
          }
        const policy = proposed.policy
        const cost = policy.retainedCost && weightedCost(inventory, policy.retainedCost)
        if (cost && cost.problems.length)
          return { ...subject, unavailable: cost.problems.join('\n') }
        const units = cost ? 'cost-units' : 'tokens'
        const retained = cost?.units ?? actual.retained
        const allowance = ceiling(actual.surface, policy)
        return {
          ...subject,
          units,
          retained,
          allowance,
          overage: Math.max(0, retained - allowance),
          fits: retained <= allowance,
        }
      },
    ),
  }
  const changes = checkpoints.slice(1).map((current, index) => {
    const previous = checkpoints[index]!
    const sameScope = !!current.inventory && current.inventory.scope === previous.inventory?.scope
    const sameMetric =
      !!current.inventory &&
      current.inventory.schema === previous.inventory?.schema &&
      current.identity?.compiler.name === previous.identity?.compiler.name &&
      current.identity?.compiler.version === previous.identity?.compiler.version
    const sameBudgetPolicy =
      !!current.inventory && current.inventory.budgetPolicy === previous.inventory?.budgetPolicy
    const comparable =
      sameScope && sameMetric && current.analysisComplete && previous.analysisComplete
    return {
      from: previous.reportDigest,
      to: current.reportDigest,
      sameScope,
      sameMetric,
      sameBudgetPolicy,
      surfaceChange: current.actual.surface - previous.actual.surface,
      ...(comparable && { rawTokenChange: current.actual.retained - previous.actual.retained }),
      ...(comparable &&
        sameBudgetPolicy && {
          allowanceChange: current.actual.ceiling - previous.actual.ceiling,
          ...(current.actual.retainedCost &&
            previous.actual.retainedCost && {
              weightedCostChange:
                current.actual.retainedCost.units - previous.actual.retainedCost.units,
            }),
        }),
    }
  })
  return { schema, checkpoints, changes, ...(comparison && { comparison }) }
}
