import type { Check, Component, Relationship, Snapshot, Source } from '../src/model.ts'
import { evaluate } from '../src/policy.ts'
import { buildSnapshot } from '../src/retention.ts'
import type { ReportContext, ReportInput } from '../src/report/model.ts'

export function reportSource(fields: Partial<Source> = {}): Source {
  return { files: [], components: [], relationships: [], actions: {}, problems: [], ...fields }
}

export function reportContext(maintained: string[]): ReportContext {
  return {
    config: {
      maintained,
      bindings: 'bindings.ts',
      policy: {
        bootstrap: 100,
        bootstrapSurface: 1,
        perDoubling: 10,
        hardLimit: 200,
        maxFeedbackMs: 1500,
      },
    },
    root: '/project',
    configFile: '/project/bonsai.json',
    origin: { root: 'flag', base: 'default', policy: 'project' },
    project: 'orders',
    generatedAt: '2026-10-31T12:00:00.000Z',
  }
}

export function reportInput(
  context: ReportContext,
  fingerprint: string,
  elapsedMs: number,
  source: Source,
  checks: Check[] = [],
  analysis?: Snapshot['analysis'],
): ReportInput {
  const contracts = {
    pairs: checks.map(({ action, selector }) => `${action}/${selector}`),
    checks,
    cases: [],
    problems: [],
  }
  const snapshot = buildSnapshot(fingerprint, contracts, source)
  if (analysis) snapshot.analysis = analysis
  return {
    snapshot,
    decision: evaluate(undefined, snapshot, context.config.policy),
    timing: { elapsedMs, stages: [] },
  }
}

export function component(
  file: string,
  id: string,
  tokens: number,
  fields: Partial<Pick<Component, 'kind' | 'name' | 'line'>> = {},
): Component {
  return { id, file, tokens, kind: 'production', name: id, line: 1, ...fields }
}

export function staticRelationship(
  file: string,
  from: string,
  to: string,
  line = 1,
  kind: Relationship['kind'] = 'reference',
): Relationship {
  return { from, to, kind, origin: 'static', sourceRef: { file, line } }
}
