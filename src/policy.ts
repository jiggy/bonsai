import { validateStructuralPolicy, validControlDepth } from './control-depth.ts'
import type { Policy, Snapshot, Decision, Verification, Evidence, Contracts } from './model.ts'
import { sameExecutionIdentity, validExecutionIdentity } from './identity.ts'
import { validateRunnerRequirements, validRunnerEvidence, runnerViolations } from './runners.ts'
import { validJigRouteReceipts, jigEvidenceProblems } from './jig-evidence.ts'
import { runtimeJigRoutes } from './retention.ts'
import { requiredOnePageJourneys, validOnePageEvidence } from './one-page-journey.ts'
import { isDeepStrictEqual } from 'node:util'
import {
  digest,
  projectRetainedCost,
  retainedInventoryMatchesSource,
  validRetainedInventory,
  validateRetainedCostPolicy,
} from './retained-cost.ts'
import {
  assessIntent,
  authorizedChecks,
  validIntentAssessment,
  type IntentConfig,
} from './intent.ts'

export function validateVerification(verification: Verification | undefined): void {
  if (verification === undefined) return
  if (
    !verification ||
    typeof verification !== 'object' ||
    Array.isArray(verification) ||
    (verification.profile !== 'isolated-scenarios-v1' &&
      verification.profile !== 'in-process-v1') ||
    !Number.isSafeInteger(verification.workers) ||
    verification.workers < 1 ||
    (verification.profile === 'in-process-v1' && verification.workers !== 1) ||
    Object.keys(verification).some((key) => key !== 'profile' && key !== 'workers')
  )
    throw new Error('Invalid verification execution profile or worker count')
}

/** Validate serialized facts before policy or worker code reads their contents. */
export function validEvidence(value: unknown): value is Evidence {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const evidence = value as Evidence
  if (
    evidence.schema !== 'bonsai-evidence-v2' ||
    !validExecutionIdentity(evidence.identity) ||
    typeof evidence.fingerprint !== 'string' ||
    !evidence.fingerprint.length ||
    (evidence.profile !== 'in-process-v1' && evidence.profile !== 'isolated-scenarios-v1') ||
    typeof evidence.complete !== 'boolean' ||
    !Number.isFinite(evidence.elapsedMs) ||
    evidence.elapsedMs < 0 ||
    !Array.isArray(evidence.checks)
  )
    return false
  if (evidence.jigRoutes !== undefined && !validJigRouteReceipts(evidence.jigRoutes)) return false
  if (evidence.onePageJourneys !== undefined && !validOnePageEvidence(evidence.onePageJourneys))
    return false
  if (evidence.bindingImport !== undefined) {
    const receipt = evidence.bindingImport
    if (
      !receipt ||
      typeof receipt !== 'object' ||
      Array.isArray(receipt) ||
      receipt.adapter !== 'project-bindings-v1' ||
      typeof receipt.file !== 'string' ||
      !receipt.file.length ||
      typeof receipt.fingerprint !== 'string' ||
      !receipt.fingerprint.length
    )
      return false
  }
  return [...evidence.checks].every(
    (check) =>
      check &&
      typeof check === 'object' &&
      !Array.isArray(check) &&
      typeof check.id === 'string' &&
      check.id.length > 0 &&
      (check.status === 'passed' || check.status === 'failed' || check.status === 'missing') &&
      (check.error === undefined || typeof check.error === 'string') &&
      (check.response === undefined || typeof check.response === 'string'),
  )
}

export function validatePolicy(policy: Policy): void {
  validateStructuralPolicy(policy.structural)
  validateRetainedCostPolicy(policy.retainedCost)
  for (const key of [
    'bootstrap',
    'bootstrapSurface',
    'perDoubling',
    'hardLimit',
    'maxFeedbackMs',
  ] as const) {
    if (!Number.isFinite(policy[key]) || policy[key] < 0) throw new Error(`Invalid policy.${key}`)
  }
  if (policy.bootstrapSurface < 1 || policy.maxFeedbackMs === 0)
    throw new Error('bootstrapSurface and maxFeedbackMs must be positive')
}
export function ceiling(surface: number, policy: Policy): number {
  return Math.floor(
    Math.min(
      policy.hardLimit,
      policy.bootstrap +
        policy.perDoubling * Math.log2(Math.max(1, surface / policy.bootstrapSurface)),
    ),
  )
}
export const retained = (snapshot: Snapshot) =>
  snapshot.source.files.reduce((total, file) => total + file.tokens, 0)

export function measureRetainedCost(
  snapshot: Snapshot,
  policy: Policy,
): ReturnType<typeof projectRetainedCost> {
  const inventory = snapshot.retainedInventory
  if (!policy.retainedCost && inventory?.schema !== 'retained-inventory-v2') return { problems: [] }
  if (
    !validRetainedInventory(inventory) ||
    (policy.retainedCost && inventory.budgetPolicy !== digest(JSON.stringify(policy))) ||
    !retainedInventoryMatchesSource(inventory, snapshot.source)
  )
    return {
      problems: [
        `Required ${policy.retainedCost ? 'weighted ' : ''}retained inventory is missing or incomplete`,
      ],
    }
  return projectRetainedCost(inventory, policy.retainedCost)
}

