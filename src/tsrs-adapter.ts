import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { setImmediate as immediate } from 'node:timers/promises'
import { resolve, relative } from 'node:path'
import type { ChildProcess } from 'node:child_process'
import {
  API,
  SymbolFlags,
  type Symbol as NativeSymbol,
  type Type as NativeType,
  type Diagnostic as NativeDiagnostic,
  type CompilerOptions as NativeCompilerOptions,
} from 'tsrs/unstable/async'
import {
  SyntaxKind,
  type Node as NativeNode,
  type SourceFile as NativeSourceFile,
} from 'tsrs/unstable/ast'
import { sourceCompilerOptions } from './compiler-options.ts'
import { Timer } from './timing.ts'
import { nativeBinary } from './native-install.ts'
import { isTypeScriptFile } from './typescript-files.ts'
import type { TypeScriptProjects } from './typescript-projects.ts'
import { bindingIdentifiers, importBindingNames, isStringNamedModule } from './typescript-syntax.ts'

type Span = Map<string, ts.Node>
type RemoteSpan = Map<string, NativeNode>
type SymbolView = Pick<ts.Symbol, 'flags' | 'declarations' | 'valueDeclaration' | 'getName'>
type TypeView = Pick<ts.Type, 'getSymbol'>

const nodeKey = (start: number, end: number, kind: string) => `${start}:${end}:${kind}`

/** Index exact requested spans without materializing unrelated native subtrees. */
export function indexNativeSpans(
  remote: NativeSourceFile,
  spans: readonly { start: number; end: number; kind: string }[],
): RemoteSpan {
  const required = new Set(spans.map(({ start, end, kind }) => nodeKey(start, end, kind)))
  const kinds = new Set(spans.map(({ kind }) => kind))
  const starts = spans.map(({ start }) => start).sort((left, right) => left - right)
  const bounded = spans.every(
    ({ start, end }) =>
      Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end >= start,
  )
  const found: RemoteSpan = new Map()
  if (!required.size) return found
  const visit = (node: NativeNode, prune: boolean): void => {
    const { pos, end } = node
    const known =
      prune && Number.isSafeInteger(pos) && Number.isSafeInteger(end) && pos >= 0 && end >= pos
    if (known) {
      let low = 0
      let high = starts.length
      while (low < high) {
        const middle = (low + high) >>> 1
        if (starts[middle]! < pos) low = middle + 1
        else high = middle
      }
      // Inclusive end preserves zero-width and touching-boundary nodes.
      if (low === starts.length || starts[low]! > end) return
    }
    const kind = SyntaxKind[node.kind]
    if (kinds.has(kind)) {
      const key = nodeKey(node.getStart(remote), end, kind)
      if (required.has(key)) found.set(key, node)
    }
    node.forEachChild((child) => visit(child, known))
  }
  visit(remote, bounded)
  // Unusual native ranges must not lose a requested mapping. Retain the exact
  // full-walk behavior before the caller diagnoses any still-missing span.
  if (found.size !== required.size) {
    found.clear()
    visit(remote, false)
  }
  return found
}

const symbolKey = (symbol: NativeSymbol) => {
  const reference = symbol.reference
  return JSON.stringify([
    reference.kind,
    reference.file?.nodeId,
    reference.snapshot,
    reference.project,
    reference.id,
  ])
}
const canonical = (file: string) => {
  const absolute = resolve(file)
  return ts.sys.useCaseSensitiveFileNames ? absolute : absolute.toLowerCase()
}

function diagnosticView(diagnostic: NativeDiagnostic): ts.Diagnostic {
  const chain = (entry: NativeDiagnostic): ts.DiagnosticMessageChain => ({
    messageText: entry.text,
    category: diagnostic.category,
    code: diagnostic.code,
    ...(entry.messageChain?.length ? { next: entry.messageChain.map(chain) } : {}),
  })
  const fileName = diagnostic.fileName
  return {
    category: diagnostic.category,
    code: diagnostic.code,
    file: fileName
      ? ({ fileName, path: canonical(fileName) } as unknown as ts.SourceFile)
      : undefined,
    start: diagnostic.pos,
    length:
      diagnostic.end === undefined || diagnostic.pos === undefined
        ? undefined
        : diagnostic.end - diagnostic.pos,
    messageText: diagnostic.messageChain?.length
      ? {
          messageText: diagnostic.text,
          code: diagnostic.code,
          category: diagnostic.category,
          next: diagnostic.messageChain.map(chain),
        }
      : diagnostic.text,
    ...(diagnostic.relatedInformation?.length
      ? {
          relatedInformation: diagnostic.relatedInformation.map(
            diagnosticView,
          ) as ts.DiagnosticRelatedInformation[],
        }
      : {}),
  }
}

