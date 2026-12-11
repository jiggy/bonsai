import { isDeepStrictEqual } from 'node:util'
import {
  sameExecutionIdentity,
  validExecutionIdentity,
  type ExecutionIdentity,
} from './identity.ts'
import type { Config, Decision, Policy, Snapshot } from './model.ts'
import { ceiling, retained, validatePolicy } from './policy.ts'
import {
  digest,
  isWeightedModel,
  lexicalMetrics,
  projectRetainedCost,
  replayBasis,
  validRetainedInventory,
  validRetainedMeasurement,
  type RetainedInventory,
  type RetainedMeasurement,
} from './retained-cost.ts'
import { validSnapshot } from './snapshot-schema.ts'

const budgetKeys = new Set([
  'bootstrap',
  'bootstrapSurface',
  'perDoubling',
  'hardLimit',
  'retainedCost',
])
type RetainedBudget = Omit<Policy, 'maxFeedbackMs' | 'structural'>
type BudgetReplay = { mode: 'budget-only'; budget: RetainedBudget }
type PolicyReference = { revision: string; path: string }
type MeasurementIdentity = {
  schema: 'bonsai-measurement-identity-v1' | 'bonsai-measurement-identity-v2'
  lexical: string
}
type Actual = Pick<
  Decision,
  | 'status'
  | 'surface'
  | 'retained'
  | 'ceiling'
  | 'requiredReduction'
  | 'allowanceUnit'
  | 'retainedCost'
>
type Checkpoint = {
  fingerprint: string
  revision?: string
  sourceTree?: string
  policyReference?: PolicyReference
  observedAt?: string
  reportDigest: string
  inventory?: RetainedInventory
  inventorySource?: 'archived-reclassification'
  identity?: ExecutionIdentity
  measurementIdentity?: MeasurementIdentity
  measurement?: RetainedMeasurement
  verification?: {
    profile?: NonNullable<Snapshot['verification']>['profile']
    workers?: number
    obligations: string
    evidenceSchema?: 'bonsai-evidence-v2'
  }
  authorization?: { mode: 'none' | 'review' | 'enforce'; plan: string }
  actual: Actual
  analysisComplete: boolean
  evidence: { complete: boolean; passed: number; required: number }
  feedbackMs: number | null
}

const schema = 'bonsai-history-v2'
const legacyMeasurementSchema = 'bonsai-measurement-identity-v1'
const measurementSchema = 'bonsai-measurement-identity-v2'
const count = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const hash = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const gitRevision = (value: unknown) =>
  typeof value === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)
const factsDigest = (value: unknown) => digest(JSON.stringify(value))
const utcTimestamp = (value: unknown) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
  new Date(value).toJSON() === value
const legacyLexicalIdentity = ({ compiler }: ExecutionIdentity) =>
  factsDigest([legacyMeasurementSchema, compiler.name, compiler.version, compiler.digest])
const elapsed = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

function measuredLexical(
  inventory: RetainedInventory,
  identity: ExecutionIdentity,
): MeasurementIdentity | undefined {
  if (!inventory.lexical)
    return { schema: legacyMeasurementSchema, lexical: legacyLexicalIdentity(identity) }
  const { compiler, runtime } = identity
  if (inventory.lexical !== lexicalMetrics[compiler.name]) return undefined
  return {
    schema: measurementSchema,
    lexical: factsDigest([
      measurementSchema,
      inventory.lexical,
      compiler.name,
      compiler.version,
      compiler.digest,
      runtime.name,
      runtime.version,
      runtime.options,
    ]),
  }
}

// Use the shared curve and coefficient validation. Replay has no feedback gate.
function policyForBudget(budget: RetainedBudget): Policy {
  if (
    !budget ||
    typeof budget !== 'object' ||
    Array.isArray(budget) ||
    Object.keys(budget).some((key) => !budgetKeys.has(key))
  )
    throw new Error('Expected only the ceiling coefficients and optional retainedCost')
  const policy = { ...budget, maxFeedbackMs: 1 }
  validatePolicy(policy)
  return policy
}