export function unboundActionProblems({ contracts, source }: Snapshot): string[] {
  return contracts.checks
    .filter(({ action }) => !Object.hasOwn(source.actions, action))
    .map(({ action }) => `Unbound action: ${action}`)
}

/** Pure acceptance decision. Missing facts and measured violations both block. */
export function evaluate(
  base: Snapshot | undefined,
  candidate: Snapshot,
  policy: Policy,
  intentConfig?: IntentConfig,
  historicalIntent?: Contracts,
): Decision {
  validatePolicy(policy)
  const asOf =
    intentConfig?.mode === 'enforce' && validIntentAssessment(candidate.intent)
      ? candidate.intent.asOf
      : undefined
  const profile = candidate.verification?.profile
  const intent =
    intentConfig?.mode === 'enforce'
      ? assessIntent(
          intentConfig,
          candidate.contracts,
          historicalIntent ?? base?.contracts,
          asOf,
          profile,
        )
      : undefined
  const baseSurface =
    base &&
    (intentConfig?.mode === 'enforce'
      ? assessIntent(intentConfig, base.contracts, base.contracts, asOf, profile).pairs.length
      : base.contracts.pairs.length)
  const surface = intent?.pairs.length ?? candidate.contracts.pairs.length
  const budget = ceiling(surface, policy)
  const enduringSurface = intent?.enduringPairs.length
  const enduringCeiling =
    enduringSurface === undefined ? undefined : ceiling(enduringSurface, policy)
  const violations: string[] = []
  let incomplete = false
  const missing = (message: string) => {
    incomplete = true
    violations.push(message)
  }
  const measured = measureRetainedCost(candidate, policy)
  const baseMeasured = base && measureRetainedCost(base, policy)
  const size = measured.measurement?.rawTokens ?? retained(candidate)
  const baseSize = base && (baseMeasured?.measurement?.rawTokens ?? retained(base))
  for (const problem of measured.problems) missing(problem)
  for (const problem of baseMeasured?.problems ?? []) missing(`Base inventory · ${problem}`)
  if (intent) {
    const approved = authorizedChecks(intent)
    if (
      !isDeepStrictEqual(intent, candidate.intent) ||
      Object.values(candidate.ancestry).some((checks) =>
        checks.some((check) => !approved.has(check)),
      )
    )
      missing('Product intent assessment does not match the reviewed contracts and ancestry')
    for (const problem of intent.problems) missing(problem)
    violations.push(...intent.violations)
  } else if (candidate.intent?.mode === 'enforce') {
    missing('The effective enforce-mode intent configuration is required to evaluate this snapshot')
  }
  for (const problem of [...candidate.contracts.problems, ...candidate.source.problems])
    missing(problem)
  for (const problem of unboundActionProblems(candidate)) missing(problem)
  try {
    validateVerification(candidate.verification)
  } catch {
    missing('Verification execution metadata is invalid')
  }
  const evidence = candidate.evidence
  if (
    candidate.schema !== 'bonsai-snapshot-v1' ||
    !validEvidence(evidence) ||
    !sameExecutionIdentity(candidate.identity, evidence.identity) ||
    !evidence.complete ||
    evidence.fingerprint !== candidate.fingerprint ||
    evidence.profile !== (candidate.verification?.profile ?? 'isolated-scenarios-v1')
  ) {
    missing('Required evidence is missing, incomplete, or belongs to another candidate')
  } else {
    const journeys = requiredOnePageJourneys(candidate.contracts, candidate.source.onePageJourneys)
    const reportedJourneys = evidence.onePageJourneys
    if (
      (journeys.size || reportedJourneys) &&
      (!reportedJourneys ||
        reportedJourneys.manifestDigest !== candidate.source.onePageJourneys?.manifestDigest ||
        !isDeepStrictEqual(reportedJourneys.verified, [...journeys.keys()]) ||
        !isDeepStrictEqual(
          new Set(Object.keys(reportedJourneys.outputs)),
          new Set(journeys.values()),
        ))
    )
      missing(
        'One page journey receipts are missing or mismatched. Check the browser action against the current build',
      )
    const requiredRoutes = runtimeJigRoutes(candidate.contracts, candidate.source)
    if (
      (candidate.source.jigRoutes !== undefined || candidate.jigRouteRequirements !== undefined) &&
      !isDeepStrictEqual(requiredRoutes, candidate.jigRouteRequirements)
    )
      missing('Required Jig route selections are missing or mismatched in the candidate')
    for (const problem of jigEvidenceProblems(requiredRoutes, evidence.jigRoutes ?? []))
      missing(problem)
    for (const boundary of candidate.source.bindingImports ?? []) {
      if (
        evidence.bindingImport?.adapter !== boundary.adapter ||
        evidence.bindingImport.file !== boundary.bindings ||
        evidence.bindingImport.fingerprint !== candidate.fingerprint
      )
        missing(`Binding import evidence is missing or mismatched: ${boundary.from}`)
    }
    const expected = new Set(candidate.contracts.checks.map((c) => c.id))
    const reported = new Set<string>()
    for (const result of evidence.checks) {
      if (reported.has(result.id) || !expected.has(result.id))
        missing(`Unexpected or duplicate evidence: ${result.id}`)
      reported.add(result.id)
    }
    for (const check of candidate.contracts.checks) {
      const result = evidence.checks.find((result) => result.id === check.id)
      if (!result || result.status === 'missing') missing(`Missing required check: ${check.id}`)
      else if (result.status !== 'passed')
        violations.push(`Failed check: ${check.id}: ${result.error ?? 'assertion failed'}`)
    }
    if (!Number.isFinite(evidence.elapsedMs) || evidence.elapsedMs < 0)
      missing('Invalid feedback measurement')
    else if (evidence.elapsedMs > policy.maxFeedbackMs)
      violations.push(
        `Feedback time ${Math.ceil(evidence.elapsedMs)}ms exceeds ${policy.maxFeedbackMs}ms`,
      )
  }
  try {
    validateRunnerRequirements(candidate.runners)
    const required = candidate.runners ?? []
    const reported = candidate.runnerEvidence ?? []
    if (!Array.isArray(reported)) throw new Error('Invalid supporting runner evidence')
    const seen = new Set<string>()
    for (const item of reported) {
      if (
        !validRunnerEvidence(item) ||
        seen.has(item.id) ||
        !required.some((r) => r.id === item.id)
      ) {
        missing('Supporting runner evidence is invalid, duplicated, or unexpected')
        continue
      }
      seen.add(item.id)
    }
    for (const requirement of required) {
      const item = reported.find(
        (result) => validRunnerEvidence(result) && result.id === requirement.id,
      )
      if (
        !item ||
        item.fingerprint !== candidate.fingerprint ||
        !sameExecutionIdentity(candidate.identity, item.identity)
      ) {
        missing(`Supporting verification is missing or stale: ${requirement.id}`)
        continue
      }
      const verdict = runnerViolations(requirement, item, candidate.source)
      for (const problem of verdict.problems) {
        const message = `Supporting verification ${requirement.id}: ${problem}`
        if (verdict.status === 'incomplete') missing(message)
        else violations.push(message)
      }
    }
  } catch (error) {
    missing(`Supporting verification metadata is invalid: ${String(error)}`)
  }
  if (policy.structural) {
    const facts = candidate.source.controlDepth
    if (!validControlDepth(facts, candidate.source.files) || !facts.complete)
      missing('Required control-depth-v1 measurement is missing or incomplete')
    else
      for (const region of facts.regions)
        if (region.depth > policy.structural.maxDepth)
          violations.push(
            `Control-flow depth ${region.depth} exceeds ${policy.structural.maxDepth} at ${region.file}:${region.deepestLine}:${region.deepestColumn} (${region.name})`,
          )
  }
  for (const id of candidate.unrooted) violations.push(`No contract ancestry: ${id}`)
  const billable = policy.retainedCost ? measured.cost?.units : size
  const reduction = billable === undefined ? 0 : Math.max(0, billable - budget)
  if (reduction) violations.push(retainedOverage(reduction, Boolean(policy.retainedCost)))
  return {
    status: incomplete ? 'incomplete' : violations.length ? 'reject' : 'pass',
    retained: size,
    ...(policy.retainedCost && { allowanceUnit: 'cost-units' as const }),
    ...(measured.cost && { retainedCost: measured.cost }),
    ...(measured.measurement && { retainedMeasurement: measured.measurement }),
    ceiling: budget,
    requiredReduction: reduction,
    surface,
    violations,
    ...(enduringSurface !== undefined &&
      enduringCeiling !== undefined && {
        capacity: {
          enduringSurface,
          enduringCeiling,
          temporaryAllowance: budget - enduringCeiling,
        },
      }),
    ...(baseSize !== undefined &&
      baseSurface !== undefined && {
        base: {
          retained: baseSize,
          surface: baseSurface,
          additionalCapacity: budget - ceiling(baseSurface, policy),
          retainedChange: size - baseSize,
          ...(measured.cost &&
            baseMeasured?.cost && {
              costChange: measured.cost.units - baseMeasured.cost.units,
            }),
        },
      }),
  }
}

export function retainedOverage(reduction: number, weighted: boolean) {
  return weighted
    ? `Retained cost exceeds ceiling by ${reduction} cost units`
    : `Retained size exceeds ceiling by ${reduction} tokens`
}
