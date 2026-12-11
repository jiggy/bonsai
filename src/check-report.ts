import type { CheckTiming, Decision, Snapshot, TimingStage } from './model.ts'
import type { HumanLine } from './cli-interface.ts'
import type { LifecycleFinding, OperationalGuardrail } from './intent-lifecycle.ts'
import { checkDiagnostics, type CheckDiagnostic } from './check-diagnostics.ts'
import { retainedOverage } from './policy.ts'
import type { ProductReview } from './product-review.ts'

type Options = {
  bindings: string
  verbose: boolean
  limit: number
  invocation: (words: string[]) => string
  productReview?: ProductReview
}
type ReviewEntry = ProductReview['entries'][number]
type StyledLine = Exclude<HumanLine, string>
const line = (text: string, role: StyledLine['role'] = 'text'): StyledLine => ({
  text,
  role,
})

export function guardrailLine(
  guardrail: OperationalGuardrail,
  indent: string,
  historical = false,
) {
  return line(
    indent + guardrailMessage(guardrail),
    historical || guardrail.status === 'met' ? 'detail' : 'warning',
  )
}

export function guardrailMessage(guardrail: OperationalGuardrail) {
  return `Operational guardrail ${guardrail.status} · ${guardrail.summary} · ${guardrail.source}`
}

export function productEvidenceLines(
  evidence: ReviewEntry['evidence'],
  indent: string,
  findingShown = false,
): StyledLine[] {
  if (!evidence) return []
  return [
    ...(findingShown
      ? []
      : [line(`${indent}Evidence ${evidence.status} · ${evidence.source}`, 'detail')]),
    ...(evidence.limitations
      ? [line(`${indent}Evidence limits · ${evidence.limitations}`, 'detail')]
      : []),
  ]
}

export function upstreamReviewLines(
  upstream: ProductReview['entries'][number]['upstream'],
  indent: string,
): HumanLine[] {
  return upstream.flatMap(({ id, state, evidence, guardrail }) => [
    line(
      `${indent}Upstream commitment ${id} · ${state ?? 'unknown'}`,
      state ? 'detail' : 'warning',
    ),
    ...productEvidenceLines(evidence, indent + '  '),
    ...(guardrail ? [guardrailLine(guardrail, indent + '  ', state === 'established')] : []),
  ])
}

const bounded = <T>(items: T[], limit: number) => (limit ? items.slice(0, limit) : items)
const tree = (
  items: string[],
  role: Exclude<HumanLine, string>['role'] = 'text',
  depth = 1,
): HumanLine[] =>
  items.map((text, index) =>
    line(`${'  '.repeat(depth)}${index === items.length - 1 ? '└─' : '├─'} ${text}`, role),
  )

export const duration = (milliseconds: number) =>
  milliseconds < 1000 ? `${Math.round(milliseconds)}ms` : `${(milliseconds / 1000).toFixed(1)}s`

export function lifecycleMessage(finding: LifecycleFinding) {
  switch (finding.status) {
    case 'due':
      return `Experiment review due ${finding.reviewBy} · ${finding.review}`
    case 'pending':
      return `Experiment review pending · ${finding.review}`
    case 'supported':
      return `Evidence supports the hypothesis · ${finding.source} · ${finding.review}`
    case 'contradicted':
      return `Evidence contradicts the hypothesis · ${finding.source}`
    case 'dependency-scope':
      return `Declared dependencies · ${finding.dependsOn.join(', ')} · See the trial record for what each must provide`
    case 'dependency-open':
      return `Review declared dependencies · ${finding.dependsOn.join(', ')}`
  }
}

export function productReviewDetails(
  entry: ReviewEntry,
  findings = entry.findings,
  indent = '',
): StyledLine[] {
  const { review, evidence, guardrail, state } = entry
  return [
    ...findings.map((item) => line(indent + lifecycleMessage(item), 'detail')),
    ...(review && !findings.some((item) => 'review' in item)
      ? [line(`${indent}Review · ${review}`, 'detail')]
      : []),
    ...productEvidenceLines(
      evidence,
      indent,
      findings.some((item) => item.status === evidence?.status),
    ),
    ...(guardrail ? [guardrailLine(guardrail, indent, state === 'established')] : []),
  ]
}

