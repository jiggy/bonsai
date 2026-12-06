import { createHash } from 'node:crypto'
import {
  reviewLifecycle,
  validateLifecycle,
  type IntentLifecycleFields,
  type LifecycleFinding,
  type LifecycleProblem,
} from './intent-lifecycle.ts'
import type { ContractCase, Contracts } from './model.ts'
import { pairKey } from './surface.ts'

const states = ['experimental', 'established', 'retiring', 'retired'] as const
type CommitmentState = (typeof states)[number]

export type IntentConfig = {
  purpose: string
  jobs: Record<string, string>
  commitments: Record<
    string,
    IntentLifecycleFields & { title: string; jobs: string[]; state: CommitmentState }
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

const matches = (cases: IntentCase[], plan: string[]) =>
  cases.length === plan.length && cases.every((entry, index) => entry.fingerprint === plan[index])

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

  const historical = base ? footprints(base) : undefined
  let plan = config.approved
  if (historical) {
    if (config.transition && matches(historical, config.transition)) plan = config.transition
    else if (!matches(historical, config.approved)) {
      result.problems.push('The selected base matches neither reviewed intent plan')
    } else if (config.transition && matches(cases, config.transition)) plan = config.transition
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
  else if (cases.length === plan.length && !matches(cases, plan))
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
