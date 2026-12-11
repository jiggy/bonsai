import { readFileSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import type TypeScript from 'typescript'
import type { Component, Source } from './model.ts'
import { sha256 } from './one-page-journey.ts'
import { hasAmbiguousJsonKeys } from './typescript-syntax.ts'

export type OnePageJourney = readonly [start: string, destination: string]
export type OnePages = { buildInfo: string; actions: Record<string, string | OnePageJourney> }
type PageEntry = {
  page: Component
  declaration: TypeScript.Node
  layouts: Component[]
  module: string
}

const directoryPattern = /^[A-Za-z0-9_][\w.-]*(?:\/[A-Za-z0-9_][\w.-]*)*$/
const urlPattern = /^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const literalUrl = (value: unknown): value is string =>
  typeof value === 'string' && urlPattern.test(value)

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
      ([action, route]) =>
        !action.trim() ||
        !(
          literalUrl(route) ||
          (Array.isArray(route) &&
            route.length === 2 &&
            (route[0] === '/' || literalUrl(route[0])) &&
            (route[1] === '/' || literalUrl(route[1])) &&
            route[0] !== route[1])
        ),
    )
  )
    throw new Error(
      'Set onePages.buildInfo to a project-relative dist/buildInfo.json and map each action to a literal SPA URL or [SSG start, SPA destination]',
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

/** Match reviewed actions to named exports through one literal route manifest. */
export function onePageEntries(
  ts: typeof TypeScript,
  root: string,
  config: OnePages,
  source: Source,
  program: TypeScript.Program,
  nodes: ReadonlyMap<TypeScript.Node, Component>,
): (PageEntry & { handler: Component })[] {
  const project = posix.dirname(posix.dirname(config.buildInfo))
  const maintained = new Set(source.files.map(({ file }) => file))
  const owners = new Map([...nodes.values()].map((component) => [component.id, component]))
  const matched: (PageEntry & { handler: Component })[] = []
  let routerRoot: string | undefined
  let pages: unknown[] | undefined
  let pathToRoute: Record<string, unknown> | undefined
  let routeBuild: Record<string, unknown> | undefined
  let manifestDigest: string | undefined
  if (maintained.has(config.buildInfo)) {
    try {
      const bytes = readFileSync(resolve(root, config.buildInfo))
      const text = bytes.toString('utf8')
      const build: unknown = JSON.parse(text)
      if (record(build)) {
        const router = record(build.oneOptions) ? build.oneOptions.router : undefined
        if (record(router) && typeof router.root === 'string' && directoryPattern.test(router.root))
          routerRoot = router.root
        if (record(build.manifest) && Array.isArray(build.manifest.pageRoutes))
          pages = build.manifest.pageRoutes
        if (record(build.pathToRoute)) pathToRoute = build.pathToRoute
        if (record(build.routeToBuildInfo)) routeBuild = build.routeToBuildInfo
        if (
          Object.values(config.actions).some((route) => typeof route !== 'string') &&
          !hasAmbiguousJsonKeys(ts, ts.parseJsonText(config.buildInfo, text))
        )
          manifestDigest = sha256(bytes)
      }
    } catch {
      // An unreadable or malformed build cannot supply page ancestry.
    }
  }
  for (const [action, selection] of Object.entries(config.actions)) {
    const journey = typeof selection !== 'string'
    const problem = (detail: string) => {
      delete source.actions[action]
      const route = journey ? selection.join(' to ') : selection
      source.problems.push(`Can't connect One page ${route} for action ${action}. ${detail}`)
    }
    if (!routerRoot || !pages || !pathToRoute) {
      problem(`Run the One build and include ${config.buildInfo} in maintained inventory`)
      continue
    }
    if (journey && !manifestDigest) {
      problem(`Rebuild ${config.buildInfo} with unique JSON keys`)
      continue
    }
    const handler = owners.get(source.actions[action])
    if (handler?.kind !== 'test') {
      problem('Register the browser action in a maintained test file')
      continue
    }
    const findPage = (url: string, mode: 'ssg' | 'spa'): PageEntry | undefined => {
      const candidates = pages.filter((route) => record(route) && route.urlPath === url)
      const route = candidates.length === 1 ? candidates[0] : undefined
      const stem = url === '/' ? './index' : `.${url}`
      const module = record(route) ? route.file : undefined
      if (
        !record(route) ||
        typeof module !== 'string' ||
        route.type !== mode ||
        (module !== `${stem}.tsx` && !(journey && module === `${stem}+${mode}.tsx`)) ||
        !Object.hasOwn(pathToRoute, url) ||
        pathToRoute[url] !== module
      ) {
        problem(
          `Build exactly one literal ${mode.toUpperCase()} route at ${url} and match its path table entry`,
        )
        return
      }
      const layouts = literalLayouts(route.layouts, url)
      if (!layouts) {
        problem(`Build only literal ancestor layout entries for ${url}`)
        return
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
          return
        }
        entries.push({ component: target, declaration })
      }
      const { component: page, declaration } = entries.pop()!
      return { page, declaration, layouts: entries.map(({ component }) => component), module }
    }
    if (journey) {
      const start = findPage(selection[0], 'ssg')
      if (!start) continue
      const destination = findPage(selection[1], 'spa')
      if (!destination) continue
      const startBuild = routeBuild?.[start.module]
      const destinationBuild = routeBuild?.[destination.module]
      const html = record(startBuild) ? startBuild.htmlPath : undefined
      const js = record(destinationBuild) ? destinationBuild.clientJsPath : undefined
      const chunk = typeof js === 'string' ? js.replace(/^\.\//, '') : ''
      if (
        typeof html !== 'string' ||
        !html.startsWith('/') ||
        !html.endsWith('.html') ||
        !directoryPattern.test(html.slice(1)) ||
        !/^dist\/client\/.+\.m?js$/.test(chunk) ||
        !directoryPattern.test(chunk)
      ) {
        problem('Build the SSG document and SPA client chunk under dist/client')
        continue
      }
      source.onePageJourneys ??= { manifestDigest: manifestDigest!, actions: Object.create(null) }
      source.onePageJourneys.actions[action] = {
        start: start.page.id,
        document: posix.join(project, 'dist/client', html.slice(1)),
        chunk: posix.join(project, chunk),
      }
      source.actions[action] = destination.page.id
      matched.push({ ...start, handler }, { ...destination, handler })
    } else {
      const page = findPage(selection, 'spa')
      if (!page) continue
      source.actions[action] = page.page.id
      matched.push({ ...page, handler })
    }
  }
  return matched
}