function productReviewLines(
  review: ProductReview,
  lifecycle: NonNullable<Snapshot['intent']>['review'] | undefined,
  options: Options,
): HumanLine[] {
  const { limit, verbose } = options
  const actionable: {
    objective?: ReviewEntry['objective']
    lines: HumanLine[]
  }[] =
    review.mode === 'review'
      ? review.problems.map((problem) => ({ lines: [line(`  △ ${problem}`, 'warning')] }))
      : []
  const details: typeof actionable = []
  const history: typeof actionable = []
  const actions = [
    ['contradicted', 'Review whether to revise or withdraw'],
    ['supported', 'Review whether to establish the commitment'],
    ['due', 'Review the experiment and collect any missing evidence'],
  ] as const
  for (const entry of review.entries) {
    const { id, state, findings, objective, unknownObjective, evidence, guardrail, upstream } =
      entry
    const retiring = state === 'retiring'
    const historical = state === 'established'
    const dependencyOpen =
      lifecycle &&
      Object.hasOwn(lifecycle, id) &&
      lifecycle[id]!.some((item) => item.status === 'dependency-open')
    const needsGuardrailReview = !historical && guardrail && guardrail.status !== 'met'
    const showPending = Boolean(objective || guardrail || evidence || upstream.length)
    const shown = findings.filter((item) => verbose || item.status !== 'pending' || showPending)
    if (
      !retiring &&
      !shown.length &&
      !unknownObjective &&
      !evidence &&
      !guardrail &&
      !upstream.length
    )
      continue
    const action = retiring
      ? 'Review the retirement plan'
      : needsGuardrailReview
        ? 'Review the operational guardrail before deciding'
        : (actions.find(([status]) => findings.some((item) => item.status === status))?.[1] ??
          (unknownObjective
            ? 'Review the objective link'
            : dependencyOpen
              ? 'Review declared dependencies'
              : undefined))
    const indent = objective ? '    ' : '  '
    const detail = indent + '  '
    const status = historical
      ? 'Experiment history'
      : showPending && shown.some((item) => item.status === 'pending')
        ? 'Review what evidence is still needed'
        : 'Review details'
    const lines: HumanLine[] = [
      line(
        `${indent}${action ? '△ ' : ''}${id} · ${action ?? status}`,
        action ? 'warning' : 'text',
      ),
    ]
    if (unknownObjective)
      lines.push(line(`${detail}Unknown objective · ${unknownObjective}`, 'warning'))
    const facts = [
      ...productReviewDetails(entry, shown, detail),
      ...upstreamReviewLines(upstream, detail),
    ]
    if (historical && action && facts.length) lines.push(line(detail + status, 'detail'))
    lines.push(...facts)
    if (retiring) {
      if (entry.obligation)
        lines.push(line(`${detail}Active obligation · ${entry.obligation}`, 'warning'))
      if (entry.retirement)
        lines.push(line(`${detail}Migration plan · ${entry.retirement}`, 'detail'))
      lines.push(line(`${detail}Next → ${options.invocation(['impact', id])}`, 'command'))
    }
    const section = action ? actionable : historical ? history : details
    section.push({ objective, lines })
  }
  const entries = [...actionable, ...details, ...history]
  if (!entries.length) return []
  const hidden = limit ? entries.length - limit : 0
  const groups = new Map<string, HumanLine[]>()
  const sections: HumanLine[][] = []
  for (const { objective, lines } of bounded(entries, limit)) {
    if (!objective) {
      sections.push(lines)
      continue
    }
    const { id, outcome, metric } = objective
    let group = groups.get(id)
    if (!group) {
      group = [
        line(`  Objective ${id} · ${outcome}`),
        line(`    Metric definition · ${metric}`, 'detail'),
        line(`    Next → ${options.invocation(['explain', 'objective', id])}`, 'command'),
      ]
      groups.set(id, group)
      sections.push(group)
    }
    group.push(...lines)
  }
  return [
    '',
    line('Product review', 'heading'),
    ...(review.asOf ? [line(`  Assessed as of ${review.asOf} UTC`, 'detail')] : []),
    ...sections.flat(),
    ...(hidden > 0
      ? [
          line(
            `  ${hidden} more review ${hidden === 1 ? 'entry' : 'entries'}. Use --limit 0 to show all`,
            'detail',
          ),
        ]
      : []),
  ]
}

