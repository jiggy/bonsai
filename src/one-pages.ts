import { readFileSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import type TypeScript from 'typescript'
import type { Component, Source } from './model.ts'

export type OnePages = { buildInfo: string; actions: Record<string, string> }
type PageEntry = {
  page: Component
  declaration: TypeScript.Node
  handler: Component
  layouts: Component[]
}

const directoryPattern = /^[A-Za-z0-9_][\w.-]*(?:\/[A-Za-z0-9_][\w.-]*)*$/
const urlPattern = /^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export function validateOnePages(value: unknown, bindings: string): void {
  if (value === undefined) return
  if (!/\.[cm]?ts$/.test(bindings)) throw new Error('onePages requires TypeScript bindings')
  if (
    !record(value) ||
    Object.keys(value).some((key) => key !== 'buildInfo' && key !== 'actions') ||
    typeof value.buildInfo !== 'string' ||
    !/(?:^|\/)dist\/buildInfo\.json$/.test(value.buildInfo) ||
    !directoryPattern.test(value.buildInfo) ||
    !record(value.actions) ||
    !Object.keys(value.actions).length ||
    Object.entries(value.actions).some(
      ([action, url]) => !action.trim() || typeof url !== 'string' || !urlPattern.test(url),
    )
  )
    throw new Error(
      'Set onePages.buildInfo to a project-relative dist/buildInfo.json and map action names to literal page URLs in onePages.actions',
    )
}

function literalLayouts(value: unknown, url: string): string[] | undefined {
  if (value === undefined) return []
  if (!Array.isArray(value)) return undefined
  const ancestors = new Set(['./_layout.tsx'])
  let directory = '.'
  for (const segment of url.slice(1).split('/').slice(0, -1)) {
    directory += '/' + segment
    ancestors.add(directory + '/_layout.tsx')
  }
  const layouts: string[] = []
  for (const layout of value) {
    const key = record(layout) ? layout.contextKey : undefined
    if (typeof key !== 'string' || !ancestors.delete(key)) return undefined
    layouts.push(key)
  }
  return layouts
}

/** Match reviewed actions to named exports through the selected build's literal SPA routes. */
export function onePageEntries(
  ts: typeof TypeScript,
  root: string,
  config: OnePages,
  source: Source,
  program: TypeScript.Program,
  nodes: ReadonlyMap<TypeScript.Node, Component>,
): PageEntry[] {
  const project = posix.dirname(posix.dirname(config.buildInfo))
  const maintained = new Set(source.files.map(({ file }) => file))
  const owners = new Map([...nodes.values()].map((component) => [component.id, component]))
  const matched: PageEntry[] = []
  let routerRoot: string | undefined
  let pages: unknown[] | undefined
  let pathToRoute: Record<string, unknown> | undefined
  if (maintained.has(config.buildInfo)) {
    try {
      const build: unknown = JSON.parse(readFileSync(resolve(root, config.buildInfo), 'utf8'))
      if (record(build)) {
        const router = record(build.oneOptions) ? build.oneOptions.router : undefined
        if (record(router) && typeof router.root === 'string' && directoryPattern.test(router.root))
          routerRoot = router.root
        if (record(build.manifest) && Array.isArray(build.manifest.pageRoutes))
          pages = build.manifest.pageRoutes
        if (record(build.pathToRoute)) pathToRoute = build.pathToRoute
      }
    } catch {
      // An unreadable or malformed build cannot supply page ancestry.
    }
  }
  for (const [action, url] of Object.entries(config.actions)) {
    const problem = (detail: string) => {
      delete source.actions[action]
      source.problems.push(`Can't connect One page ${url} for action ${action}. ${detail}`)
    }
    if (!routerRoot || !pages || !pathToRoute) {
      problem(`Run the One build and include ${config.buildInfo} in maintained inventory`)
      continue
    }
    const candidates = pages.filter((route) => record(route) && route.urlPath === url)
    const route = candidates.length === 1 ? candidates[0] : undefined
    const module = `.${url}.tsx`
    if (
      !record(route) ||
      route.type !== 'spa' ||
      route.file !== module ||
      pathToRoute[url] !== module
    ) {
      problem(`Build exactly one literal SPA route ${module} for this URL`)
      continue
    }
    const handler = owners.get(source.actions[action])
    if (handler?.kind !== 'test') {
      problem('Register the browser action in a maintained test file')
      continue
    }
    const layouts = literalLayouts(route.layouts, url)
    if (!layouts) {
      problem('Build only literal ancestor layout entries for this page')
      continue
    }
    const entries: { component: Component; declaration: TypeScript.Node }[] = []
    for (const entry of [...layouts, module]) {
      const file = posix.join(project, routerRoot, entry)
      const ast = maintained.has(file) ? program.getSourceFile(resolve(root, file)) : undefined
      const exports = ast?.statements.filter(
        (statement) =>
          ts.isFunctionDeclaration(statement) &&
          statement.name &&
          statement.body &&
          statement.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.DefaultKeyword) &&
          statement.modifiers.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword),
      )
      const declaration = exports?.length === 1 ? exports[0] : undefined
      const target = declaration ? nodes.get(declaration) : undefined
      if (!declaration || target?.kind !== 'production') {
        problem(`Keep one named default function export in maintained production file ${file}`)
        break
      }
      entries.push({ component: target, declaration })
    }
    if (entries.length !== layouts.length + 1) continue
    const entry = entries.pop()!
    source.actions[action] = entry.component.id
    matched.push({
      page: entry.component,
      declaration: entry.declaration,
      handler,
      layouts: entries.map(({ component }) => component),
    })
  }
  return matched
}
