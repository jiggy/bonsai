import { createHash } from 'node:crypto'
import {
  reviewLifecycle,
  validateLifecycle,
  type IntentLifecycleFields,
  type LifecycleFinding,
  type LifecycleProblem,
} from './intent-lifecycle.ts'
import type { ContractCase, Contracts, Snapshot, Verification } from './model.ts'
import { pairKey } from './surface.ts'

export { objectiveHistory } from './product-review.ts'

const states = ['experimental', 'established', 'retiring', 'retired'] as const
type CommitmentState = (typeof states)[number]

export type IntentConfig = {
  purpose: string
  jobs: Record<string, string>
  objectives?: Record<string, { outcome: string; metric: string }>
  commitments: Record<
    string,
    IntentLifecycleFields & {
      title: string
      jobs: string[]
      state: CommitmentState
      objective?: string
    }
  >
} & ({ mode: 'review' } | { mode: 'enforce'; approved: string[]; transition?: string[] })

type IntentCase = {
  id: string
  name: string
  fingerprint: string
  commitments: string[]
  checks: string[]
  authorized: boolean
}

export type IntentAssessment = {
  mode: IntentConfig['mode']
  cases: IntentCase[]
  pairs: string[]
  enduringPairs: string[]
  asOf: string
  review: Record<string, LifecycleFinding[]>
  missingApproved: number
  uncoveredObligations: string[]
  problems: string[]
  violations: string[]
}

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0
const id = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value)
const fingerprint = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
const list = (value: unknown, accept: (entry: unknown) => boolean): value is string[] =>
  Array.isArray(value) && [...value].every(accept)
const strings = (value: unknown): value is string[] =>
  list(value, (entry) => typeof entry === 'string')
const calendarDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value

export function validateIntent(value: unknown): void {
  if (value === undefined) return
  if (
    !object(value) ||
    (value.mode !== 'review' && value.mode !== 'enforce') ||
    !text(value.purpose)
  )
    throw new Error(
      'Set intent.mode to review or enforce and describe the product purpose in intent.purpose',
    )
  if (value.mode === 'enforce' && !list(value.approved, fingerprint))
    throw new Error('Set intent.approved to the ordered fingerprints of the reviewed scenarios')
  if (value.transition !== undefined && !list(value.transition, fingerprint))
    throw new Error(
      'Set intent.transition to the ordered fingerprints of the reviewed replacement plan',
    )
  if (
    !object(value.jobs) ||
    Object.entries(value.jobs).some(([key, title]) => !id(key) || !text(title))
  )
    throw new Error('Set intent.jobs to job IDs with non-empty descriptions')
  if (value.objectives !== undefined) {
    if (!object(value.objectives))
      throw new Error('Set intent.objectives to an object keyed by objective ID')
    for (const [key, objective] of Object.entries(value.objectives))
      if (!id(key) || !object(objective) || !text(objective.outcome) || !text(objective.metric))
        throw new Error(
          `Set objective ${JSON.stringify(key)} to a slug with an outcome and metric reference`,
        )
  }
  if (!object(value.commitments))
    throw new Error('Set intent.commitments to an object keyed by commitment ID')
  for (const [key, commitment] of Object.entries(value.commitments)) {
    if (
      !id(key) ||
      !object(commitment) ||
      !text(commitment.title) ||
      !Array.isArray(commitment.jobs) ||
      !commitment.jobs.length ||
      !commitment.jobs.every(id) ||
      !states.some((state) => state === commitment.state)
    )
      throw new Error(
        `Set commitment ${JSON.stringify(key)} to a slug with a title, job IDs, and a valid state`,
      )
    if (commitment.objective !== undefined && !id(commitment.objective))
      throw new Error(`Set intent.commitments.${key}.objective to an objective ID`)
    validateLifecycle(key, commitment)
  }
}

// Preserve actual argument and assertion values, including property and step order.
// Location IDs and prose can move independently of the executable plan.
function valueFootprint(value: unknown): unknown {
  if (typeof value === 'number') return ['number', Object.is(value, -0) ? '-0' : String(value)]
  if (value === undefined) return ['undefined']
  if (Array.isArray(value)) return ['array', value.map(valueFootprint)]
  if (object(value))
    return ['object', Object.entries(value).map(([key, member]) => [key, valueFootprint(member)])]
  return ['value', value]
}

