import ts from 'typescript'
import { controlDepthSupported, measureControlDepth } from './control-depth.ts'
import { readFileSync } from 'node:fs'
import { resolve, relative, sep } from 'node:path'
import type { Source, Component } from './model.ts'
import { createSubprocessAdapter, executesAtEntry } from './subprocess.ts'
import { moduleInitialization, runtimeReference } from './module-initialization.ts'
import { createResourceAdapter } from './resources.ts'
import { runtimeCoverageScope } from './runtime-scope.ts'
import { collectDomainSteps } from './domain-steps.ts'
import { createJigRouteAdapter } from './jig-routes.ts'
import type { JigRouteFact } from './jig-evidence.ts'
import { plainTokens } from './source-cost.ts'
import { checkHttpRoutes, type HttpRoutes } from './http-routes.ts'
import { packageDigest } from './file-package-proof.ts'
import { isTsxFile, isTypeScriptDeclaration, isTypeScriptFile } from './typescript-files.ts'
import {
  bindingIdentifiers,
  functionOverloads,
  importBindingNames,
  isStringNamedModule,
} from './typescript-syntax.ts'

export { inventory, fingerprint } from './inventory.ts'

/** Lexical tokens, with literal payload charged in four-byte blocks. Comments are charged too. */
export function countTokens(text: string, typescript = false): number {
  if (!typescript) return plainTokens(text)
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text)
  let count = 0
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token === ts.SyntaxKind.WhitespaceTrivia || token === ts.SyntaxKind.NewLineTrivia) continue
    const value = scanner.getTokenText()
    if (
      token === ts.SyntaxKind.SingleLineCommentTrivia ||
      token === ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      count += countTokens(value)
    } else if (
      token === ts.SyntaxKind.StringLiteral ||
      token === ts.SyntaxKind.RegularExpressionLiteral ||
      token === ts.SyntaxKind.NoSubstitutionTemplateLiteral ||
      token === ts.SyntaxKind.TemplateHead ||
      token === ts.SyntaxKind.TemplateMiddle ||
      token === ts.SyntaxKind.TemplateTail
    ) {
      count += Math.max(1, Math.ceil(Buffer.byteLength(value) / 4))
    } else count++
  }
  return count
}

/** Whole-inventory cost is independent of the selected semantic checker. */
export function measureSource(root: string, files: string[], configured = false): Source {
  const source: Source = {
    files: [],
    components: [],
    relationships: [],
    actions: Object.create(null),
    problems: [],
  }
  for (const file of files) {
    source.files.push({
      file,
      tokens: countTokens(readFileSync(resolve(root, file), 'utf8'), /\.[cm]?ts$/.test(file)),
    })
    if (
      (/\.[cm]?[jt]sx?$/.test(file) &&
        !/\.[cm]?ts$/.test(file) &&
        !(configured && isTsxFile(file))) ||
      file.endsWith('.rs') ||
      file.endsWith('.py')
    )
      source.problems.push(`Unsupported source language: ${file}`)
  }
  return source
}

function fileKind(file: string, bindings: string): Component['kind'] {
  return file === bindings
    ? 'binding'
    : /(?:^|\/)(?:test|tests)\/|\.(?:test|spec)\./.test(file)
      ? 'test'
      : 'production'
}