/** Presentation only: the caller supplies measured facts, including partial failures. */
export function timingLines(timing: CheckTiming): HumanLine[] {
  const labels: Record<string, string> = {
    setup: 'Command setup',
    'base-archive': 'Base archive',
    configuration: 'Configuration',
    base: 'Base analysis',
    candidate: 'Candidate check',
    inventory: 'Inventory',
    fingerprint: 'Snapshot fingerprint',
    contracts: 'Contract compilation',
    source: 'Source analysis',
    measurement: 'Retained-size measurement',
    program: 'Compiler setup',
    diagnostics: 'Type checking',
    graph: 'Dependency graph',
    native: 'Rust worker overhead',
    retention: 'Contract ancestry',
    verification: 'Verification',
    integrity: 'Final integrity check',
    evaluation: 'Policy evaluation',
    report: 'Report preparation',
    output: 'Report delivery',
  }
  const stages = (items: TimingStage[], depth = 1): HumanLine[] =>
    items.flatMap((stage, index) => [
      line(
        `${'  '.repeat(depth)}${index === items.length - 1 ? '└─' : '├─'} ${labels[stage.name] ?? stage.name}: ${stage.elapsedMs === null ? 'not run' : duration(stage.elapsedMs)}${stage.status === 'interrupted' ? ' (interrupted)' : stage.status === 'running' ? ' (in progress)' : ''}`,
        stage.status === 'interrupted' ? 'warning' : 'text',
      ),
      ...(stage.stages ? stages(stage.stages, depth + 1) : []),
    ])
  return [
    line('Timing', 'heading'),
    ...stages(timing.stages),
    ...(timing.feedback
      ? [
          line(
            `Feedback window: ${duration(timing.feedback.elapsedMs)} / ${duration(timing.feedback.limitMs)}`,
          ),
        ]
      : []),
  ]
}

export function withTiming(lines: HumanLine[], timing: CheckTiming, verbose: boolean): HumanLine[] {
  const output = [...lines]
  let summary = output.findIndex((item) => typeof item !== 'string' && item.role === 'summary')
  if (summary < 0) {
    output.push('', line(`${duration(timing.elapsedMs)} elapsed`, 'summary'))
    summary = output.length - 1
  } else {
    const item = output[summary] as Exclude<HumanLine, string>
    output[summary] = { ...item, text: `${item.text} · ${duration(timing.elapsedMs)} elapsed` }
  }
  if (verbose) output.splice(summary, 0, ...timingLines(timing), '')
  return output
}