function caseFingerprint(scenario: ContractCase, commitments: string[]) {
  const steps = scenario.steps.map((step) =>
    step.kind === 'action'
      ? ['action', step.action, valueFootprint(step.input)]
      : [
          'observation',
          step.check.action,
          step.check.selector,
          valueFootprint(step.check.expected),
        ],
  )
  return createHash('sha256')
    .update(JSON.stringify(['bonsai-intent-case-v1', commitments, steps]))
    .digest('hex')
}

function footprints(contracts: Contracts): IntentCase[] {
  return contracts.cases.map((scenario) => {
    const commitments = [...new Set(scenario.intent)].sort()
    return {
      id: scenario.id,
      name: scenario.name,
      fingerprint: caseFingerprint(scenario, commitments),
      commitments,
      checks: scenario.steps.flatMap((step) =>
        step.kind === 'observation' ? [step.check.id] : [],
      ),
      authorized: false,
    }
  })
}

// Render the compiled values rather than their raw JSON serialization, which
// would turn negative zero into zero and omit undefined object members.
function reviewString(value: string): string {
  return JSON.stringify(value).replace(
    /[\u007f-\u009f\u2028\u2029\p{Cf}]/gu,
    (character) => `\\u{${character.codePointAt(0)!.toString(16)}}`,
  )
}

function reviewValue(value: unknown): string {
  if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value)
  if (typeof value === 'string') return reviewString(value)
  if (value === undefined) return 'undefined'
  if (Array.isArray(value)) return `[${value.map(reviewValue).join(', ')}]`
  if (object(value))
    return `{${Object.entries(value)
      .map(([key, member]) => `${reviewString(key)}: ${reviewValue(member)}`)
      .join(', ')}}`
  return JSON.stringify(value)
}

/** Review the same compiled occurrences used by approval, without granting it. */
export function reviewIntentPlan(
  base: Contracts,
  candidate: Contracts,
  profile: Verification['profile'],
) {
  if (base.problems.length || candidate.problems.length)
    return {
      status: 'incomplete' as const,
      problems: { base: base.problems, candidate: candidate.problems },
    }

  const before = footprints(base)
  const after = footprints(candidate)
  const describe = (
    { id, name, fingerprint, commitments }: IntentCase,
    steps: ContractCase['steps'],
    index: number,
  ) => ({
    position: index + 1,
    id,
    name,
    fingerprint,
    commitments,
    steps: steps.map((step) =>
      step.kind === 'action'
        ? { kind: step.kind, action: step.action, input: reviewValue(step.input) }
        : {
            kind: step.kind,
            action: step.check.action,
            selector: step.check.selector,
            expected: reviewValue(step.check.expected),
          },
    ),
  })
  const positions = new Map<string, { indices: number[]; used: number }>()
  for (const [index, entry] of before.entries()) {
    const previous = positions.get(entry.fingerprint)
    if (previous) previous.indices.push(index)
    else positions.set(entry.fingerprint, { indices: [index], used: 0 })
  }
  const matched = new Set<number>()
  const order: { base: number; candidate: number }[] = []
  const added = after.flatMap((entry, index) => {
    const previous = positions.get(entry.fingerprint)
    if (previous && previous.used < previous.indices.length) {
      const base = previous.indices[previous.used++]!
      matched.add(base)
      order.push({ base, candidate: index })
      return []
    }
    return [describe(entry, candidate.cases[index]!.steps, index)]
  })
  const removed = before.flatMap((entry, index) =>
    matched.has(index) ? [] : [describe(entry, base.cases[index]!.steps, index)],
  )
  const priorOrder = [...matched].sort((a, b) => a - b)
  const reordered =
    profile === 'in-process-v1'
      ? order.flatMap(({ base, candidate }, index) => {
          if (base === priorOrder[index]) return []
          const { id, name, fingerprint } = after[candidate]!
          return [{ id, name, fingerprint, from: base + 1, to: candidate + 1 }]
        })
      : []
  return {
    status: 'complete' as const,
    profile,
    before: before.map(({ fingerprint }) => fingerprint),
    after: after.map(({ fingerprint }) => fingerprint),
    removed,
    added,
    reordered,
  }
}