/** Shared Bonsai rules consume resolved semantic facts. */
export function collectSourceGraph(
  root: string,
  files: string[],
  bindings: string,
  source: Source,
  program: ts.Program,
  httpRoutes?: HttpRoutes,
  configured = false,
  declarationInputs?: ReadonlySet<string>,
): Source {
  const scriptFiles = files.filter(
    configured ? isTypeScriptFile : (file) => /\.[cm]?ts$/.test(file),
  )
  source.controlDepth = { metric: 'control-depth-v1', complete: false, regions: [] }
  const checker = program.getTypeChecker()
  const runtimeBearing = runtimeCoverageScope(root, files)
  const nodes = new Map<ts.Node, Component>()
  const symbols = new Map<ts.Symbol, Component>()
  const ambientModules = new Map<ts.Node, Component>()
  const unalias = (symbol: ts.Symbol | undefined) =>
    symbol && (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol)
  const reference = (node: ts.Node) => ({
    file: relative(root, node.getSourceFile().fileName).split(sep).join('/'),
    line: node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1,
  })
  for (const file of scriptFiles) {
    const ast = program.getSourceFile(resolve(root, file))!
    if (!isTsxFile(file)) source.controlDepth.regions.push(...measureControlDepth(ts, ast, file))
    const measured = source.files.find((entry) => entry.file === file)!
    measured.kind = fileKind(file, bindings)
    const executable = runtimeBearing(ast)
    if (executable === undefined) delete measured.executable
    else measured.executable = executable
    const overloads = functionOverloads(ast, checker)
    for (const statement of ast.statements) {
      if (
        ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement) ||
        overloads.grouped.has(statement)
      )
        continue
      const declarations = ts.isVariableStatement(statement)
        ? [...statement.declarationList.declarations]
        : [statement]
      for (const node of declarations) {
        const named = node as ts.NamedDeclaration
        const pattern =
          ts.isVariableDeclaration(node) && !ts.isIdentifier(node.name)
            ? bindingIdentifiers(node.name)
            : undefined
        const name = pattern
          ? `<binding:${pattern.map((binding) => binding.text).join(',') || node.getStart()}>`
          : (named.name?.getText() ?? `<top-level:${node.getStart()}>`)
        const signatures = node === statement ? overloads.signatures.get(statement) : undefined
        const component: Component = {
          ...reference(node),
          id: `${file}#${name}`,
          name,
          kind: fileKind(file, bindings),
          tokens:
            countTokens(node.getText(), true) +
            (signatures?.reduce(
              (total, signature) => total + countTokens(signature.getText(), true),
              0,
            ) ?? 0),
        }
        const ambient = isStringNamedModule(node)
        if (named.name && !ts.isIdentifier(named.name) && !pattern && !ambient)
          source.problems.push(`Unsupported declaration: ${component.id}`)
        if (source.components.some((existing) => existing.id === component.id))
          source.problems.push(
            `Duplicate or overloaded component requires an adapter: ${component.id}`,
          )
        nodes.set(node, component)
        if (signatures) for (const signature of signatures) nodes.set(signature, component)
        source.components.push(component)
        if (ambient) ambientModules.set(node, component)
        const names = pattern ?? (named.name && !ambient ? [named.name] : [])
        const resolved = names.map((binding) => unalias(checker.getSymbolAtLocation(binding)))
        if (pattern && resolved.some((symbol) => !symbol))
          source.problems.push(`Unsupported declaration: ${component.id}`)
        for (const symbol of resolved) if (symbol) symbols.set(symbol, component)
        if (file === bindings && ts.isVariableDeclaration(node) && name === 'actions') {
          source.registry = component.id
          if (
            !node.initializer ||
            !ts.isObjectLiteralExpression(node.initializer) ||
            !ts.isVariableStatement(statement) ||
            !statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
          ) {
            source.problems.push('Bindings must export const actions = { "action": namedHandler }')
            continue
          }
        }
      }
    }
  }
  const ambientBindings = new Map<ts.Symbol, Component[]>()
  if (ambientModules.size)
    for (const file of scriptFiles) {
      const ast = program.getSourceFile(resolve(root, file))!
      for (const statement of ast.statements) {
        if (!ts.isImportDeclaration(statement) || !statement.importClause) continue
        const declarations = checker.getSymbolAtLocation(statement.moduleSpecifier)?.declarations
        const targets = declarations
          ?.map((node) => ambientModules.get(node))
          .filter((target): target is Component => target !== undefined)
        if (!targets?.length) continue
        for (const name of importBindingNames(statement.importClause)) {
          const symbol = checker.getSymbolAtLocation(name)
          if (symbol) ambientBindings.set(symbol, targets)
        }
      }
    }
  const bindingSource = program.getSourceFile(resolve(root, bindings))
  if (bindingSource) {
    const domain = collectDomainSteps(ts, bindingSource, bindings)
    source.problems.push(...domain.problems)
    if (domain.definitions.length) {
      source.stepRegistry = `${bindings}#steps`
      source.stepDefinitions = domain.definitions
    }
  }
  const seen = new Map<string, Source['relationships'][number]>()
  const connect = (
    owner: Component,
    target: Component | undefined,
    node: ts.Node,
    kind: 'reference' | 'entry-point' | 'module-initialization' = 'reference',
    runtime = true,
  ) => {
    if (!target || target.id === owner.id) return
    const key = `${owner.id}\0${target.id}\0${kind}`
    const existing = seen.get(key)
    if (existing) {
      if (runtime && existing.runtime === false) {
        delete existing.runtime
        existing.sourceRef = reference(node)
      }
      return
    }
    const edge: Source['relationships'][number] = {
      from: owner.id,
      to: target.id,
      kind,
      origin: 'static',
      sourceRef: reference(node),
      ...(runtime ? {} : { runtime: false as const }),
    }
    seen.set(key, edge)
    source.relationships.push(edge)
  }
  const subprocess = createSubprocessAdapter(root, files, program)
  const jigRoute = createJigRouteAdapter(root, files, program)
  const resource = createResourceAdapter(root, files, program)
  const resources = new Map<string, Component>()
  const entries = new Map<string, Component[]>()
  for (const [node, component] of nodes)
    if (!node.getSourceFile().isDeclarationFile && executesAtEntry(node))
      entries.set(component.file, [...(entries.get(component.file) ?? []), component])
  // This adapter belongs to the checker, not to arbitrary application imports.
  // The target primitive validates the selected project's inventory and identity.
  // A fixture project is a separate execution boundary, never ancestry for every
  // export of this project's registry. Evidence must contain its loading receipt.
  // Compare implementation contents as well as symbols: archives and separate
  // checkouts have different absolute paths, while lookalikes are not adapters.
  const bindingAdapters = new Map([
    [
      packageDigest(readFileSync(new URL('./worker.ts', import.meta.url), 'utf8')),
      {
        target: packageDigest(
          readFileSync(new URL('./binding-target.ts', import.meta.url), 'utf8'),
        ),
        parameters: [0, 1, 2, 6],
      },
    ],
    // Keep exact released alpha.4 bases reviewable with the current checker.
    [
      '5b051ab5a952e2ae082513ed0e72813ff4b723eceb6ccafa6d21190412be128a',
      {
        target: '4496bdb4319efd69712c4f101aef2100e5dfbeb51be2c531f8a88426008eb3f5',
        parameters: [0, 1, 2],
      },
    ],
  ])
  const bindingImport = (call: ts.CallExpression, owner: ts.Node): boolean => {
    if (
      !ts.isFunctionDeclaration(owner) ||
      owner.name?.text !== 'loadActions' ||
      call.arguments.length !== 1
    )
      return false
    const adapter = bindingAdapters.get(packageDigest(owner.getSourceFile().text))
    if (!adapter) return false
    const argument = call.arguments[0]!
    if (!ts.isPropertyAccessExpression(argument) || argument.name.text !== 'url') return false
    const handle = checker.getSymbolAtLocation(argument.expression)?.valueDeclaration
    if (
      !handle ||
      !ts.isVariableDeclaration(handle) ||
      !ts.isIdentifier(handle.name) ||
      !ts.isVariableDeclarationList(handle.parent) ||
      !(handle.parent.flags & ts.NodeFlags.Const) ||
      !handle.initializer ||
      !ts.isCallExpression(handle.initializer)
    )
      return false
    const initializer = handle.initializer
    const primitive = unalias(checker.getSymbolAtLocation(initializer.expression))?.valueDeclaration
    if (
      !primitive ||
      !ts.isFunctionDeclaration(primitive) ||
      primitive.name?.text !== 'projectBindingTarget' ||
      packageDigest(primitive.getSourceFile().text) !== adapter.target ||
      initializer.arguments.length !== adapter.parameters.length
    )
      return false
    return adapter.parameters.every((parameter, index) => {
      const name = owner.parameters[parameter]?.name
      const value = initializer.arguments[index]!
      return (
        name &&
        ts.isIdentifier(name) &&
        ts.isIdentifier(value) &&
        checker.getSymbolAtLocation(name) === checker.getSymbolAtLocation(value)
      )
    })
  }
  const runtimeUses = new Set<ts.Symbol>()
  const launches: { owner: Component; node: ts.Node; file: string }[] = []
  for (const [node, owner] of nodes) {
    const declaration = node.getSourceFile().isDeclarationFile || ambientModules.has(node)
    const visit = (child: ts.Node): void => {
      if (configured && isTsxFile(owner.file)) {
        if (
          ts.isJsxOpeningLikeElement(child) &&
          !ts.isIdentifier(child.tagName) &&
          !ts.isPropertyAccessExpression(child.tagName)
        )
          source.problems.push(`Unsupported JSX tag: ${owner.file}:${reference(child).line}`)
        if (ts.isIdentifier(child)) {
          const parent = child.parent
          if (
            ts.isJsxClosingElement(parent) ||
            (ts.isJsxAttribute(parent) && parent.name === child)
          )
            return
          if (
            ts.isJsxOpeningLikeElement(parent) &&
            parent.tagName === child &&
            /^[a-z]|-/.test(child.text)
          )
            return
        }
      }
      if (!declaration && ts.isCallExpression(child) && owner.kind !== 'test') {
        const selected = resource(child)
        if (selected && 'problem' in selected)
          source.problems.push(`${selected.problem} at ${owner.file}:${reference(child).line}`)
        else if (selected) {
          let target = resources.get(selected.file)
          if (!target) {
            const measured = source.files.find((entry) => entry.file === selected.file)!
            target = {
              file: selected.file,
              line: 1,
              id: selected.file + '#<resource>',
              name: '<resource>',
              kind:
                selected.file === bindings
                  ? 'binding'
                  : /(?:^|\/)(?:test|tests)\/|\.(?:test|spec)\./.test(selected.file)
                    ? 'test'
                    : 'production',
              tokens: measured.tokens,
            }
            resources.set(selected.file, target)
            source.components.push(target)
          }
          connect(owner, target, child)
        }
      }
      if (!declaration && ts.isCallExpression(child)) {
        const launch:
          | {
              file: string
              declarations?: ts.ExportAssignment[]
              selection?: Omit<JigRouteFact, 'adapter' | 'from' | 'file' | 'line'>
            }
          | { problem: string }
          | undefined = subprocess(child) ?? (owner.kind !== 'test' ? jigRoute(child) : undefined)
        if (launch && 'problem' in launch)
          source.problems.push(`${launch.problem} at ${owner.file}:${reference(child).line}`)
        else if (launch) {
          if (launch.selection)
            (source.jigRoutes ??= []).push({
              adapter: 'jig-binding-v1',
              from: owner.id,
              ...reference(child),
              ...launch.selection,
            })
          launches.push({ owner, node: child, file: launch.file })
          for (const entry of entries.get(launch.file) ?? [])
            connect(owner, entry, child, 'entry-point')
          if (launch.declarations)
            for (const declaration of launch.declarations)
              connect(owner, nodes.get(declaration), child)
        }
      }
      if (
        !declaration &&
        ts.isCallExpression(child) &&
        child.expression.kind === ts.SyntaxKind.ImportKeyword
      ) {
        const specifier = child.arguments[0]
        if (!specifier || !ts.isStringLiteralLike(specifier)) {
          if (bindingImport(child, node)) {
            const boundaries = (source.bindingImports ??= [])
            boundaries.push({
              ...reference(child),
              from: owner.id,
              adapter: 'project-bindings-v1',
              bindings,
            })
          } else {
            const location = child.getSourceFile().getLineAndCharacterOfPosition(child.getStart())
            source.problems.push(
              `Dynamic import requires an adapter: ${owner.id} at ${owner.file}:${location.line + 1}:${location.character + 1} — ${child.getText().replace(/\s+/g, ' ')}`,
            )
          }
        } else {
          // A named destructuring import has local symbols, not import aliases.
          // Resolve only its selected exports so unused siblings remain unrooted.
          let expression: ts.Node = child
          while (
            ts.isAwaitExpression(expression.parent) ||
            ts.isParenthesizedExpression(expression.parent) ||
            ts.isAsExpression(expression.parent)
          )
            expression = expression.parent
          if (
            ts.isVariableDeclaration(expression.parent) &&
            ts.isObjectBindingPattern(expression.parent.name)
          ) {
            const module = checker.getSymbolAtLocation(specifier)
            const exports = module ? checker.getExportsOfModule(module) : []
            for (const binding of expression.parent.name.elements) {
              const name = binding.propertyName ?? binding.name
              if (
                binding.dotDotDotToken ||
                !ts.isIdentifier(binding.name) ||
                (!ts.isIdentifier(name) && !ts.isStringLiteral(name))
              ) {
                source.problems.push(
                  `Unsupported dynamic import selection: ${owner.id} at ${owner.file}:${reference(child).line}`,
                )
                continue
              }
              const selected = exports.find((entry) => entry.getName() === name.text)
              const symbol = unalias(selected)
              const target = symbol && symbols.get(symbol)
              const local = checker.getSymbolAtLocation(binding.name)
              if (local && target && !symbols.has(local)) symbols.set(local, target)
              connect(owner, target, child)
            }
          }
        }
      }
      if (ts.isElementAccessExpression(child)) {
        const namespace = checker.getTypeAtLocation(child.expression)
        const localModule = namespace
          .getSymbol()
          ?.declarations?.some(
            (declaration) =>
              ts.isSourceFile(declaration) && !program.isSourceFileFromExternalLibrary(declaration),
          )
        if (localModule) {
          if (ts.isStringLiteralLike(child.argumentExpression)) {
            const selected = unalias(
              checker.getPropertyOfType(namespace, child.argumentExpression.text),
            )
            connect(
              owner,
              selected && symbols.get(selected),
              child,
              'reference',
              runtimeReference(child),
            )
          } else {
            source.problems.push(
              `Unsupported dynamic import selection: ${owner.id} at ${owner.file}:${reference(child).line} — ${child.getText()}`,
            )
          }
        }
      }
      if (ts.isIdentifier(child)) {
        const original = checker.getSymbolAtLocation(child)
        if (original) {
          const runtime = !declaration && runtimeReference(child)
          if (runtime) runtimeUses.add(original)
          for (const target of ambientBindings.get(original) ?? [])
            connect(owner, target, child, 'reference', false)
          const symbol = unalias(original)
          const target = symbol && symbols.get(symbol)
          connect(
            owner,
            target,
            child,
            'reference',
            runtime && target !== undefined && !isTypeScriptDeclaration(target.file),
          )
        }
      }
      ts.forEachChild(child, visit)
    }
    visit(node)
    if (
      owner.id === source.registry &&
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      for (const property of node.initializer.properties) {
        if (
          !ts.isPropertyAssignment(property) ||
          (!ts.isStringLiteral(property.name) && !ts.isIdentifier(property.name)) ||
          !ts.isIdentifier(property.initializer)
        ) {
          source.problems.push('Each action binding must be a literal key and named handler')
          continue
        }
        const symbol = unalias(checker.getSymbolAtLocation(property.initializer))
        const target = symbol && symbols.get(symbol)
        if (!target || target.kind !== 'production')
          source.problems.push(`Cannot resolve action handler: ${property.name.text}`)
        else if (Object.hasOwn(source.actions, property.name.text))
          source.problems.push(`Duplicate action: ${property.name.text}`)
        else source.actions[property.name.text] = target.id
      }
    }
  }
  if (httpRoutes) checkHttpRoutes(ts, root, httpRoutes, source, program, nodes, symbols)
  moduleInitialization(
    root,
    source,
    program,
    nodes,
    entries,
    runtimeUses,
    launches,
    connect,
    configured,
  )
  // Only declared compiler inputs may supplement the measured local source.
  const included = new Set(files.map((file) => resolve(root, file)))
  for (const ast of program.getSourceFiles()) {
    if (
      !program.isSourceFileFromExternalLibrary(ast) &&
      !program.isSourceFileDefaultLibrary(ast) &&
      !included.has(resolve(ast.fileName)) &&
      !declarationInputs?.has(resolve(ast.fileName))
    ) {
      source.problems.push(
        `Local dependency outside maintained inventory: ${relative(root, ast.fileName)}`,
      )
    }
  }
  if (!source.registry) source.problems.push('No exported actions registry found')
  source.controlDepth.regions.sort(
    (left, right) =>
      (left.file < right.file ? -1 : left.file > right.file ? 1 : 0) ||
      left.line - right.line ||
      left.column - right.column ||
      (left.kind === right.kind ? 0 : left.kind === 'module' ? -1 : 1),
  )
  source.controlDepth.complete = controlDepthSupported(source.files)
  return source
}
