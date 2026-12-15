import { dirname, relative, resolve, sep } from 'node:path'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import type { API, Program } from 'tsrs/unstable/async'
import { SyntaxKind, type SourceFile, type StringLiteral } from 'tsrs/unstable/ast'
import { projectCompilerInputs, type TypeScriptProjects } from './typescript-projects.ts'
import { isTypeScriptDeclaration } from './typescript-files.ts'
import { resolvedRuntimeImports } from './file-package-proof.ts'
import { proveFilePackages, type PackageEntry, type PackageModule } from './tsrs-file-packages.ts'

/** One native snapshot holds the project views used by one Bonsai inventory. */
export async function nativeProjects(
  api: API,
  root: string,
  config: TypeScriptProjects,
  names: string[],
  inventory: ReadonlySet<string>,
  binding: string,
  defaultRuntime: boolean,
) {
  const problems: string[] = []
  const unsupported = (message: string) => problems.push(`Rust checker unsupported: ${message}`)
  if (!defaultRuntime) unsupported('Use default Bun options with configured TypeScript projects')
  projectCompilerInputs(root, config)
  const configs = await Promise.all(
    config.projects.map((file) => api.parseConfigFile(resolve(root, file))),
  )
  const owner = new Map<string, number>()
  const primary = config.projects.indexOf(config.runtime)
  const measured = new Set(names)
  const roots = configs.map((parsed, index) => {
    const file = config.projects[index]!
    for (const diagnostic of parsed.errors) unsupported(`${file}: ${diagnostic.text}`)
    const options = parsed.options
    if (
      options.allowJs ||
      options.experimentalDecorators ||
      options.emitDecoratorMetadata ||
      options.verbatimModuleSyntax ||
      options.noResolve ||
      options.noLib ||
      (options.customConditions && (options.customConditions as string[]).length)
    )
      unsupported(`Unsupported import or emit options in ${file}`)
    const selected = parsed.fileNames.filter((name) => measured.has(name))
    for (const name of selected) {
      if (owner.has(name))
        unsupported(`${relative(root, name)} has multiple TypeScript project owners`)
      else owner.set(name, index)
    }
    return [...parsed.fileNames]
  })
  const registry = resolve(root, binding)
  if (!owner.has(registry)) {
    owner.set(registry, primary)
    roots[primary]!.push(registry)
  }
  for (const name of names)
    if (!owner.has(name))
      unsupported(`${relative(root, name)} is outside the configured TypeScript projects`)
  if (problems.length) return { problems }

  const snapshot = await api.createSnapshot({
    createPrograms: configs.map(({ options }, index) => ({
      rootFiles: roots[index]!,
      compilerOptions: { ...options, noEmit: true },
    })),
  })
  const programs = snapshot.operation.createdPrograms
  if (programs.length !== configs.length) throw new Error('Missing native TypeScript project')
  const sources = await Promise.all(programs.map((program) => program.getSourceFileNames()))
  const views = names.map((name) => programs[owner.get(name)!]!)
  const owners = new Map(names.map((name, index) => [name, views[index]!]))
  const directory = dirname(resolve(root, config.runtime))
  const runtime = configs[primary]!.options
  const runtimeJSX = (options: (typeof configs)[number]['options']) =>
    JSON.stringify([options.jsx, options.jsxImportSource ?? 'react'])
  const resolutions = new Map<string, string>()
  const rootPrefix = root + sep
  const loads = new Map<string, { from: string; specifier: string; source?: string }>()
  const requireRuntimeTarget = (from: string, specifier: string, source?: string) =>
    loads.set(JSON.stringify([from, specifier, source]), { from, specifier, source })
  const packageCache = new Map<string, Map<string, string | null>>()
  const filePackages = (folder: string): Map<string, string | null> => {
    const cached = packageCache.get(folder)
    if (cached) return cached
    const parent =
      folder === root ? new Map<string, string | null>() : filePackages(dirname(folder))
    let packages = parent
    const file = resolve(folder, 'package.json')
    if (ts.sys.fileExists(file)) {
      const manifest = JSON.parse(readFileSync(file, 'utf8'))
      packages = new Map(parent)
      const local = new Map<string, string | undefined | null>()
      for (const scope of [
        'dependencies',
        'devDependencies',
        'optionalDependencies',
        'peerDependencies',
      ])
        for (const [name, version] of Object.entries(manifest[scope] ?? {})) {
          if (typeof version !== 'string') continue
          const value =
            version.startsWith('file:') && version.length > 5
              ? resolve(folder, version.slice(5))
              : /^(?:file|link|workspace|portal):/.test(version)
                ? null
                : undefined
          local.set(name, local.has(name) && local.get(name) !== value ? null : value)
        }
      for (const [name, value] of local)
        if (value === undefined) packages.delete(name)
        else packages.set(name, value)
    }
    packageCache.set(folder, packages)
    return packages
  }
  const dependency = (from: string, specifier: string) => {
    const name = specifier
      .split('/')
      .slice(0, specifier.startsWith('@') ? 2 : 1)
      .join('/')
    return filePackages(dirname(from)).get(name)
  }
  const entries: PackageEntry[] = []
  const modules = new Map<Program, Map<string, Promise<PackageModule>>>()
  const readModule = async (program: Program, source: SourceFile): Promise<PackageModule> => {
    const lexical = ts.createSourceFile(source.fileName, source.text, ts.ScriptTarget.Latest, true)
    const typeOnly = new Set<number>()
    const onlyTypeSpecifiers = (bindings: ts.NamedImports | ts.NamedExports) =>
      bindings.elements.length > 0 && bindings.elements.every((binding) => binding.isTypeOnly)
    const markTypeImports = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node)) {
        const clause = node.importClause
        const bindings = clause?.namedBindings
        if (
          clause?.isTypeOnly ||
          (!clause?.name && bindings && ts.isNamedImports(bindings) && onlyTypeSpecifiers(bindings))
        )
          typeOnly.add(node.moduleSpecifier.getStart(lexical))
      } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
        const bindings = node.exportClause
        if (
          node.isTypeOnly ||
          (bindings && ts.isNamedExports(bindings) && onlyTypeSpecifiers(bindings))
        )
          typeOnly.add(node.moduleSpecifier.getStart(lexical))
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
        typeOnly.add(node.argument.literal.getStart(lexical))
      }
      ts.forEachChild(node, markTypeImports)
    }
    if (!lexical.isDeclarationFile) markTypeImports(lexical)
    const literals = source.imports.filter(
      (entry): entry is StringLiteral => entry.kind === SyntaxKind.StringLiteral,
    )
    const resolutions = await Promise.all(
      literals.map((specifier) =>
        program.getResolvedModuleFromModuleSpecifier(specifier, source.fileName),
      ),
    )
    return {
      ast: lexical,
      imports: literals.map((specifier, index) => ({
        specifier: specifier.text,
        to: resolutions[index]?.resolvedFileName,
        runtime: !lexical.isDeclarationFile && !typeOnly.has(specifier.getStart(source)),
      })),
    }
  }
  const module = (program: Program, name: string) => {
    const cache = modules.get(program) ?? new Map<string, Promise<PackageModule>>()
    if (!modules.has(program)) modules.set(program, cache)
    const result =
      cache.get(name) ??
      (async () => {
        const source = await program.getSourceFile(name)
        if (!source) throw new Error(`Missing configured TypeScript source: ${name}`)
        return readModule(program, source)
      })()
    cache.set(name, result)
    return result
  }
  // An imported source may appear in several native views. Its ancestry can be shared only
  // if those views agree on its dependencies and on the runtime used for its JSX.
  for (const [index, program] of programs.entries()) {
    const namesInView = sources[index]!.filter((name) => measured.has(name))
    await Promise.all(
      namesInView.map(async (name) => {
        const { ast, imports } = await module(program, name)
        if (
          name.endsWith('.tsx') &&
          (runtime.jsx !== ts.JsxEmit.ReactJSX ||
            runtimeJSX(configs[index]!.options) !== runtimeJSX(runtime) ||
            /@jsx(?:Factory|Frag|ImportSource|Runtime)?\b/.test(ast.text))
        )
          unsupported(
            `JSX runtime disagrees with ${relative(root, directory)} in ${relative(root, name)}`,
          )
        if (name.endsWith('.tsx'))
          for (const suffix of ['jsx-runtime', 'jsx-dev-runtime'])
            requireRuntimeTarget(name, `${runtime.jsxImportSource ?? 'react'}/${suffix}`)
        for (const { specifier, to, runtime } of imports) {
          // Type-only declarations retain structural ancestry without loading a runtime module.
          if (!runtime) continue
          const local = dependency(name, specifier)
          const projectSource =
            to?.startsWith(rootPrefix) && !/(?:^|[/\\])node_modules[/\\]/.test(to)
          if (to && (local || projectSource) && isTypeScriptDeclaration(to))
            unsupported(
              `Runtime import ${specifier} resolves to a declaration in ${relative(root, name)}`,
            )
          else if (local) entries.push({ from: name, specifier, to, directory: local, program })
          else if (local === null)
            unsupported(
              `Local package ${specifier} needs source provenance in ${relative(root, name)}`,
            )
          else if (projectSource) requireRuntimeTarget(name, specifier, to)
        }
        const resolved = JSON.stringify(imports.map(({ to }) => to ?? ''))
        if (resolutions.has(name) && resolutions.get(name) !== resolved)
          unsupported(
            `TypeScript projects resolve different dependencies in ${relative(root, name)}`,
          )
        resolutions.set(name, resolved)
      }),
    )
  }
  let filePackagesResult: Awaited<ReturnType<typeof proveFilePackages>> | undefined
  if (!problems.length && entries.length) {
    try {
      filePackagesResult = await proveFilePackages(
        root,
        directory,
        inventory,
        owners,
        entries,
        module,
        runtime.jsxImportSource ?? 'react',
        dependency,
      )
    } catch (error) {
      problems.push(
        `Local package provenance: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
  if (!problems.length && loads.size) {
    const requests = [...loads.values()]
    try {
      const targets = resolvedRuntimeImports(directory, requests)
      requests.forEach(({ from, specifier, source }, index) => {
        const actual = targets[index]
        if (source !== undefined) {
          if (actual !== source)
            unsupported(
              `Bun and TypeScript resolve ${specifier} differently in ${relative(root, from)}`,
            )
        } else if (
          typeof actual !== 'string' ||
          (actual.startsWith(rootPrefix) && !actual.includes(sep + 'node_modules' + sep))
        ) {
          unsupported(
            `JSX runtime ${specifier} must resolve to an installed package in ${relative(root, from)}`,
          )
        }
      })
    } catch (error) {
      unsupported(String(error))
    }
  }
  return {
    programs,
    sources,
    views,
    filePackages: filePackagesResult,
    problems: [...new Set(problems)],
  }
}