function matches(actual: string[], plan: string[], ordered: boolean) {
  if (actual.length !== plan.length) return false
  const expected = ordered ? plan : [...plan].sort()
  return (ordered ? actual : [...actual].sort()).every(
    (fingerprint, index) => fingerprint === expected[index],
  )
}

export function matchesReviewedBase(
  config: Extract<IntentConfig, { mode: 'enforce' }>,
  fingerprints: string[],
  profile: Verification['profile'],
) {
  const ordered = profile === 'in-process-v1'
  return (
    matches(fingerprints, config.approved, ordered) ||
    (config.transition !== undefined && matches(fingerprints, config.transition, ordered))
  )
}

function commitmentFor(config: IntentConfig, tag: string) {
  return Object.hasOwn(config.commitments, tag) ? config.commitments[tag] : undefined
}

function linked(config: IntentConfig, entry: IntentCase) {
  const commitments = entry.commitments.map((tag) => commitmentFor(config, tag))
  return (
    commitments.every(
      (commitment) => commitment && commitment.jobs.every((job) => Object.hasOwn(config.jobs, job)),
    ) && commitments.some((commitment) => commitment && commitment.state !== 'retired')
  )
}

export function assessIntent(
  config: IntentConfig,
  contracts: Contracts,
  base?: Contracts,
  asOf = new Date().toISOString().slice(0, 10),
  profile: Verification['profile'] = 'isolated-scenarios-v1',
): IntentAssessment {
  const cases = footprints(contracts)
  const lifecycle = reviewLifecycle(config.commitments, asOf)
  const result: IntentAssessment = {
    mode: config.mode,
    cases,
    pairs: contracts.pairs,
    enduringPairs: [],
    asOf,
    review: lifecycle.findings,
    missingApproved: 0,
    uncoveredObligations: [],
    problems: lifecycle.problems.map(lifecycleProblem),
    violations: [],
  }
  if (config.mode === 'review') return result

  const historical = base && footprints(base).map(({ fingerprint }) => fingerprint)
  const actual = cases.map(({ fingerprint }) => fingerprint)
  const ordered = profile === 'in-process-v1'
  let plan = config.approved
  if (historical) {
    if (config.transition && matches(historical, config.transition, ordered))
      plan = config.transition
    else if (!matches(historical, config.approved, ordered)) {
      result.problems.push('The selected base matches neither reviewed intent plan')
    } else if (config.transition && matches(actual, config.transition, ordered))
      plan = config.transition
  }

  const remaining = new Map<string, number>()
  for (const hash of plan) remaining.set(hash, (remaining.get(hash) ?? 0) + 1)
  for (const entry of cases) {
    const available = remaining.get(entry.fingerprint) ?? 0
    if (available) remaining.set(entry.fingerprint, available - 1)
    const description = JSON.stringify(entry.name) + ` (${entry.id})`
    if (!available)
      result.violations.push(`Scenario ${description} is outside the reviewed intent plan`)
    else if (!linked(config, entry))
      result.violations.push(`Scenario ${description} needs a linked, active product commitment`)
    else entry.authorized = true
  }

  const missing = [...remaining.values()].reduce((total, count) => total + count, 0)
  result.missingApproved = missing
  if (missing)
    result.violations.push(
      `${missing} approved scenario${missing === 1 ? ' is' : 's are'} missing or changed`,
    )
  else if (ordered && cases.length === plan.length && !matches(actual, plan, ordered))
    result.violations.push('Scenario execution order differs from the reviewed intent plan')

  const covered = new Set<string>()
  const enduring = new Set<string>()
  const approved = authorizedChecks(result)
  for (const entry of cases) {
    if (!entry.authorized) continue
    for (const tag of entry.commitments) covered.add(tag)
    if (
      entry.commitments.some((tag) => {
        const details = config.commitments[tag]!
        return details.obligation || details.state === 'established' || details.state === 'retiring'
      })
    )
      for (const check of entry.checks) enduring.add(check)
  }
  for (const [commitment, details] of Object.entries(config.commitments)) {
    if (details.obligation && !covered.has(commitment)) {
      result.uncoveredObligations.push(commitment)
      result.violations.push(`Active obligation ${commitment} has no authorized scenario`)
    }
  }

  const allPairs = new Set<string>()
  const enduringPairs = new Set<string>()
  for (const check of contracts.checks) {
    if (!approved.has(check.id)) continue
    const pair = pairKey(check.action, check.selector)
    allPairs.add(pair)
    if (enduring.has(check.id)) enduringPairs.add(pair)
  }
  result.pairs = [...allPairs].sort()
  result.enduringPairs = [...enduringPairs].sort()
  return result
}

