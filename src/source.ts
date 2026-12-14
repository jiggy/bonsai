import ts from 'typescript'
import { controlDepthSupported, measureControlDepth } from './control-depth.ts'
import { createHash } from 'node:crypto'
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
import { isTsxFile, isTypeScriptFile } from './typescript-files.ts'
import { bindingIdentifiers, jsxTagReference } from './typescript-syntax.ts'
import type { TypeModuleUses } from './jsx-augmentation.ts'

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
export function measureSource(root: string, files: string[]): Source {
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
      (/\.[cm]?[jt]sx?$/.test(file) && !isTypeScriptFile(file)) ||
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

function overloadSignatures(ast: ts.SourceFile, checker: ts.TypeChecker) {
  const signatures = new Map<ts.Node, ts.FunctionDeclaration[]>()
  const merged = new Set<ts.Node>()
  for (const [index, statement] of ast.statements.entries()) {
    if (!ts.isFunctionDeclaration(statement) || !statement.name || !statement.body) continue
    const symbol = checker.getSymbolAtLocation(statement.name)
    if (!symbol) continue
    const group: ts.FunctionDeclaration[] = []
    for (let before = index - 1; before >= 0; before--) {
      const signature = ast.statements[before]!
      if (
        !ts.isFunctionDeclaration(signature) ||
        signature.name?.text !== statement.name.text ||
        signature.body ||
        checker.getSymbolAtLocation(signature.name) !== symbol
      )
        break
      group.push(signature)
      merged.add(signature)
    }
    if (group.length) signatures.set(statement, group.reverse())
  }
  return { signatures, merged }
}

/** Shared Bonsai rules consume resolved semantic facts. */
export function collectSourceGraph(
  root: string,
  files: string[],
  bindings: string,
  source: Source,
  program: ts.Program,
  httpRoutes?: HttpRoutes,
  typeModules?: TypeModuleUses,
): Source {
  const scriptFiles = files.filter(isTypeScriptFile)
  const hasTsx = scriptFiles.some(isTsxFile)
  source.controlDepth = { metric: 'control-depth-v1', complete: false, regions: [] }
  const checker = program.getTypeChecker()
  const runtimeBearing = runtimeCoverageScope(root, files)
  const nodes = new Map<ts.Node, Component>()
  const symbols = new Map<ts.Symbol, Component>()
  const measuredFiles = new Map(source.files.map((file) => [file.file, file]))
  const componentIds = new Set(source.components.map(({ id }) => id))
  const unalias = (symbol: ts.Symbol | undefined) =>
    symbol && (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol)
  const reference = (node: ts.Node) => ({
    file: relative(root, node.getSourceFile().fileName).split(sep).join('/'),
    line: node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1,
  })
  for (const file of scriptFiles) {
    const ast = program.getSourceFile(resolve(root, file))!
    const tsx = isTsxFile(file)
    if (tsx && (file === bindings || !ts.isExternalModule(ast) || ast.referencedFiles.length))
      source.problems.push(
        `Rust checker unsupported: ${file} needs module syntax and a separate TypeScript action registry`,
      )
    if (
      tsx &&
      ts
        .getLeadingCommentRanges(ast.text, 0)
        ?.some(({ pos, end }) =>
          /@(?:jsx(?:Factory|Frag|ImportSource|Runtime)?|ts-nocheck)\b/i.test(
            ast.text.slice(pos, end),
          ),
        )
    )
      source.problems.push(
        `Rust checker unsupported: Remove the compiler directive from ${file} and use its tsconfig.json`,
      )
    source.controlDepth.regions.push(...measureControlDepth(ts, ast, file))
    const measured = measuredFiles.get(file)!
    const kind = fileKind(file, bindings)
    measured.kind = kind
    const executable = runtimeBearing(ast)
    if (executable === undefined) delete measured.executable
    else measured.executable = executable
    const overloads = hasTsx ? overloadSignatures(ast, checker) : undefined
    for (const statement of ast.statements) {
      if (
        ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement) ||
        overloads?.merged.has(statement)
      )
        continue
      const declarations = ts.isVariableStatement(statement)
        ? [...statement.declarationList.declarations]
        : [statement]
      for (const node of declarations) {
        const signatures = overloads?.signatures.get(node)
        const named = node as ts.NamedDeclaration
        const pattern = hasTsx && ts.isVariableDeclaration(node) && !ts.isIdentifier(node.name)
        const name = pattern
          ? `<binding:${node.getStart()}>`
          : (named.name?.getText() ?? `<top-level:${node.getStart()}>`)
        const component: Component = {
          ...reference(node),
          id: `${file}#${name}`,
          name,
          kind,
          tokens:
            countTokens(node.getText(), !tsx) +
            (signatures?.reduce((cost, member) => cost + countTokens(member.getText(), !tsx), 0) ??
              0),
        }
        const typeModule = ts.isModuleDeclaration(node) && typeModules?.has(node)
        if (named.name && !ts.isIdentifier(named.name) && !pattern && !typeModule)
          source.problems.push(`Unsupported declaration: ${component.id}`)
        if (componentIds.has(component.id))
          source.problems.push(
            `Duplicate or overloaded component requires an adapter: ${component.id}`,
          )
        componentIds.add(component.id)
        nodes.set(node, component)
        if (signatures) for (const signature of signatures) nodes.set(signature, component)
        source.components.push(component)
        const names = pattern
          ? bindingIdentifiers(ts, node.name)
          : named.name && !typeModule
            ? [named.name]
            : []
        for (const declaration of names) {
          const symbol = unalias(checker.getSymbolAtLocation(declaration))
          if (symbol) symbols.set(symbol, component)
        }
        if (file === bindings && !tsx && ts.isVariableDeclaration(node) && name === 'actions') {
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
  const bindingSource = program.getSourceFile(resolve(root, bindings))
  if (bindingSource && !isTsxFile(bindings)) {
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
    kind: Source['relationships'][number]['kind'] = 'reference',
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
  for (const [module, sites] of typeModules ?? []) {
    const target = nodes.get(module)
    for (const site of sites) {
      for (let node: ts.Node | undefined = site; node; node = node.parent) {
        const owner = nodes.get(node)
        if (owner) {
          connect(owner, target, site, 'reference', false)
          break
        }
      }
    }
  }
  const { launch: subprocess, globalReference } = createSubprocessAdapter(root, files, program)
  const jigRoute = createJigRouteAdapter(root, files, program)
  const resource = createResourceAdapter(root, files, program, globalReference)
  const resources = new Map<string, Component>()
  const entries = new Map<string, Component[]>()
  for (const [node, component] of nodes)
    if (executesAtEntry(node))
      entries.set(component.file, [...(entries.get(component.file) ?? []), component])
  // This adapter belongs to the checker, not to arbitrary application imports.
  // The target primitive validates the selected project's inventory and identity.
  // A fixture project is a separate execution boundary, never ancestry for every
  // export of this project's registry. Evidence must contain its loading receipt.
  // Compare implementation contents as well as symbols: archives and separate
  // checkouts have different absolute paths, while lookalikes are not adapters.
  const implementations = new Map([
    ['worker.ts', readFileSync(new URL('./worker.ts', import.meta.url), 'utf8')],
    ['binding-target.ts', readFileSync(new URL('./binding-target.ts', import.meta.url), 'utf8')],
  ])
  // The paired review evaluates these two exact loader implementations.
  const hashLoader = (text: string) => createHash('sha256').update(text).digest('hex')
  const bindingImport = (call: ts.CallExpression, owner: ts.Node): boolean => {
    const worker = owner.getSourceFile().text
    const reviewedBaseline = hashLoader(worker) === '5b051ab5a952e2ae082513ed0e72813ff4b723eceb6ccafa6d21190412be128a'
    if (
      !ts.isFunctionDeclaration(owner) ||
      owner.name?.text !== 'loadActions' ||
      (!reviewedBaseline && worker !== implementations.get('worker.ts')) ||
      call.arguments.length !== 1
    )
      return false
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
      (reviewedBaseline
        ? hashLoader(primitive.getSourceFile().text) !== '4496bdb4319efd69712c4f101aef2100e5dfbeb51be2c531f8a88426008eb3f5'
        : primitive.getSourceFile().text !== implementations.get('binding-target.ts')) ||
      initializer.arguments.length !== (reviewedBaseline ? 3 : 4)
    )
      return false
    return initializer.arguments.every((value, index) => {
      const name = owner.parameters[index]?.name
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
    const tsx = isTsxFile(owner.file)
    const visit = (child: ts.Node): void => {
      if (
        tsx &&
        ts.isJsxOpeningLikeElement(child) &&
        ((!ts.isIdentifier(child.tagName) && !ts.isPropertyAccessExpression(child.tagName)) ||
          !ts.findAncestor(child, ts.isFunctionLike))
      ) {
        source.problems.push(
          `Rust checker unsupported: JSX tag at ${owner.file}:${reference(child).line}. Use a named or member tag inside a function`,
        )
        return
      }
      if (
        tsx &&
        ((ts.isJsxAttribute(child) && !ts.isIdentifier(child.name)) ||
          (ts.isJsxExpression(child) && child.dotDotDotToken) ||
          (ts.isJsxOpeningFragment(child) && !ts.findAncestor(child, ts.isFunctionLike)))
      ) {
        source.problems.push(
          `Rust checker unsupported: JSX expression at ${owner.file}:${reference(child).line}. Use supported attributes and render inside a function`,
        )
        return
      }
      if (ts.isCallExpression(child) && owner.kind !== 'test') {
        const selected = resource(child)
        if (selected && 'problem' in selected)
          source.problems.push(`${selected.problem} at ${owner.file}:${reference(child).line}`)
        else if (selected) {
          let target = resources.get(selected.file)
          if (!target) {
            const measured = measuredFiles.get(selected.file)!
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
      if (ts.isCallExpression(child)) {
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
      if (ts.isCallExpression(child) && child.expression.kind === ts.SyntaxKind.ImportKeyword) {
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
              if (local && target) symbols.set(local, target)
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
        const parent = child.parent
        const tag = tsx ? jsxTagReference(ts, child) : undefined
        if (
          tsx &&
          ((ts.isJsxAttribute(parent) && parent.name === child) ||
            ts.isJsxClosingElement(parent) ||
            tag === 'intrinsic')
        )
          return
        const original = checker.getSymbolAtLocation(child)
        const symbol = unalias(original)
        if (tag === 'component' && (!symbol || symbol.getName() === 'unknown'))
          source.problems.push(
            `Rust checker unsupported: Can't resolve JSX component ${child.text} at ${owner.file}:${reference(child).line}. Use a locally declared or imported component`,
          )
        if (original) {
          const runtime = runtimeReference(child)
          if (runtime) runtimeUses.add(original)
          const target = symbol && symbols.get(symbol)
          connect(owner, target, child, 'reference', runtime)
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
  moduleInitialization(root, source, program, nodes, entries, runtimeUses, launches, connect)
  // Imported local modules must be inside the measured inventory.
  const included = new Set(files.map((file) => resolve(root, file)))
  for (const ast of program.getSourceFiles()) {
    if (
      !program.isSourceFileFromExternalLibrary(ast) &&
      !program.isSourceFileDefaultLibrary(ast) &&
      !included.has(resolve(ast.fileName))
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