export function readRetainedBudget(input: string): RetainedBudget {
  const budget = JSON.parse(input) as RetainedBudget
  policyForBudget(budget)
  return budget
}

function validPolicyReference(reference: PolicyReference) {
  return (
    reference &&
    gitRevision(reference.revision) &&
    typeof reference.path === 'string' &&
    !/[\\:\x00-\x1f\x7f]/.test(reference.path) &&
    reference.path.split('/').every((part) => part && part !== '.' && part !== '..')
  )
}

function actualDecision(value: Actual) {
  if (
    !value ||
    !['pass', 'reject', 'incomplete'].includes(value.status) ||
    !count(value.surface) ||
    !count(value.retained) ||
    !count(value.ceiling) ||
    !count(value.requiredReduction) ||
    (value.allowanceUnit !== undefined && value.allowanceUnit !== 'cost-units')
  )
    return false
  const cost = value.retainedCost
  if (
    cost !== undefined &&
    (!cost ||
      value.allowanceUnit !== 'cost-units' ||
      !isWeightedModel(cost.model) ||
      !count(cost.units) ||
      !count(cost.derivedTokens) ||
      cost.derivedTokens > value.retained)
  )
    return false
  const charged = value.allowanceUnit ? cost?.units : value.retained
  const reduction = charged === undefined ? 0 : Math.max(0, charged - value.ceiling)
  return (
    (charged !== undefined || value.status === 'incomplete') &&
    value.requiredReduction === reduction &&
    (value.status !== 'pass' || reduction === 0)
  )
}

function validCheckpoint(value: Checkpoint) {
  if (
    !value ||
    !hash(value.fingerprint) ||
    !hash(value.reportDigest) ||
    (value.revision !== undefined && !gitRevision(value.revision)) ||
    (value.sourceTree !== undefined && !gitRevision(value.sourceTree)) ||
    (value.policyReference !== undefined && !validPolicyReference(value.policyReference)) ||
    (value.observedAt !== undefined && !utcTimestamp(value.observedAt)) ||
    !actualDecision(value.actual) ||
    (value.identity !== undefined && !validExecutionIdentity(value.identity)) ||
    (value.inventory !== undefined && !validRetainedInventory(value.inventory)) ||
    (value.inventorySource !== undefined &&
      (value.inventorySource !== 'archived-reclassification' ||
        !value.revision ||
        !value.inventory)) ||
    typeof value.analysisComplete !== 'boolean' ||
    !value.evidence ||
    typeof value.evidence.complete !== 'boolean' ||
    !count(value.evidence.passed) ||
    !count(value.evidence.required) ||
    value.evidence.passed > value.evidence.required ||
    (value.actual.status === 'pass' &&
      (!value.evidence.complete || value.evidence.passed !== value.evidence.required)) ||
    (value.feedbackMs !== null && !elapsed(value.feedbackMs))
  )
    return false
  const {
    inventory,
    measurementIdentity,
    identity,
    measurement,
    actual,
    verification,
    authorization,
  } = value
  const inventoryTokens =
    inventory && Object.values(inventory.tokens).reduce((total, amount) => total + amount, 0)
  const expectedMeasurement = inventory && identity && measuredLexical(inventory, identity)
  if (
    (inventoryTokens !== undefined && inventoryTokens !== actual.retained) ||
    (actual.retainedCost?.model === 'weighted-v3' && measurement === undefined) ||
    (inventory?.lexical !== undefined && identity !== undefined && !expectedMeasurement) ||
    (measurementIdentity !== undefined &&
      (!measurementIdentity ||
        !expectedMeasurement ||
        measurementIdentity.schema !== expectedMeasurement.schema ||
        measurementIdentity.lexical !== expectedMeasurement.lexical)) ||
    (verification !== undefined &&
      (!verification ||
        !hash(verification.obligations) ||
        (verification.profile !== undefined &&
          !['isolated-scenarios-v1', 'in-process-v1'].includes(verification.profile)) ||
        (verification.profile === undefined
          ? verification.workers !== undefined
          : !count(verification.workers) ||
            verification.workers < 1 ||
            (verification.profile === 'in-process-v1' && verification.workers !== 1)) ||
        (verification.evidenceSchema !== undefined &&
          verification.evidenceSchema !== 'bonsai-evidence-v2'))) ||
    (authorization !== undefined &&
      (!authorization ||
        !['none', 'review', 'enforce'].includes(authorization.mode) ||
        !hash(authorization.plan)))
  )
    return false
  return (
    measurement === undefined ||
    (inventory?.schema === 'retained-inventory-v2' &&
      validRetainedMeasurement(measurement, inventory) &&
      measurement.rawTokens === actual.retained &&
      measurement.model === (actual.retainedCost?.model ?? 'raw-v1') &&
      (!actual.retainedCost ||
        (measurement.units === actual.retainedCost.units &&
          measurement.derivedTokens === actual.retainedCost.derivedTokens)))
  )
}