export function authorizedChecks(intent: IntentAssessment) {
  return new Set(intent.cases.flatMap((entry) => (entry.authorized ? entry.checks : [])))
}

export function withdrawalImpact(config: IntentConfig, snapshot: Snapshot, id: string) {
  const commitment = commitmentFor(config, id)
  if (!commitment) return
  const approved =
    snapshot.intent?.mode === 'enforce' ? authorizedChecks(snapshot.intent) : undefined
  const checks = snapshot.contracts.checks.filter((check) => !approved || approved.has(check.id))
  const affected = new Set<string>()
  const withdrawn = new Set<string>()
  const unresolved = new Set(
    commitment.jobs.some((job) => !Object.hasOwn(config.jobs, job)) ? [id] : [],
  )
  for (const scenario of snapshot.contracts.cases) {
    if (!scenario.intent?.includes(id)) continue
    let shared = false
    for (const tag of scenario.intent) {
      const linked = commitmentFor(config, tag)
      if (!linked || linked.jobs.some((job) => !Object.hasOwn(config.jobs, job)))
        unresolved.add(tag)
      else if (tag !== id && linked.state !== 'retired') shared = true
    }
    for (const step of scenario.steps) {
      if (step.kind !== 'observation') continue
      const { id: check } = step.check
      affected.add(check)
      if (!shared) withdrawn.add(check)
    }
  }
  const remaining = checks.filter((check) => !withdrawn.has(check.id))
  const remainingActions = new Set(remaining.map((check) => check.action))
  const affectedActions = new Set(
    checks.filter((check) => affected.has(check.id)).map((check) => check.action),
  )
  const withoutAncestry: string[] = []
  const shared: string[] = []
  for (const component of snapshot.source.components) {
    if (component.kind !== 'production') continue
    const origins = (snapshot.ancestry[component.id] ?? []).filter(
      (check) => !approved || approved.has(check),
    )
    if (!origins.some((check) => affected.has(check))) continue
    const components = origins.every((check) => withdrawn.has(check)) ? withoutAncestry : shared
    components.push(component.id)
  }
  const flag = commitment.bet?.flag
  const dependentCommitments = []
  const otherFlagCommitments = []
  for (const other of Object.keys(config.commitments).sort()) {
    const { state, bet } = config.commitments[other]!
    if (state === 'retired') continue
    if (bet?.dependsOn?.includes(id)) dependentCommitments.push({ id: other, state })
    if (other !== id && flag && bet?.flag === flag) otherFlagCommitments.push({ id: other, state })
  }
  return {
    commitment: { id, ...commitment },
    dependentCommitments,
    ...(flag && { rolloutFlag: { reference: flag, otherCommitments: otherFlagCommitments } }),
    withdrawnActions: [...affectedActions].filter((action) => !remainingActions.has(action)).sort(),
    sharedActions: [...affectedActions].filter((action) => remainingActions.has(action)).sort(),
    withdrawnObservations: checks.filter((check) => withdrawn.has(check.id)),
    components: { withoutAncestry: withoutAncestry.sort(), shared: shared.sort() },
    surface: new Set(checks.map((check) => pairKey(check.action, check.selector))).size,
    remainingSurface: new Set(remaining.map((check) => pairKey(check.action, check.selector))).size,
    unresolved: [...unresolved].sort(),
  }
}

