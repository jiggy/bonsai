export type OperationalGuardrail = {
  status: 'met' | 'breached' | 'inconclusive'
  summary: string
  source: string
}

export type IntentLifecycleFields = {
  obligation?: string
  bet?: {
    hypothesis: string
    review: string
    reviewBy?: string
    dependsOn?: string[]
    flag?: string
    evidence?: {
      status: 'supported' | 'contradicted' | 'inconclusive'
      source: string
      limitations?: string
    }
    guardrail?: OperationalGuardrail
  }
  retirement?: string
}

export type LifecycleFinding =
  | { status: 'due' | 'pending'; review: string; reviewBy?: string }
  | { status: 'supported'; source: string; review: string }
  | { status: 'contradicted'; source: string }
  | { status: 'dependency-scope' | 'dependency-open'; dependsOn: string[] }

export type LifecycleProblem =
  | { status: 'invalid-dependency' | 'dangling-dependency'; commitment: string; dependency: string }
  | { status: 'dependency-cycle'; cycle: string[] }

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown) => typeof value === 'string' && value.trim().length > 0
const commitmentId = (value: unknown) =>
  typeof value === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value)

function utcDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function validateLifecycle(id: string, commitment: Record<string, unknown>): void {
  const { obligation, bet, retirement, state } = commitment
  const path = `intent.commitments.${id}`
  if (obligation !== undefined && !text(obligation))
    throw new Error(`Describe the obligation in ${path}.obligation`)
  if ((retirement !== undefined || state === 'retiring') && !text(retirement))
    throw new Error(`Describe the retirement plan in ${path}.retirement`)
  if (state === 'retired' && obligation !== undefined)
    throw new Error(`Resolve the active obligation in ${path}.obligation before retiring`)
  if (bet === undefined && state !== 'experimental') return
  if (!object(bet) || !text(bet.hypothesis) || !text(bet.review))
    throw new Error(`Describe the hypothesis and review condition in ${path}.bet`)
  if (bet.reviewBy !== undefined && !utcDate(bet.reviewBy))
    throw new Error(`Set ${path}.bet.reviewBy to a UTC calendar date in YYYY-MM-DD format`)
  if (
    bet.dependsOn !== undefined &&
    (!Array.isArray(bet.dependsOn) || ![...bet.dependsOn].every(commitmentId))
  )
    throw new Error(`Set ${path}.bet.dependsOn to a list of commitment IDs`)
  if (bet.flag !== undefined && (typeof bet.flag !== 'string' || !/^[^\s\p{Cc}]+$/u.test(bet.flag)))
    throw new Error(
      `Set ${path}.bet.flag to a flag key or URL without spaces or control characters`,
    )
  const { evidence, guardrail } = bet
  if (
    evidence !== undefined &&
    (!object(evidence) ||
      (evidence.status !== 'supported' &&
        evidence.status !== 'contradicted' &&
        evidence.status !== 'inconclusive') ||
      !text(evidence.source) ||
      (evidence.limitations !== undefined && !text(evidence.limitations)))
  )
    throw new Error(
      `Set ${path}.bet.evidence to a support status, source, and optional limitations`,
    )
  if (
    guardrail !== undefined &&
    (!object(guardrail) ||
      (guardrail.status !== 'met' &&
        guardrail.status !== 'breached' &&
        guardrail.status !== 'inconclusive') ||
      !text(guardrail.summary) ||
      !text(guardrail.source))
  )
    throw new Error(
      `Set ${path}.bet.guardrail to a met, breached, or inconclusive status with a summary and source`,
    )
}

function dependencyCycles(dependencies: Map<string, string[]>): LifecycleProblem[] {
  const problems: LifecycleProblem[] = []
  const complete = new Set<string>()
  const active = new Map<string, number>()
  for (const [id, edges] of dependencies) {
    if (complete.has(id)) continue
    const stack = [{ id, edges: edges.values() }]
    active.set(id, 0)
    while (stack.length) {
      const current = stack.at(-1)!
      const next = current.edges.next()
      if (next.done) {
        complete.add(current.id)
        active.delete(current.id)
        stack.pop()
        continue
      }
      const dependency = next.value
      const start = active.get(dependency)
      if (start !== undefined) {
        problems.push({
          status: 'dependency-cycle',
          cycle: [...stack.slice(start).map((entry) => entry.id), dependency],
        })
      } else if (!complete.has(dependency)) {
        active.set(dependency, stack.length)
        stack.push({ id: dependency, edges: dependencies.get(dependency)!.values() })
      }
    }
  }
  return problems
}

export function reviewLifecycle(
  commitments: Record<string, IntentLifecycleFields & { state: string }>,
  asOf: string,
): { findings: Record<string, LifecycleFinding[]>; problems: LifecycleProblem[] } {
  if (!utcDate(asOf)) throw new Error('Review lifecycle as of a UTC date in YYYY-MM-DD format')
  const findings = new Map<string, LifecycleFinding[]>()
  const problems: LifecycleProblem[] = []
  const dependencies = new Map<string, string[]>()
  for (const id of Object.keys(commitments).sort()) {
    const { bet, state } = commitments[id]!
    const scope: string[] = []
    const review: LifecycleFinding[] = []
    for (const dependency of [...new Set(bet?.dependsOn)].sort()) {
      if (!commitmentId(dependency))
        problems.push({ status: 'invalid-dependency', commitment: id, dependency })
      else if (!Object.hasOwn(commitments, dependency))
        problems.push({ status: 'dangling-dependency', commitment: id, dependency })
      else scope.push(dependency)
    }
    dependencies.set(id, scope)
    if (state === 'experimental' && bet) {
      const { reviewBy, evidence } = bet
      if (reviewBy && reviewBy <= asOf) review.push({ status: 'due', review: bet.review, reviewBy })
      else if (!evidence || evidence.status === 'inconclusive')
        review.push({ status: 'pending', review: bet.review, ...(reviewBy && { reviewBy }) })
      if (evidence?.status === 'supported')
        review.push({ status: 'supported', source: evidence.source, review: bet.review })
      if (evidence?.status === 'contradicted')
        review.push({ status: 'contradicted', source: evidence.source })
      const open = scope.filter((dependency) => {
        const upstream = commitments[dependency]!
        return (
          upstream.state === 'retiring' ||
          upstream.state === 'retired' ||
          (upstream.state === 'experimental' && upstream.bet?.evidence?.status !== 'supported')
        )
      })
      if (open.length) review.push({ status: 'dependency-open', dependsOn: open })
    }
    if (scope.length) review.push({ status: 'dependency-scope', dependsOn: scope })
    findings.set(id, review)
  }
  return {
    findings: Object.fromEntries(findings),
    problems: problems.concat(dependencyCycles(dependencies)),
  }
}