function observedEvidence(snapshot: Snapshot): Checkpoint['evidence'] {
  const { evidence, contracts } = snapshot
  const required = contracts.checks.length
  if (
    !evidence ||
    evidence.fingerprint !== snapshot.fingerprint ||
    !sameExecutionIdentity(evidence.identity, snapshot.identity) ||
    evidence.profile !== (snapshot.verification?.profile ?? 'isolated-scenarios-v1')
  )
    return { complete: false, passed: 0, required }
  const checkIds = new Set(contracts.checks.map(({ id }) => id))
  let passed = 0
  for (const result of evidence.checks) {
    if (!checkIds.delete(result.id)) return { complete: false, passed: 0, required }
    if (result.status === 'passed') passed++
  }
  return {
    complete:
      evidence.complete &&
      evidence.checks.length === required &&
      checkIds.size === 0 &&
      evidence.checks.every(({ status }) => status !== 'missing'),
    passed,
    required,
  }
}

function observeAuthorization({ intent, contracts }: Snapshot): Checkpoint['authorization'] {
  if (intent?.mode !== 'enforce') {
    return { mode: intent?.mode ?? 'none', plan: factsDigest(contracts.pairs) }
  }
  return {
    mode: intent.mode,
    plan: factsDigest([
      intent.pairs,
      intent.enduringPairs,
      intent.cases
        .filter(({ authorized }) => authorized)
        .map(({ fingerprint, commitments }) => [fingerprint, commitments]),
    ]),
  }
}

function completeSupportingEvidence(snapshot: Snapshot) {
  const runners = new Map((snapshot.runners ?? []).map(({ id, adapter }) => [id, adapter]))
  for (const result of snapshot.runnerEvidence ?? []) {
    if (
      result.adapter !== runners.get(result.id) ||
      result.status !== 'passed' ||
      !result.complete ||
      result.fingerprint !== snapshot.fingerprint ||
      !sameExecutionIdentity(result.identity, snapshot.identity)
    )
      return false
    runners.delete(result.id)
  }
  return runners.size === 0
}

