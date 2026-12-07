import type { Contracts, Source, Snapshot } from './model.ts'
import { traceIntent, type IntentConfig } from './intent.ts'

/** Required external selections follow runtime production paths, independently of saved ancestry. */
export function runtimeJigRoutes(
  contracts: Contracts,
  source: Source,
): NonNullable<Source['jigRoutes']> {
  if (!source.jigRoutes?.length) return []
  const components = new Map(source.components.map((component) => [component.id, component]))
  const outgoing = new Map<string, Source['relationships']>()
  for (const edge of source.relationships) {
    const targets = outgoing.get(edge.from) ?? []
    targets.push(edge)
    outgoing.set(edge.from, targets)
  }
  const handlers = new Set(
    contracts.checks.map((check) => source.actions[check.action]).filter(Boolean),
  )
  const queue = [...handlers].map((id) => ({ id: id!, production: true }))
  if (source.registry && contracts.checks.length)
    queue.push({ id: source.registry, production: false })
  const visited = new Set<string>()
  const reached = new Set<string>()
  while (queue.length) {
    const current = queue.pop()!
    const component = components.get(current.id)
    if (!component || (!current.production && component.kind === 'production')) continue
    const state = current.id + '\0' + current.production
    if (visited.has(state)) continue
    visited.add(state)
    if (current.production) reached.add(current.id)
    for (const edge of outgoing.get(current.id) ?? []) {
      if (edge.runtime === false) continue
      const initialization = edge.kind === 'module-initialization'
      if (current.id === source.registry && !initialization) continue
      queue.push({
        id: edge.to,
        production:
          components.get(edge.to)?.kind !== 'test' &&
          (current.production || (current.id === source.registry && initialization)),
      })
    }
  }
  return source.jigRoutes.filter((route) => reached.has(route.from))
}

/** Production ancestry is established before tests are admitted. Tests cannot root production. */
export function buildSnapshot(
  fingerprint: string,
  contracts: Contracts,
  source: Source,
  authorized?: ReadonlySet<string>,
): Snapshot {
  const roots = authorized
    ? contracts.checks.filter((check) => authorized.has(check.id))
    : contracts.checks
  const ancestry: Record<string, string[]> = Object.create(null)
  const memberships = new Map<string, Set<string>>()
  const components = new Map(source.components.map((c) => [c.id, c]))
  const outgoing = new Map<string, Source['relationships']>()
  for (const edge of source.relationships) {
    const targets = outgoing.get(edge.from)
    if (targets) targets.push(edge)
    else outgoing.set(edge.from, [edge])
  }
  const reachable = (id: string, allowProduction: boolean): string[] => {
    const visited = new Map<string, number>()
    const queue: { id: string; runtime: boolean; production: boolean }[] = [
      { id, runtime: true, production: allowProduction },
    ]
    while (queue.length) {
      const next = queue.pop()!
      const target = components.get(next.id)
      if (!target || (!next.production && target.kind === 'production')) continue
      // Follow each runtime/production state while recording the first visit per component.
      const state = 1 << ((next.runtime ? 2 : 0) + (next.production ? 1 : 0))
      const prior = visited.get(next.id) ?? 0
      if (prior & state) continue
      visited.set(next.id, prior | state)
      for (const edge of outgoing.get(next.id) ?? []) {
        const initialization = edge.kind === 'module-initialization'
        if ((initialization || edge.kind === 'entry-point') && !next.runtime) continue
        // Loading the registry can initialize modules, but never admits all its handlers.
        if (next.id === source.registry && !initialization) continue
        const destination = components.get(edge.to)
        queue.push({
          id: edge.to,
          runtime: next.runtime && edge.runtime !== false,
          production:
            destination?.kind !== 'test' &&
            (next.production || (next.id === source.registry && initialization)),
        })
      }
    }
    return [...visited.keys()]
  }
  // Reachability depends on the start and its traversal permissions. Replay
  // the ordered members for each observation to keep its individual ancestry.
  const attach = (contract: string, members: readonly string[]): void => {
    let seen = memberships.get(contract)
    if (!seen) memberships.set(contract, (seen = new Set()))
    for (const id of members) {
      if (seen.has(id)) continue
      seen.add(id)
      const origins = (ancestry[id] ??= [])
      origins.push(contract)
    }
  }
  const handlers = new Map<string, string[]>()
  let registry: string[] | undefined
  let steps: string[] | undefined
  for (const check of roots) {
    const handler = source.actions[check.action]
    if (handler) {
      let members = handlers.get(handler)
      if (!members) handlers.set(handler, (members = reachable(handler, true)))
      attach(check.id, members)
    }
    if (source.registry) attach(check.id, (registry ??= reachable(source.registry, false)))
    if (source.stepRegistry && check.definitionRefs?.length)
      attach(check.id, (steps ??= reachable(source.stepRegistry, false)))
  }
  // Discover subjects through test helpers, independently of ancestry granted
  // to supporting tests. Shared assertions cannot justify unrelated callers.
  for (const component of source.components.filter((c) => c.kind === 'test')) {
    const queue = [component.id]
    const attached = new Set<string>()
    const visited = new Set<string>()
    let members: string[] | undefined
    while (queue.length && attached.size < roots.length) {
      const subject = queue.pop()!
      if (visited.has(subject)) continue
      visited.add(subject)
      const kind = components.get(subject)?.kind
      if (kind === 'production') {
        for (const contract of ancestry[subject] ?? []) {
          if (attached.has(contract)) continue
          attached.add(contract)
          attach(contract, (members ??= reachable(component.id, false)))
        }
      } else if (kind === 'test')
        queue.push(...(outgoing.get(subject) ?? []).map((edge) => edge.to))
    }
  }
  return {
    schema: 'bonsai-snapshot-v1',
    fingerprint,
    contracts,
    source,
    ancestry,
    unrooted: source.components.filter((c) => !ancestry[c.id]?.length).map((c) => c.id),
    ...(source.jigRoutes && {
      jigRouteRequirements: runtimeJigRoutes(contracts, source),
    }),
  }
}

