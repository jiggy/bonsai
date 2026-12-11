import type { IntentAssessment, IntentConfig } from './intent.ts'

type Commitment = IntentConfig['commitments'][string]

function upstreamCommitments(intent: IntentConfig, bet: Commitment['bet']) {
  return [...new Set(bet?.dependsOn)].sort().map((id) => {
    const upstream = Object.hasOwn(intent.commitments, id) ? intent.commitments[id] : undefined
    return {
      id,
      state: upstream?.state,
      evidence: upstream?.bet?.evidence,
      guardrail: upstream?.bet?.guardrail,
    }
  })
}

/** Project recorded review facts from effective intent, with lifecycle dates from the check. */
export function projectProductReview(intent?: IntentConfig, assessment?: IntentAssessment) {
  if (!intent) return
  const entries = []
  const lifecycle = assessment?.review
  for (const id of Object.keys(intent.commitments).sort()) {
    const {
      state,
      title,
      objective: reference,
      bet,
      obligation,
      retirement,
    } = intent.commitments[id]!
    if (state === 'retired') continue
    const definition =
      reference && intent.objectives && Object.hasOwn(intent.objectives, reference)
        ? intent.objectives[reference]
        : undefined
    const objective =
      reference && definition
        ? { id: reference, outcome: definition.outcome, metric: definition.metric }
        : undefined
    const unknownObjective = objective ? undefined : reference
    const findings = (lifecycle && Object.hasOwn(lifecycle, id) ? lifecycle[id]! : []).filter(
      ({ status }) => status !== 'dependency-scope' && status !== 'dependency-open',
    )
    const upstream = upstreamCommitments(intent, bet)
    if (
      state !== 'experimental' &&
      state !== 'retiring' &&
      !bet?.evidence &&
      !bet?.guardrail &&
      !upstream.length &&
      !unknownObjective
    )
      continue
    entries.push({
      id,
      title,
      state,
      objective,
      unknownObjective,
      hypothesis: bet?.hypothesis,
      review: bet?.review,
      reviewBy: bet?.reviewBy,
      flag: bet?.flag,
      evidence: bet?.evidence,
      guardrail: bet?.guardrail,
      obligation,
      retirement,
      upstream,
      findings,
    })
  }
  return {
    mode: intent.mode,
    asOf: assessment?.asOf,
    entries,
    problems: assessment?.problems ?? [],
  }
}

export type ProductReview = NonNullable<ReturnType<typeof projectProductReview>>

export function objectiveHistory(intent: IntentConfig | undefined, id: string) {
  if (!intent?.objectives || !Object.hasOwn(intent.objectives, id)) return
  const { outcome, metric } = intent.objectives[id]!
  const experiments = []
  const linkedCommitments = []
  for (const commitment of Object.keys(intent.commitments).sort()) {
    const { objective, title, state, bet, obligation, retirement } = intent.commitments[commitment]!
    if (objective !== id) continue
    if (state === 'experimental' || state === 'retiring') {
      linkedCommitments.push({
        id: commitment,
        title,
        state,
        hypothesis: bet?.hypothesis,
        review: bet?.review,
        evidence: bet?.evidence,
        guardrail: bet?.guardrail,
        reviewBy: bet?.reviewBy,
        flag: bet?.flag,
        obligation,
        retirement,
        upstream: upstreamCommitments(intent, bet),
      })
    } else if (bet) {
      const { hypothesis, review, evidence, guardrail } = bet
      experiments.push({ id: commitment, title, state, hypothesis, review, evidence, guardrail })
    }
  }
  return {
    objective: { id, outcome, metric },
    experiments,
    ...(linkedCommitments.length > 0 && { linkedCommitments }),
  }
}