/** A human report groups causes; the evaluator's full JSON facts remain independent. */
export function checkReport(candidate: Snapshot, decision: Decision, options: Options) {
  const { verbose, limit, invocation } = options
  const passed = candidate.evidence?.checks.filter((check) => check.status === 'passed').length ?? 0
  const expected = candidate.contracts.checks.length
  const incomplete = decision.status === 'incomplete'
  const weighted = decision.allowanceUnit === 'cost-units'
  const unit = weighted ? 'cost units' : 'tokens'
  const unbound = candidate.contracts.checks.filter(
    (check) => !Object.hasOwn(candidate.source.actions, check.action),
  )
  const secondary = new Set([
    ...candidate.unrooted.map((id) => `No contract ancestry: ${id}`),
    retainedOverage(decision.requiredReduction, weighted),
    ...(candidate.contracts.problems.length || candidate.source.problems.length
      ? ['Required evidence is missing, incomplete, or belongs to another candidate']
      : []),
    ...unbound.flatMap((check) => {
      const result = candidate.evidence?.checks.find((result) => result.id === check.id)
      return [
        `Missing required check: ${check.id}`,
        ...(result && result.status !== 'passed'
          ? [`Failed check: ${check.id}: ${result.error ?? 'assertion failed'}`]
          : []),
      ]
    }),
  ])
  const blockers = [
    ...new Set(decision.violations.filter((message) => !incomplete || !secondary.has(message))),
  ]
  const diagnostics: CheckDiagnostic[] = incomplete
    ? checkDiagnostics(candidate, options.bindings, blockers, verbose, limit)
    : []
  const accounted = new Set<string>()
  if (!incomplete) {
    const scope = candidate.intent?.violations ?? []
    if (scope.length) {
      const shown = bounded(scope, limit)
      diagnostics.push({
        title: 'Executable contracts differ from the reviewed product scope',
        detail: [
          ...shown,
          ...(shown.length < scope.length
            ? [`${scope.length - shown.length} more scope findings. Use --limit 0 to show all`]
            : []),
        ],
        fix: 'Restore the reviewed scenarios or obtain approval for the exact change in the reviewed policy',
      })
      for (const issue of scope) accounted.add(issue)
    }
    if (decision.requiredReduction) {
      diagnostics.push({
        title: `Retained ${weighted ? 'cost' : 'code'} exceeds the ceiling by ${decision.requiredReduction} ${unit}`,
        detail: [],
        fix: `Reclaim at least ${decision.requiredReduction} ${unit} while preserving required behavior`,
      })
      accounted.add(retainedOverage(decision.requiredReduction, weighted))
    }
    const failed = candidate.evidence?.checks.filter((check) => check.status === 'failed') ?? []
    if (failed.length) {
      const actions = new Map<string, string>()
      for (const scenario of candidate.contracts.cases) {
        let action = scenario.id
        scenario.steps.forEach((step, index) => {
          if (step.kind === 'action') action = `${scenario.id}:${index}`
          else actions.set(step.check.id, action)
        })
      }
      const shown = bounded(failed, limit)
      const groups = new Map<string, typeof failed>()
      for (const result of shown) {
        const action = actions.get(result.id) ?? result.id
        const group = groups.get(action) ?? []
        group.push(result)
        groups.set(action, group)
      }
      const observation = (result: (typeof failed)[number]) => {
        const check = candidate.contracts.checks.find((check) => check.id === result.id)!
        return `${check.file}:${check.line} — ${check.action} → response.${check.selector} — expected ${JSON.stringify(check.expected)}`
      }
      diagnostics.push({
        title: `${failed.length} required ${failed.length === 1 ? 'observation failed' : 'observations failed'}`,
        detail: [
          ...[...groups.values()].flatMap((group) => {
            const first = group[0]!
            return [
              observation(first) +
                (group.length > 1 ? ` (${group.length} failed observations)` : ''),
              ...(first.response
                ? [`Returned: ${first.response}`]
                : !verbose && first.error
                  ? [`Failure: ${first.error.split('\n')[0]}`]
                  : []),
              ...(verbose
                ? group.flatMap((result, index) => [
                    ...(index ? [observation(result)] : []),
                    ...(result.error?.split('\n').filter(Boolean) ?? []),
                  ])
                : []),
            ]
          }),
          ...(shown.length < failed.length
            ? [
                `${failed.length - shown.length} more failed observations. Use --limit 0 to show all`,
              ]
            : []),
        ],
        fix: 'Inspect the returned response or action error, fix its cause, then rerun the check',
      })
      failed.forEach((result) =>
        accounted.add(`Failed check: ${result.id}: ${result.error ?? 'assertion failed'}`),
      )
    }
    if (candidate.unrooted.length) {
      diagnostics.push({
        title: `${candidate.unrooted.length} components have no contract ancestry`,
        detail: [],
        fix:
          candidate.intent?.mode === 'enforce'
            ? 'Remove unsupported code or connect it to an authorized executable contract'
            : 'Remove unsupported code or connect it to required behavior through an executable contract',
      })
      candidate.unrooted.forEach((id) => accounted.add(`No contract ancestry: ${id}`))
    }
    for (const message of blockers.filter((message) => !accounted.has(message)))
      diagnostics.push({
        title: message,
        detail: [],
        fix: message.startsWith('Feedback time')
          ? 'Shorten verification while preserving required checks. Treat any policy change as a separate decision'
          : message.startsWith('Control-flow depth ')
            ? 'Reduce control-flow nesting at the reported location while preserving required behavior'
            : 'Inspect the reported requirement and restore its required verification',
      })
  }
  const problems: HumanLine[] = bounded(diagnostics, limit).flatMap((diagnostic) => [
    line(`✗ ${diagnostic.title}`, 'error'),
    ...diagnostic.detail.map((detail) => line(`  ├─ ${detail}`, 'detail')),
    line(`  └─ Fix: ${diagnostic.fix}`),
  ])
  if (limit && diagnostics.length > limit)
    problems.push(
      line(`${diagnostics.length - limit} more blockers. Use --limit 0 to show all`, 'detail'),
    )
  const interrupted = candidate.source.problems.some((problem) =>
    problem.startsWith('Evidence collection interrupted:'),
  )
  const results = candidate.evidence
    ? incomplete
      ? (['passed', 'failed', 'missing'] as const)
          .flatMap((status) => {
            const count = candidate.evidence!.checks.filter(
              (check) => check.status === status,
            ).length
            return count ? [`${count} ${status}`] : []
          })
          .join(' · ') + ` (${expected} expected)`
      : `${passed} / ${expected} passed`
    : interrupted
      ? `not completed (${expected} expected)`
      : `not run (${expected} expected)`
  const lines: HumanLine[] = [
    line(
      decision.status === 'pass' ? '✓ Pass' : incomplete ? '△ Incomplete' : '✗ Rejected',
      decision.status === 'pass' ? 'success' : incomplete ? 'warning' : 'error',
    ),
    line(`  ├─ Required checks: ${results}`),
    line(`  └─ Contract surface: ${decision.surface} ${decision.surface === 1 ? 'pair' : 'pairs'}`),
  ]
  if (problems.length) lines.push('', line('Blocking issues', 'heading'), ...problems)
  lines.push(
    '',
    line('Inventory measurements', 'heading'),
    ...tree([
      `Retained: ${decision.retained} tokens`,
      ...(weighted
        ? [
            `Weighted retained cost: ${decision.retainedCost ? `${decision.retainedCost.units} ${unit}` : 'measurement unavailable'}`,
          ]
        : []),
      `Configured ceiling: ${decision.ceiling} ${unit}`,
      ...(decision.capacity
        ? [
            `Enduring allowance: ${decision.capacity.enduringCeiling} ${unit}`,
            `Temporary allowance: ${decision.capacity.temporaryAllowance} ${unit}`,
          ]
        : []),
      ...(decision.base
        ? [
            `Retained change: ${decision.base.retainedChange}`,
            ...(decision.base.costChange === undefined
              ? []
              : [`Weighted cost change: ${decision.base.costChange} ${unit}`]),
            `Additional capacity: ${decision.base.additionalCapacity}`,
          ]
        : []),
    ]),
  )
  if (options.productReview)
    lines.push(...productReviewLines(options.productReview, candidate.intent?.review, options))
  if (incomplete && (candidate.unrooted.length || decision.requiredReduction)) {
    lines.push('', line('△ Budget and ancestry findings are provisional', 'warning'))
    if (decision.requiredReduction)
      lines.push(
        line(`  ├─ Potential overage: ${decision.requiredReduction} ${unit} (provisional)`),
      )
    lines.push(line(`  └─ ${candidate.unrooted.length} components without traced contracts`))
  }
  if ((verbose || !incomplete) && candidate.unrooted.length) {
    const groups = new Map<string, string[]>()
    for (const id of candidate.unrooted) {
      const component = candidate.source.components.find((component) => component.id === id)
      const separator = id.lastIndexOf('#')
      const file = component?.file ?? id.slice(0, separator)
      const name = component?.name ?? id.slice(separator + 1)
      groups.set(file, [...(groups.get(file) ?? []), name])
    }
    lines.push(
      '',
      line(incomplete ? 'Additional findings (provisional)' : 'Contract ancestry', 'heading'),
    )
    let remaining = limit || Infinity
    for (const [groupIndex, [file, names]] of [...groups].entries()) {
      if (!remaining) break
      const shown = names.slice(0, remaining)
      remaining -= shown.length
      lines.push(
        line(
          `  ${groupIndex < groups.size - 1 || (limit && candidate.unrooted.length > limit) ? '├─' : '└─'} No contract ancestry: ${file} (${names.length} components)`,
        ),
        ...tree(shown, 'detail', 2),
      )
    }
    if (limit && candidate.unrooted.length > limit)
      lines.push(
        line(
          `  └─ ${candidate.unrooted.length - limit} more components. Use --limit 0 to show all`,
          'detail',
        ),
      )
  }
  if (verbose && candidate.evidence) {
    lines.push('', line('Check results', 'heading'))
    const shown = bounded(candidate.evidence.checks, limit)
    lines.push(
      ...shown.map((result) =>
        line(
          `  ${result === shown.at(-1) && shown.length === candidate.evidence!.checks.length ? '└─' : '├─'} ${result.id}: ${result.status}`,
          result.status === 'failed' ? 'error' : 'detail',
        ),
      ),
    )
    if (shown.length < candidate.evidence.checks.length)
      lines.push(
        line(
          `  └─ ${candidate.evidence.checks.length - shown.length} more results. Use --limit 0 to show all`,
          'detail',
        ),
      )
  }
  const summary = [
    ...(diagnostics.length
      ? [`${diagnostics.length} ${diagnostics.length === 1 ? 'blocker' : 'blockers'}`]
      : []),
    ...(candidate.evidence && passed
      ? [`${passed} checks passed`]
      : !candidate.evidence && expected
        ? [`${expected} checks ${interrupted ? 'not completed' : 'not run'}`]
        : []),
  ]
  if (summary.length) lines.push('', line(summary.join(' · '), 'summary'))
  if (decision.status !== 'pass') {
    const onlyAncestry =
      !incomplete &&
      !decision.requiredReduction &&
      blockers.every((message) => message.startsWith('No contract ancestry:'))
    const recovery = invocation(
      onlyAncestry && candidate.unrooted[0]
        ? ['explain', candidate.unrooted[0]]
        : !verbose &&
            candidate.source.problems.some((problem) =>
              problem.includes('feedback deadline expired'),
            )
          ? ['check', '--verbose']
          : ['check'],
    )
    lines.push('', line(`Next → ${recovery}`, 'command'))
  }
  return { lines, problems }
}