export function explain(snapshot: Snapshot, query: string, intent?: IntentConfig) {
  const matches = snapshot.source.components.filter((c) => c.id === query || c.file === query)
  const components = new Map(
    snapshot.source.components.map((component) => [component.id, component]),
  )
  const outgoing = new Map<string, Source['relationships']>()
  for (const edge of snapshot.source.relationships) {
    const targets = outgoing.get(edge.from) ?? []
    targets.push(edge)
    outgoing.set(edge.from, targets)
  }
  // Explanation routes preserve runtime and production eligibility, like ancestry.
  type Route = { id: string; runtime: boolean; production: boolean; previous?: Route }
  const routes = (start: string, descend: (id: string) => boolean, productionGraph = false) => {
    const paths = new Map<string, Route>()
    const visited = new Set<string>()
    const queue: Route[] = [
      { id: start, runtime: true, production: start !== snapshot.source.registry },
    ]
    for (let index = 0; index < queue.length; index++) {
      const current = queue[index]!
      if (
        productionGraph &&
        !current.production &&
        components.get(current.id)?.kind === 'production'
      )
        continue
      const key = current.id + '\0' + current.runtime + '\0' + current.production
      if (visited.has(key)) continue
      visited.add(key)
      if (!paths.has(current.id)) paths.set(current.id, current)
      if (!descend(current.id)) continue
      for (const edge of outgoing.get(current.id) ?? []) {
        if (!components.has(edge.to)) continue
        const initialization = edge.kind === 'module-initialization'
        if ((initialization || edge.kind === 'entry-point') && !current.runtime) continue
        if (current.id === snapshot.source.registry && !initialization) continue
        queue.push({
          id: edge.to,
          runtime: current.runtime && edge.runtime !== false,
          production:
            components.get(edge.to)?.kind !== 'test' &&
            (current.production || (current.id === snapshot.source.registry && initialization)),
          previous: current,
        })
      }
    }
    return paths
  }
  const path = (paths: Map<string, Route>, target: string) => {
    let route = paths.get(target)
    if (!route) return undefined
    const result: string[] = []
    while (route) {
      result.push(route.id)
      route = route.previous
    }
    return result.reverse()
  }
  const handlerRoutes = new Map<string, Map<string, Route>>()
  let registryRoutes: Map<string, Route> | undefined
  const productionPath = (action: string, target: string) => {
    const handler = snapshot.source.actions[action]
    if (!handler) return undefined
    let parents = handlerRoutes.get(handler)
    if (!parents) handlerRoutes.set(handler, (parents = routes(handler, () => true, true)))
    const direct = path(parents, target)
    if (direct || !snapshot.source.registry || target === snapshot.source.registry) return direct
    registryRoutes ??= routes(snapshot.source.registry, () => true, true)
    return path(registryRoutes, target)
  }
  const testRoutes = new Map<
    string,
    {
      support: Map<string, Route>
      subjects: Map<string, Route>
    }
  >()
  return matches.map((component) => {
    const contracts = snapshot.ancestry[component.id] ?? []
    const checks = snapshot.contracts.checks.filter((check) => contracts.includes(check.id))
    const verificationSubjects: {
      subject: string
      test: string
      references: string[]
      support: string[]
    }[] = []
    if (
      component.kind !== 'production' &&
      checks.length &&
      component.id !== snapshot.source.registry &&
      component.id !== snapshot.source.stepRegistry
    ) {
      for (const test of snapshot.source.components.filter(
        (candidate) => candidate.kind === 'test',
      )) {
        let routesForTest = testRoutes.get(test.id)
        if (!routesForTest) {
          routesForTest = {
            support: routes(test.id, (id) => components.get(id)?.kind !== 'production'),
            subjects: routes(test.id, (id) => components.get(id)?.kind === 'test'),
          }
          testRoutes.set(test.id, routesForTest)
        }
        const support = path(routesForTest.support, component.id)
        if (!support) continue
        const subjectRoutes = routesForTest.subjects
        for (const subject of subjectRoutes.keys()) {
          if (
            components.get(subject)?.kind !== 'production' ||
            !checks.some((check) => (snapshot.ancestry[subject] ?? []).includes(check.id))
          )
            continue
          verificationSubjects.push({
            subject,
            test: test.id,
            references: path(subjectRoutes, subject)!,
            support,
          })
        }
      }
    }
    const contractPaths: {
      check: string
      components: string[]
      subject?: string
      registry?: true
    }[] = []
    for (const check of checks) {
      const direct = productionPath(check.action, component.id)
      if (direct) contractPaths.push({ check: check.id, components: direct })
      else if (
        component.id === snapshot.source.registry ||
        component.id === snapshot.source.stepRegistry
      )
        contractPaths.push({ check: check.id, components: [component.id], registry: true })
      else {
        const subjects = new Set(verificationSubjects.map((entry) => entry.subject))
        for (const subject of subjects) {
          if (!(snapshot.ancestry[subject] ?? []).includes(check.id)) continue
          const components = productionPath(check.action, subject)
          if (components) contractPaths.push({ check: check.id, components, subject })
        }
      }
    }
    return {
      ...component,
      contracts,
      relationships: snapshot.source.relationships.filter(
        (edge) => edge.from === component.id || edge.to === component.id,
      ),
      checks,
      contractPaths,
      verificationSubjects,
      ...(intent && {
        intent: traceIntent(intent, snapshot.contracts, contracts, snapshot.intent),
      }),
    }
  })
}