function lifecycleProblem(problem: LifecycleProblem) {
  if (problem.status === 'dependency-cycle')
    return `Experiment dependency cycle ${problem.cycle.join(' → ')}`
  return `Experiment ${problem.commitment} depends on unknown commitment ${JSON.stringify(problem.dependency)}`
}

function validFinding(entry: unknown) {
  return (
    object(entry) &&
    ((entry.status === 'due' && calendarDate(entry.reviewBy) && text(entry.review)) ||
      (entry.status === 'pending' &&
        (entry.reviewBy === undefined || calendarDate(entry.reviewBy)) &&
        text(entry.review)) ||
      (entry.status === 'supported' && text(entry.source) && text(entry.review)) ||
      (entry.status === 'contradicted' && text(entry.source)) ||
      ((entry.status === 'dependency-scope' || entry.status === 'dependency-open') &&
        list(entry.dependsOn, id)))
  )
}

export function validIntentAssessment(value: unknown): value is IntentAssessment {
  return (
    object(value) &&
    (value.mode === 'review' || value.mode === 'enforce') &&
    Array.isArray(value.cases) &&
    [...value.cases].every(
      (entry) =>
        object(entry) &&
        text(entry.id) &&
        typeof entry.name === 'string' &&
        fingerprint(entry.fingerprint) &&
        strings(entry.commitments) &&
        strings(entry.checks) &&
        typeof entry.authorized === 'boolean',
    ) &&
    strings(value.pairs) &&
    strings(value.enduringPairs) &&
    calendarDate(value.asOf) &&
    object(value.review) &&
    Object.values(value.review).every(
      (findings) => Array.isArray(findings) && [...findings].every(validFinding),
    ) &&
    typeof value.missingApproved === 'number' &&
    Number.isSafeInteger(value.missingApproved) &&
    value.missingApproved >= 0 &&
    list(value.uncoveredObligations, id) &&
    strings(value.problems) &&
    strings(value.violations)
  )
}

export function traceIntent(
  config: IntentConfig,
  contracts: Contracts,
  checks: string[],
  assessment?: IntentAssessment,
) {
  const selected = new Set(checks)
  const approved = assessment?.mode === 'enforce' ? authorizedChecks(assessment) : undefined
  const paths = new Map<string | undefined, string[]>()
  for (const scenario of contracts.cases) {
    const observations = scenario.steps.flatMap((step) =>
      step.kind === 'observation' && selected.has(step.check.id) ? [step.check.id] : [],
    )
    if (!observations.length) continue
    for (const tag of scenario.intent?.length ? scenario.intent : [undefined]) {
      const path = paths.get(tag) ?? []
      path.push(...observations)
      paths.set(tag, path)
    }
  }
  return [...paths].map(([tag, observations]) => {
    const commitment = tag === undefined ? undefined : commitmentFor(config, tag)
    const jobs: { id: string; title: string }[] = []
    const missingJobs: string[] = []
    for (const job of new Set(commitment?.jobs)) {
      if (Object.hasOwn(config.jobs, job)) jobs.push({ id: job, title: config.jobs[job]! })
      else missingJobs.push(job)
    }
    return {
      status:
        tag === undefined ? 'unlinked' : commitment && !missingJobs.length ? 'linked' : 'unknown',
      checks: observations,
      ...(approved && { authorizedChecks: observations.filter((check) => approved.has(check)) }),
      purpose: config.purpose,
      ...(tag === undefined ? {} : { tag }),
      ...(commitment &&
        tag !== undefined && {
          commitment: {
            id: tag,
            title: commitment.title,
            state: commitment.state,
            ...(commitment.obligation && { obligation: commitment.obligation }),
            ...(commitment.bet && { bet: commitment.bet }),
            ...(commitment.retirement && { retirement: commitment.retirement }),
          },
          review: assessment?.review[tag] ?? [],
        }),
      jobs,
      missingJobs,
    }
  })
}