/** Native semantics with local lexical ASTs; this never creates a JS compiler program. */
export async function createTsrsProgram(
  root: string,
  files: string[],
  cwd: string,
  timer?: Timer,
  signal?: AbortSignal,
  configured?: { projects: TypeScriptProjects; binding: string; defaultRuntime: boolean },
) {
  const symbolKeys = new WeakMap<NativeSymbol, string>()
  const keyOf = (symbol: NativeSymbol) => {
    let key = symbolKeys.get(symbol)
    if (key === undefined) {
      key = symbolKey(symbol)
      symbolKeys.set(symbol, key)
    }
    return key
  }
  timer?.start('program')
  const host = { ...ts.sys, getCurrentDirectory: () => cwd }
  const options = {
    ...sourceCompilerOptions,
    // TypeScript 7 defaults differ. Preserve this collector's automatic TS5 roots.
    types: ts.getAutomaticTypeDirectiveNames(sourceCompilerOptions, host),
    typeRoots: ts.getEffectiveTypeRoots(sourceCompilerOptions, host),
  }
  const api = new API({
    cwd,
    runExternalCode: false,
    tsserverPath: nativeBinary(),
  })
  // The pinned SDK's public close waits for initialization. A server that never
  // answers initialization therefore needs to be stopped and reaped first.
  const client = (
    api as unknown as {
      client: { connect(): Promise<void>; connecting?: Promise<void>; process?: ChildProcess }
    }
  ).client
  let nativeProcess: ChildProcess | undefined
  let nativeClosed: Promise<void> | undefined
  const retainServer = () => {
    const child = nativeProcess ?? client.process
    if (child && !nativeProcess) {
      nativeProcess = child
      nativeClosed =
        child.exitCode !== null || child.signalCode !== null
          ? Promise.resolve()
          : new Promise<void>((done) => child.once('close', () => done()))
    }
    return child
  }
  let stopping: Promise<void> | undefined
  let closing: Promise<void> | undefined
  const stopServer = () =>
    (stopping ??= (async () => {
      await client.connecting?.catch(() => {})
      const child = retainServer()
      if (child && child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL')
      }
      await nativeClosed
    })())
  const abort = () => {
    void stopServer().catch(() => {})
  }
  signal?.addEventListener('abort', abort, { once: true })
  const close = () =>
    (closing ??= (async () => {
      try {
        await stopping
        retainServer()
        await api.close()
      } finally {
        try {
          // The SDK ends stdin and clears client.process without awaiting exit.
          await nativeClosed
        } finally {
          signal?.removeEventListener('abort', abort)
        }
      }
      if (
        !signal?.aborted &&
        nativeProcess &&
        (nativeProcess.exitCode !== 0 || nativeProcess.signalCode !== null)
      )
        throw new Error(
          `Rust compiler exited ${nativeProcess.signalCode ? `after ${nativeProcess.signalCode}` : `with status ${nativeProcess.exitCode}`} during shutdown`,
        )
    })())
  try {
    if (signal?.aborted) throw new Error('Rust analysis interrupted')
    const scriptFiles = files.filter(
      configured ? isTypeScriptFile : (file) => /\.[cm]?ts$/.test(file),
    )
    const names = scriptFiles.map((file) => resolve(root, file))
    // Retain the close event before initialization can fail or hang.
    await client.connect()
    retainServer()
    if (signal?.aborted) throw new Error('Rust analysis interrupted')
    const configuredPrograms = configured
      ? await (await import('./tsrs-projects.ts')).nativeProjects(
          api,
          root,
          configured.projects,
          names,
          new Set(files.map((file) => resolve(root, file))),
          configured.binding,
          configured.defaultRuntime,
        )
      : undefined
    if (configuredPrograms?.problems.length)
      return { program: undefined, problems: configuredPrograms.problems, close }
    const packages = configuredPrograms?.filePackages
    const ownedFile = (file: string) => canonical(packages?.copies.get(file) ?? file)
    const programs = configuredPrograms?.programs ?? [
      await api.createProgram(names, options as unknown as NativeCompilerOptions),
    ]
    const views = configuredPrograms?.views ?? names.map(() => programs[0]!)
    const checkers = views.map((program) => program.getProject().checker)
    const checkerByFile = new Map(names.map((file, index) => [canonical(file), checkers[index]!]))

    const localFiles = new Map<string, ts.SourceFile>()
    // A reference can only reach an owned declaration/export or an adapter binding.
    // Keep owned names and adapter bindings; native semantics still resolve
    // aliases and shadows. Keep local const path aliases for the subprocess
    // adapter and loader parameters for binding receipts; other local values and
    // ordinary external property names cannot identify top-level components.
    const componentNames = new Set(['default'])
    const fileNames = new Map<string, Set<string>>()
    const collectNames = (node: ts.Node, names: Set<string>): void => {
      const name = (node as ts.NamedDeclaration).name
      if (
        name &&
        ts.isIdentifier(name) &&
        (ts.isImportClause(node) ||
          ts.isImportSpecifier(node) ||
          ts.isNamespaceImport(node) ||
          ts.isImportEqualsDeclaration(node) ||
          (ts.isParameter(node) &&
            ts.isFunctionDeclaration(node.parent) &&
            node.parent.name?.text === 'loadActions') ||
          ts.isBindingElement(node) ||
          (ts.isVariableDeclaration(node) &&
            ts.isVariableDeclarationList(node.parent) &&
            !!(node.parent.flags & ts.NodeFlags.Const) &&
            node.initializer &&
            (ts.isIdentifier(node.initializer) ||
              (ts.isCallExpression(node.initializer) && node.initializer.arguments.length === 1))))
      )
        names.add(name.text)
      ts.forEachChild(node, (child) => collectNames(child, names))
    }
    const prepareLexical = async () => {
      // The SDK flushes queued native requests with setImmediate. Let the full
      // diagnostic batch start before using this worker for independent parsing.
      await immediate()
      if (signal?.aborted) throw new Error('Rust analysis interrupted')
      const problems: string[] = []
      for (const file of names) {
        const ast = ts.createSourceFile(
          file,
          readFileSync(file, 'utf8'),
          ts.ScriptTarget.ES2023,
          true,
        )
        localFiles.set(canonical(file), ast)
        const references = new Set(['URL', 'process'])
        collectNames(ast, references)
        fileNames.set(canonical(file), references)
        for (const statement of ast.statements) {
          const declarations = ts.isVariableStatement(statement)
            ? [...statement.declarationList.declarations]
            : [statement]
          for (const declaration of declarations) {
            const name = (declaration as ts.NamedDeclaration).name
            const bindings = ts.isVariableDeclaration(declaration)
              ? bindingIdentifiers(declaration.name)
              : name && ts.isIdentifier(name)
                ? [name]
                : []
            for (const binding of bindings) {
              references.add(binding.text)
              if (
                !ts.isExternalModule(ast) ||
                (ts.canHaveModifiers(statement) &&
                  ts
                    .getModifiers(statement)
                    ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
              )
                componentNames.add(binding.text)
            }
          }
          if (ts.isExportDeclaration(statement) && statement.exportClause) {
            const clause = statement.exportClause
            if (ts.isNamespaceExport(clause)) componentNames.add(clause.name.text)
            else for (const binding of clause.elements) componentNames.add(binding.name.text)
          }
        }
        const parseDiagnostics = (
          ast as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }
        ).parseDiagnostics
        if (parseDiagnostics.length) {
          problems.push(
            `Rust checker unsupported: ${relative(root, file)} uses syntax outside Bonsai's lexical AST adapter`,
          )
        }
      }
      return problems
    }

    timer?.start('diagnostics')
    // Attach rejection handlers to both tasks before lexical I/O can fail.
    // Preserve native failure precedence and await both before closing its server.
    const [nativeDiagnostics, lexical] = await Promise.allSettled([
      Promise.all(
        programs.map((program) =>
          Promise.all([
            program.getConfigFileParsingDiagnostics(),
            program.getProgramDiagnostics(),
            program.getSyntacticDiagnostics(),
            program.getBindDiagnostics(),
            program.getGlobalDiagnostics(),
            program.getSemanticDiagnostics(),
          ]),
        ),
      ).then((all) => all.flat()),
      prepareLexical(),
    ])
    if (nativeDiagnostics.status === 'rejected') throw nativeDiagnostics.reason
    if (lexical.status === 'rejected') throw lexical.reason
    const categories = nativeDiagnostics.value
    const diagnostics = ts.sortAndDeduplicateDiagnostics(categories.flat().map(diagnosticView))
    const problems = diagnostics.map((diagnostic) => {
      const original = categories
        .flat()
        .find(
          (entry) =>
            entry.fileName === diagnostic.file?.fileName &&
            entry.pos === diagnostic.start &&
            entry.code === diagnostic.code,
        )
      const location =
        diagnostic.file && original?.startPosition
          ? `${relative(root, diagnostic.file.fileName)}:${original.startPosition.line + 1}: `
          : ''
      return location + ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
    })

    const graphTimer = new Timer()
    timer?.start('graph', graphTimer)
    graphTimer.start('metadata')
    const sourceNames = configuredPrograms?.sources ?? [await programs[0]!.getSourceFileNames()]
    const allNames = [...new Set(sourceNames.flat())]
    const metadata = await Promise.all(
      sourceNames.map((files, index) =>
        Promise.all(
          files.map(async (file) => ({
            file: canonical(file),
            data: await programs[index]!.getSourceFileMetadata(file),
          })),
        ),
      ),
    )
    const external = new Set<string>()
    const ordinary = new Set<string>()
    const libraries = new Set<string>()
    for (const { file, data } of metadata.flat()) {
      if (data?.isFromExternalLibrary) external.add(file)
      else ordinary.add(file)
      if (data?.isDefaultLibrary) libraries.add(file)
    }
    for (const file of ordinary) external.delete(file)
    for (const file of allNames) {
      if (libraries.has(canonical(file))) continue
      // The reference directive must contain this literal attribute. Reading
      // every file still checks its current bytes, but ordinary dependencies
      // need no second full TypeScript preprocessing pass.
      const text = readFileSync(file, 'utf8')
      if (/no-default-lib/i.test(text) && ts.preProcessFile(text, false).isLibFile) {
        problems.push(
          `Rust checker unsupported: ${relative(root, file)} disables default libraries with no-default-lib; tsrs does not preserve this directive's diagnostics`,
        )
      }
    }
    const localSpans = new Map<string, Span>()
    const nativeFiles = new Map<string, NativeSourceFile>()
    const nativeSpans = new Map<string, RemoteSpan>()
    const requests: { local: ts.Node; native?: NativeNode }[][] = []
    const elements: ts.ElementAccessExpression[] = []
    const importSpecifiers: ts.StringLiteralLike[] = []
    const importTargets: ts.Expression[] = []
    let hasAmbientModules = false
    if (!diagnostics.length && lexical.value.length) {
      problems.push(...lexical.value)
      return { program: undefined, problems, close }
    }
    graphTimer.start('native-asts')
    const remoteFiles = await Promise.all(
      names.map((file, index) => views[index]!.getSourceFile(file)),
    )
    graphTimer.start('locations')
    for (const [index, file] of names.entries()) {
      const ast = localFiles.get(canonical(file))!
      const referenceNames = fileNames.get(canonical(file))!
      const text = ast.text
      const remote = remoteFiles[index]
      if (!remote || remote.text !== text)
        throw new Error(`Source changed during native analysis: ${scriptFiles[index]}`)
      const spans: Span = new Map()
      const candidates: ts.Node[] = []
      const expressions: ts.Expression[] = []
      const declarationNames = new Set<ts.Node>()
      for (const statement of ast.statements) {
        if (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) continue
        const declarations = ts.isVariableStatement(statement)
          ? [...statement.declarationList.declarations]
          : [statement]
        for (const declaration of declarations) {
          const name = (declaration as ts.NamedDeclaration).name
          if (name) declarationNames.add(name)
        }
      }
      const visit = (node: ts.Node): void => {
        // Primitive adapters compare uses with the imported binding's identity;
        // no external value declaration needs to be materialized for that check.
        if (node.parent === ast && ts.isImportDeclaration(node)) {
          visit(node.moduleSpecifier)
          if (node.importClause) importBindingNames(node.importClause).forEach(visit)
          return
        }
        if (node.parent === ast && ts.isExportDeclaration(node)) {
          if (node.moduleSpecifier) visit(node.moduleSpecifier)
          return
        }
        if (isStringNamedModule(node)) hasAmbientModules = true
        if (
          ts.isFunctionDeclaration(node) ||
          ts.isVariableDeclaration(node) ||
          ts.isModuleDeclaration(node)
        )
          spans.set(nodeKey(node.getStart(ast), node.end, ts.SyntaxKind[node.kind]), node)
        const parent = node.parent
        const importSpecifier =
          parent !== undefined &&
          ((ts.isCallExpression(parent) &&
            parent.expression.kind === ts.SyntaxKind.ImportKeyword &&
            parent.arguments[0] === node) ||
            ((ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) &&
              parent.moduleSpecifier === node))
        const importTarget =
          parent !== undefined &&
          ts.isPropertyAccessExpression(parent) &&
          parent.expression === node &&
          parent.name.text === 'url' &&
          ts.isCallExpression(parent.parent) &&
          parent.parent.expression.kind === ts.SyntaxKind.ImportKeyword &&
          parent.parent.arguments[0] === parent
        const initializerCallee =
          parent !== undefined &&
          ts.isCallExpression(parent) &&
          parent.expression === node &&
          ts.isVariableDeclaration(parent.parent) &&
          parent.parent.initializer === parent
        // References use property-name identifiers, not whole accesses or ordinary
        // strings. Loader primitives can be a direct variable-initializer callee.
        if (
          importTarget ||
          (ts.isIdentifier(node) &&
            (referenceNames.has(node.text) || componentNames.has(node.text))) ||
          (ts.isStringLiteralLike(node) && (importSpecifier || declarationNames.has(node))) ||
          (ts.isPropertyAccessExpression(node) && (importTarget || initializerCallee))
        ) {
          candidates.push(node)
        }
        if (ts.isElementAccessExpression(node)) {
          elements.push(node)
          expressions.push(node.expression)
        }
        if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const specifier = node.arguments[0]
          if (specifier && ts.isStringLiteralLike(specifier)) importSpecifiers.push(specifier)
          else if (
            specifier &&
            ts.isPropertyAccessExpression(specifier) &&
            specifier.name.text === 'url'
          )
            importTargets.push(specifier.expression)
        }
        ts.forEachChild(node, visit)
      }
      visit(ast)
      const remoteNodes = indexNativeSpans(
        remote,
        [...candidates.filter((node) => !ts.isIdentifier(node)), ...expressions].map((node) => ({
          start: node.getStart(ast),
          end: node.end,
          kind: ts.SyntaxKind[node.kind],
        })),
      )
      const queries = candidates.map((local) => {
        if (ts.isIdentifier(local)) return { local }
        const native = remoteNodes.get(
          nodeKey(local.getStart(ast), local.end, ts.SyntaxKind[local.kind]),
        )
        if (!native)
          throw new Error(
            `Unsupported native AST mapping: ${file}:${local.getStart(ast)} (${ts.SyntaxKind[local.kind]})`,
          )
        return { local, native }
      })
      localSpans.set(canonical(file), spans)
      nativeFiles.set(canonical(file), remote)
      nativeSpans.set(canonical(file), remoteNodes)
      requests.push(queries)
    }

    const allFiles = allNames.map(
      (file) =>
        localFiles.get(canonical(file)) ??
        ({ fileName: file, kind: ts.SyntaxKind.SourceFile } as ts.SourceFile),
    )
    const fileMap = new Map(allFiles.map((file) => [canonical(file.fileName), file]))
    const symbols = new Map<string, NativeSymbol>()
    const aliases = new Map<string, NativeSymbol>()
    const locations = new Map<ts.Node, NativeSymbol | undefined>()
    const symbolCheckers = new Map<string, (typeof checkers)[number]>()
    const add = (symbol: NativeSymbol | undefined, checker: (typeof checkers)[number]) => {
      if (symbol) {
        symbols.set(keyOf(symbol), symbol)
        symbolCheckers.set(keyOf(symbol), checker)
      }
      return symbol
    }
    graphTimer.start('symbols')
    const responses = await Promise.all(
      requests.map(async (entries, file) => {
        const checker = checkers[file]!
        const identifiers = entries.filter((entry) => !entry.native)
        const nodes = entries.filter((entry) => entry.native)
        const [tokens, symbols] = await Promise.all([
          identifiers.length
            ? checker.getSymbolAtPosition(
                names[file]!,
                identifiers.map((entry) => entry.local.getStart()),
              )
            : [],
          nodes.length ? checker.getSymbolAtLocation(nodes.map((entry) => entry.native!)) : [],
        ])
        if (
          !Array.isArray(tokens) ||
          tokens.length !== identifiers.length ||
          !Array.isArray(symbols) ||
          symbols.length !== nodes.length
        )
          throw new Error(
            'Invalid native symbol batch: token/node response lengths do not match requests',
          )
        let token = 0,
          node = 0
        return entries.map((entry) => (entry.native ? symbols[node++] : tokens[token++]))
      }),
    )
    requests.forEach((entries, file) => {
      const response = responses[file]
      if (!Array.isArray(response) || response.length !== entries.length)
        throw new Error(`Invalid native symbol batch: expected ${entries.length} results`)
      entries.forEach((entry, index) =>
        locations.set(entry.local, add(response[index], checkers[file]!)),
      )
    })

    graphTimer.start('exports')
    const moduleExports = new Map<string, readonly NativeSymbol[]>()
    const importModules = new Map<string, NativeSymbol>()
    for (const specifier of importSpecifiers) {
      const symbol = locations.get(specifier)
      if (symbol) importModules.set(keyOf(symbol), symbol)
    }
    await Promise.all(
      [...importModules].map(async ([key, symbol]) => {
        const checker = symbolCheckers.get(key)!
        const entries = await checker.getExportsOfModule(symbol)
        entries.forEach((entry) => add(entry, checker))
        moduleExports.set(key, entries)
      }),
    )

    graphTimer.start('types')
    const expressions = elements.map((element) => element.expression)
    const remoteExpressions = expressions.map((node) => {
      const file = canonical(node.getSourceFile().fileName)
      const remote = nativeSpans
        .get(file)
        ?.get(nodeKey(node.getStart(), node.end, ts.SyntaxKind[node.kind]))
      if (!remote)
        throw new Error(`Unsupported native expression mapping: ${file}:${node.getStart()}`)
      return remote
    })
    const types = new Map<ts.Node, NativeType>()
    const typeSymbols = new Map<NativeType, NativeSymbol | undefined>()
    const typeCheckers = new Map<NativeType, (typeof checkers)[number]>()
    const properties = new Map<NativeType, Map<string, NativeSymbol | undefined>>()
    const byChecker = new Map<(typeof checkers)[number], number[]>()
    for (const [index, node] of expressions.entries()) {
      const checker = checkerByFile.get(canonical(node.getSourceFile().fileName))!
      const entries = byChecker.get(checker) ?? []
      entries.push(index)
      byChecker.set(checker, entries)
    }
    await Promise.all(
      [...byChecker].map(async ([checker, indices]) => {
        const resolved = await checker.getTypeAtLocation(
          indices.map((index) => remoteExpressions[index]!),
        )
        if (!Array.isArray(resolved) || resolved.length !== indices.length)
          throw new Error(`Invalid native type batch: expected ${indices.length} results`)
        resolved.forEach((type, offset) => {
          types.set(expressions[indices[offset]!]!, type)
          typeCheckers.set(type, checker)
        })
      }),
    )
    await Promise.all(
      [...typeCheckers].map(async ([type, checker]) => {
        typeSymbols.set(type, add(await type.getSymbol(), checker))
      }),
    )
    const selections = new Map<NativeType, Set<string>>()
    for (const element of elements) {
      const type = types.get(element.expression)!
      const symbol = typeSymbols.get(type)
      if (
        !symbol?.declarations.some(
          (declaration) =>
            declaration.kind === SyntaxKind.SourceFile &&
            !external.has(ownedFile(declaration.path)),
        )
      )
        continue
      const selector = element.argumentExpression
      if (ts.isStringLiteralLike(selector)) {
        const selected = selections.get(type) ?? new Set<string>()
        selected.add(selector.text)
        selections.set(type, selected)
      }
    }
    await Promise.all(
      [...selections].map(async ([type, names]) => {
        const checker = typeCheckers.get(type)!
        properties.set(
          type,
          new Map(
            await Promise.all(
              [...names].map(
                async (name) =>
                  [name, add(await checker.getPropertyOfType(type, name), checker)] as const,
              ),
            ),
          ),
        )
      }),
    )

    graphTimer.start('aliases')
    await Promise.all(
      [...symbols.values()]
        .filter((symbol) => symbol.flags & SymbolFlags.Alias)
        .map(async (symbol) => {
          const checker = symbolCheckers.get(keyOf(symbol))!
          const target = add(await checker.getAliasedSymbol(symbol), checker)
          if (target) aliases.set(keyOf(symbol), target)
        }),
    )

    graphTimer.start('declarations')
    const handleKey = (handle: NonNullable<NativeSymbol['valueDeclaration']>) =>
      `${handle.path}\0${handle.index}\0${handle.kind}`
    const resolvedDeclarations = new Map<string, ts.Declaration>()
    const resolveDeclarations = async (candidates: NativeSymbol['valueDeclaration'][]) => {
      const handles = new Map<string, NonNullable<NativeSymbol['valueDeclaration']>>()
      for (const handle of candidates) {
        if (
          handle &&
          nativeFiles.has(canonical(handle.path)) &&
          (handle.kind === SyntaxKind.FunctionDeclaration ||
            handle.kind === SyntaxKind.VariableDeclaration ||
            handle.kind === SyntaxKind.ModuleDeclaration) &&
          !resolvedDeclarations.has(handleKey(handle))
        )
          handles.set(handleKey(handle), handle)
      }
      await Promise.all(
        [...handles.values()].map(async (handle) => {
          const node = await handle.resolve()
          if (!node) throw new Error(`Native declaration is unavailable: ${handle.path}`)
          const file = canonical(handle.path)
          const remoteFile = nativeFiles.get(file)!
          const local = localSpans
            .get(file)
            ?.get(nodeKey(node.getStart(remoteFile), node.end, SyntaxKind[node.kind]))
          if (!local)
            throw new Error(
              `Unsupported native declaration mapping: ${file}:${node.getStart(remoteFile)}`,
            )
          resolvedDeclarations.set(handleKey(handle), local as ts.Declaration)
        }),
      )
    }
    // The internal binding-loader adapter inspects value declarations.
    const targetSymbols = importTargets.map((target) => locations.get(target))
    await resolveDeclarations(targetSymbols.map((symbol) => symbol?.valueDeclaration))
    const primitives = targetSymbols.map((symbol) => {
      const handle = symbol?.valueDeclaration
      const target = handle && resolvedDeclarations.get(handleKey(handle))
      if (
        !target ||
        !ts.isVariableDeclaration(target) ||
        !target.initializer ||
        !ts.isCallExpression(target.initializer)
      )
        return undefined
      const primitive = locations.get(target.initializer.expression)
      return primitive && primitive.flags & SymbolFlags.Alias
        ? aliases.get(keyOf(primitive))
        : primitive
    })
    await resolveDeclarations(primitives.map((symbol) => symbol?.valueDeclaration))
    if (hasAmbientModules) {
      // Map the compiler's selected ambient declaration back to its authored node.
      const modules = []
      for (const [node, symbol] of locations) {
        if (
          node.parent &&
          ts.isImportDeclaration(node.parent) &&
          node === node.parent.moduleSpecifier
        )
          for (const declaration of symbol?.declarations ?? [])
            if (declaration.kind === SyntaxKind.ModuleDeclaration) modules.push(declaration)
      }
      await resolveDeclarations(modules)
    }
    const declarations = (handle: NativeSymbol['valueDeclaration']): ts.Declaration | undefined => {
      if (!handle) return undefined
      const file = ownedFile(handle.path)
      if (handle.kind === SyntaxKind.SourceFile)
        return fileMap.get(file) as unknown as ts.Declaration
      return resolvedDeclarations.get(handleKey(handle))
    }
    const symbolViews = new Map<string, SymbolView>()
    const viewKey = (symbol: NativeSymbol) => {
      if (!configured || symbol.flags & SymbolFlags.Alias || !symbol.declarations.length)
        return keyOf(symbol)
      const declaration = symbol.declarations[0]!
      const file = ownedFile(declaration.path)
      if (!nativeFiles.has(file)) return keyOf(symbol)
      const signature = (member: typeof declaration) =>
        JSON.stringify([ownedFile(member.path), member.index, member.kind])
      if (symbol.declarations.length === 1)
        return JSON.stringify(['declaration', signature(declaration), symbol.name])
      if (
        symbol.declarations.every(
          (member) =>
            member.kind === SyntaxKind.FunctionDeclaration && ownedFile(member.path) === file,
        )
      )
        return JSON.stringify(['overloads', symbol.declarations.map(signature).sort(), symbol.name])
      return keyOf(symbol)
    }
    const symbolView = (symbol: NativeSymbol | undefined): ts.Symbol | undefined => {
      if (!symbol) return undefined
      const key = viewKey(symbol)
      let view = symbolViews.get(key)
      if (!view) {
        view = {
          flags: symbol.flags & SymbolFlags.Alias ? ts.SymbolFlags.Alias : ts.SymbolFlags.None,
          get declarations() {
            return symbol.declarations
              .map(declarations)
              .filter((entry): entry is ts.Declaration => entry !== undefined)
          },
          get valueDeclaration() {
            const handle = symbol.valueDeclaration
            const declaration = declarations(handle)
            if (
              handle &&
              !declaration &&
              nativeFiles.has(canonical(handle.path)) &&
              (handle.kind === SyntaxKind.FunctionDeclaration ||
                handle.kind === SyntaxKind.VariableDeclaration)
            )
              throw new Error(`Uncollected native value declaration: ${handle.path}`)
            return declaration
          },
          getName: () => symbol.name,
        }
        symbolViews.set(key, view)
      }
      return view as ts.Symbol
    }
    const typeViews = new Map<NativeType, TypeView>()
    const typeView = (type: NativeType): ts.Type => {
      let view = typeViews.get(type)
      if (!view) {
        view = { getSymbol: () => symbolView(typeSymbols.get(type)) }
        typeViews.set(type, view)
      }
      return view as ts.Type
    }
    const viewSymbols = new Map<ts.Symbol, NativeSymbol>()
    symbols.forEach((symbol) => viewSymbols.set(symbolView(symbol)!, symbol))
    const viewTypes = new Map<ts.Type, NativeType>()
    typeCheckers.forEach((_checker, type) => viewTypes.set(typeView(type), type))
    const exportsByView = new Map(
      [...importModules].map(
        ([key, symbol]) => [viewKey(symbol), moduleExports.get(key) ?? []] as const,
      ),
    )
    const semantic = {
      getSymbolAtLocation: (node: ts.Node) => symbolView(locations.get(node)),
      getAliasedSymbol: (symbol: ts.Symbol) => {
        const native = viewSymbols.get(symbol)
        if (!native) throw new Error('Unrecognized native alias symbol')
        return symbolView(aliases.get(keyOf(native)))!
      },
      getExportsOfModule: (symbol: ts.Symbol) => {
        const native = viewSymbols.get(symbol)
        if (!native) throw new Error('Unrecognized native module symbol')
        return (exportsByView.get(viewKey(native)) ?? []).map((entry) => symbolView(entry)!)
      },
      getTypeAtLocation: (node: ts.Node) => {
        const type = types.get(node)
        if (!type)
          throw new Error(
            `Uncollected native type: ${node.getSourceFile().fileName}:${node.getStart()}`,
          )
        return typeView(type)
      },
      getPropertyOfType: (type: ts.Type, name: string) => {
        const native = viewTypes.get(type)
        if (!native) throw new Error('Unrecognized native namespace type')
        return symbolView(properties.get(native)?.get(name))
      },
    }
    const program = {
      getSourceFile: (file: string) => localFiles.get(canonical(file)),
      getSourceFiles: () => allFiles,
      isSourceFileFromExternalLibrary: (file: ts.SourceFile) =>
        external.has(canonical(file.fileName)),
      isSourceFileDefaultLibrary: (file: ts.SourceFile) => libraries.has(canonical(file.fileName)),
      getTypeChecker: () => semantic,
    } as unknown as ts.Program
    graphTimer.start('rules')
    return { program, problems, close, graphTimer, filePackages: packages?.proof }
  } catch (error) {
    await close().catch(() => {})
    throw error
  }
}