export function readCheckpoints(input: string | Buffer, revision?: string): Checkpoint[] {
  const text =
    typeof input === 'string'
      ? input
      : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(input)
  const report = JSON.parse(text)
  if (report?.schema === schema || report?.schema === 'bonsai-history-v1') {
    if (revision !== undefined) throw new Error('Use --revision with a saved check report')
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
  if (revision !== undefined && report?.revision !== undefined && revision !== report.revision)
    throw new Error('--revision disagrees with the saved report revision')
  if (!validSnapshot(report?.snapshot) || !actualDecision(report.decision))
    throw new Error('Expected a saved check report or a retained-cost checkpoint')
  const snapshot: Snapshot = report.snapshot
  const decision: Decision = report.decision
  const { status, surface, ceiling, requiredReduction, allowanceUnit, retainedCost, violations } =
    decision
  const {
    identity,
    intent,
    retainedInventory: inventory,
    verification,
    contracts,
    runners,
  } = snapshot
  const evidence = observedEvidence(snapshot)
  const analysisProblems = snapshot.source.problems.length || contracts.problems.length
  const analysisComplete = snapshot.analysis?.status === 'complete' && !analysisProblems
  const observedSurface = (intent?.mode === 'enforce' ? intent.pairs : contracts.pairs).length
  if (
    retained(snapshot) !== decision.retained ||
    !Array.isArray(violations) ||
    !violations.every((violation) => typeof violation === 'string') ||
    (status !== 'incomplete' && observedSurface !== surface) ||
    (status === 'reject' && !violations.length) ||
    (status === 'pass' &&
      (violations.length ||
        analysisProblems ||
        snapshot.analysis?.status === 'unsupported' ||
        snapshot.unrooted.length ||
        (intent?.mode === 'enforce' && (intent.problems.length || intent.violations.length)) ||
        !completeSupportingEvidence(snapshot)))
  )
    throw new Error('Saved check measurements disagree')
  const observedRevision = report.revision === undefined ? revision : report.revision
  const checkpoint: Checkpoint = {
    fingerprint: snapshot.fingerprint,
    ...(observedRevision !== undefined && { revision: observedRevision }),
    ...(report.sourceTree !== undefined && { sourceTree: report.sourceTree }),
    ...(report.policyReference !== undefined && { policyReference: report.policyReference }),
    ...(report.observedAt !== undefined && { observedAt: report.observedAt }),
    reportDigest: digest(input),
    ...(inventory && { inventory }),
    ...(identity && { identity }),
    ...(inventory &&
      identity && {
        measurementIdentity: measuredLexical(inventory, identity),
      }),
    ...(decision.retainedMeasurement !== undefined && {
      measurement: decision.retainedMeasurement,
    }),
    actual: {
      status,
      surface,
      retained: decision.retained,
      ceiling,
      requiredReduction,
      allowanceUnit,
      retainedCost,
    },
    analysisComplete: analysisComplete && observedSurface === surface,
    evidence,
    verification: {
      ...verification,
      obligations: factsDigest([contracts.cases, contracts.checks, runners]),
      evidenceSchema: snapshot.evidence?.schema,
    },
    authorization: observeAuthorization(snapshot),
    feedbackMs: snapshot.timing?.feedback?.elapsedMs ?? null,
  }
  if (!validCheckpoint(checkpoint)) throw new Error('Saved check measurements disagree')
  return [checkpoint]
}

const continuity = (previous: unknown, current: unknown) =>
  previous === undefined || current === undefined
    ? 'unknown'
    : isDeepStrictEqual(previous, current)
      ? 'same'
      : 'changed'

function knownLexical({ measurementIdentity, inventory, identity }: Checkpoint) {
  return (
    measurementIdentity ??
    (inventory?.schema === 'retained-inventory-v1' && identity
      ? { schema: 'legacy', lexical: legacyLexicalIdentity(identity) }
      : undefined)
  )
}

function compareCheckpoints(previous: Checkpoint, current: Checkpoint) {
  const tree = continuity(previous.sourceTree, current.sourceTree)
  const sameTree = tree === 'unknown' ? undefined : tree === 'same'
  const classification = (inventory?: RetainedInventory) =>
    inventory?.schema === 'retained-inventory-v2'
      ? (inventory.classification ?? inventory.schema)
      : inventory?.schema
  const continuityByDimension = {
    analysis: previous.analysisComplete && current.analysisComplete ? 'same' : 'unknown',
    tree,
    scope: continuity(previous.inventory?.scope, current.inventory?.scope),
    metric: continuity(knownLexical(previous), knownLexical(current)),
    classification: continuity(
      classification(previous.inventory),
      classification(current.inventory),
    ),
    classificationSource: continuity(
      previous.inventory && (previous.inventorySource ?? 'recorded'),
      current.inventory && (current.inventorySource ?? 'recorded'),
    ),
    policy: continuity(previous.inventory?.policy, current.inventory?.policy),
    budgetPolicy: continuity(previous.inventory?.budgetPolicy, current.inventory?.budgetPolicy),
    nonBudgetConfig: continuity(previous.inventory?.replayBasis, current.inventory?.replayBasis),
    policyReference: continuity(previous.policyReference, current.policyReference),
    verification: continuity(previous.verification, current.verification),
    execution: continuity(previous.identity, current.identity),
    authorization: continuity(previous.authorization, current.authorization),
  }
  const sameScope = continuityByDimension.scope === 'same'
  const sameMetric = continuityByDimension.metric === 'same'
  const sameBudgetPolicy = continuityByDimension.budgetPolicy === 'same'
  const comparable = sameScope && sameMetric && continuityByDimension.analysis === 'same'
  const rawTokenChange = comparable ? current.actual.retained - previous.actual.retained : undefined
  const changeKind = sameTree
    ? 'same-tree-accounting'
    : rawTokenChange === undefined
      ? 'discontinuity'
      : sameTree === false
        ? 'different-tree-measurement'
        : 'tree-unconfirmed'
  return {
    from: previous.reportDigest,
    to: current.reportDigest,
    sameScope,
    sameMetric,
    sameBudgetPolicy,
    sameTree,
    changeKind,
    discontinuities: Object.entries(continuityByDimension)
      .filter(([, status]) => status !== 'same')
      .map(([dimension, status]) => ({ dimension, status })),
    surfaceChange: current.actual.surface - previous.actual.surface,
    rawTokenChange,
    ...(comparable &&
      sameBudgetPolicy && {
        allowanceChange: current.actual.ceiling - previous.actual.ceiling,
        ...(continuityByDimension.classification === 'same' &&
          current.actual.status !== 'incomplete' &&
          previous.actual.status !== 'incomplete' &&
          current.actual.retainedCost &&
          previous.actual.retainedCost &&
          current.actual.retainedCost.model === previous.actual.retainedCost.model && {
            weightedCostChange:
              current.actual.retainedCost.units - previous.actual.retainedCost.units,
          }),
      }),
  }
}

export function retainedHistory(checkpoints: Checkpoint[], proposed?: Config | BudgetReplay) {
  const replay =
    proposed &&
    ('policy' in proposed
      ? {
          mode: 'full-config',
          policy: proposed.policy,
          digest: factsDigest(proposed),
          fixed: replayBasis(proposed),
        }
      : {
          mode: proposed.mode,
          policy: policyForBudget(proposed.budget),
          digest: factsDigest(proposed.budget),
        })
  if (replay?.mode === 'full-config') validatePolicy(replay.policy)
  const comparison = replay && {
    mode: replay.mode,
    policy: replay.digest,
    records: checkpoints.map(
      ({ inventory, inventorySource, fingerprint, reportDigest, actual, analysisComplete }) => {
        const subject = { fingerprint, reportDigest }
        if (!analysisComplete)
          return { ...subject, unavailable: 'The saved report has incomplete analysis' }
        if (!inventory)
          return {
            ...subject,
            unavailable: 'The saved record lacks retained inventory. Collect a fresh report',
          }
        if (replay.fixed !== undefined && inventory.replayBasis !== replay.fixed)
          return {
            ...subject,
            unavailable: 'Inventory or non-budget policy changed. Collect a fresh report',
          }
        const { cost, problems } = projectRetainedCost(inventory, replay.policy.retainedCost)
        if (problems.length) return { ...subject, unavailable: problems.join('\n') }
        const units = cost ? 'cost-units' : 'tokens'
        const retained = cost?.units ?? actual.retained
        const allowance = ceiling(actual.surface, replay.policy)
        return {
          ...subject,
          surface: actual.surface,
          scope: inventory.scope,
          classification: inventory.schema,
          ...(inventory.schema === 'retained-inventory-v2' &&
            inventory.classification && { classificationVersion: inventory.classification }),
          ...(inventorySource && { inventorySource }),
          model: cost?.model ?? 'raw-v1',
          ...(cost && { derivedTokens: cost.derivedTokens }),
          units,
          retained,
          allowance,
          overage: Math.max(0, retained - allowance),
          fits: retained <= allowance,
        }
      },
    ),
  }
  const changes = checkpoints
    .slice(1)
    .map((current, index) => compareCheckpoints(checkpoints[index]!, current))
  return {
    schema,
    authority: 'advisory' as const,
    checkpoints,
    changes,
    ...(comparison && { comparison }),
  }
}
