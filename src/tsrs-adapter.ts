import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { setImmediate as immediate } from 'node:timers/promises'
import { dirname, resolve, relative, sep } from 'node:path'
import type { ChildProcess } from 'node:child_process'
import {
  API,
  JsxEmit,
  ModuleKind,
  ModuleResolutionKind,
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
import { sourceCompilerOptions, tsxCompilerConfig } from './compiler-options.ts'
import { jsxAugmentationUses } from './jsx-augmentation.ts'
import { isTypeScriptFile } from './typescript-files.ts'
import { bindingIdentifiers, jsxTagReference } from './typescript-syntax.ts'
import { Timer } from './timing.ts'
import { nativeBinary } from './native-install.ts'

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
  maintained = files,
  defaultRuntime = false,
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
  const scriptFiles = files.filter(isTypeScriptFile)
  const config = tsxCompilerConfig(root, scriptFiles, maintained, cwd, defaultRuntime)
  const app = config && 'file' in config ? dirname(config.file) : undefined
  const appPrefix = app ? canonical(app) + sep : undefined
  const compilerDirectory = app ?? cwd
  const api = new API({
    // The pinned program-options protocol does not carry pathsBasePath.
    cwd: compilerDirectory,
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
    const names = scriptFiles.map((file) => resolve(root, file))
    // Retain the close event before initialization can fail or hang.
    await client.connect()
    retainServer()
    if (signal?.aborted) throw new Error('Rust analysis interrupted')
    let compilerOptions: NativeCompilerOptions | undefined
    const configProblems: string[] = []
    if (config && 'problem' in config) configProblems.push(config.problem)
    else if (config) {
      const location = relative(root, config.file)
      const parsed = await api.parseJsonConfigFileContent(config.json, {
        configFileName: config.file,
      })
      configProblems.push(...parsed.errors.map(({ text }) => `${location}: ${text}`))
      if (
        parsed.options.jsx !== JsxEmit.ReactJSX ||
        Number(parsed.options.target) !== ts.ScriptTarget.ESNext ||
        parsed.options.module !== ModuleKind.ESNext ||
        parsed.options.moduleResolution !== ModuleResolutionKind.Bundler ||
        parsed.options.allowImportingTsExtensions !== true ||
        parsed.options.paths?.['~/*']?.[0] !== './*'
      )
        configProblems.push(
          `Rust checker unsupported: ${location} requires react-jsx, ESNext target and module, Bundler resolution, and allowImportingTsExtensions`,
        )
      // The program uses Bonsai's explicit roots and the parsed configuration's
      // options. Config file discovery and editor type acquisition are separate.
      // The checker never emits, which tsrs requires for TypeScript extensions.
      if (!configProblems.length) compilerOptions = { ...parsed.options, noEmit: true }
    }
    if (!compilerOptions) {
      const host = { ...ts.sys, getCurrentDirectory: () => compilerDirectory }
      compilerOptions = {
        ...sourceCompilerOptions,
        // TypeScript 7 defaults differ. Preserve automatic TS5 roots in default mode.
        types: ts.getAutomaticTypeDirectiveNames(sourceCompilerOptions, host),
        typeRoots: ts.getEffectiveTypeRoots(sourceCompilerOptions, host),
      } as unknown as NativeCompilerOptions
    }
    const baseline = appPrefix
      ? await api.createSnapshot({ createPrograms: [{ rootFiles: names, compilerOptions }] })
      : undefined
    const nativeProgram = baseline
      ? baseline.operation.createdPrograms[0]
      : await api.createProgram(names, compilerOptions)
    if (!nativeProgram) throw new Error('Native compiler did not create its program')
    const checker = nativeProgram.getProject().checker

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
            const names =
              appPrefix && ts.isVariableDeclaration(declaration)
                ? bindingIdentifiers(ts, declaration.name)
                : name && ts.isIdentifier(name)
                  ? [name]
                  : []
            for (const name of names) {
              references.add(name.text)
              if (
                !ts.isExternalModule(ast) ||
                (ts.canHaveModifiers(statement) &&
                  ts
                    .getModifiers(statement)
                    ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
              )
                componentNames.add(name.text)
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
      Promise.all([
        nativeProgram.getConfigFileParsingDiagnostics(),
        nativeProgram.getProgramDiagnostics(),
        nativeProgram.getSyntacticDiagnostics(),
        nativeProgram.getBindDiagnostics(),
        nativeProgram.getGlobalDiagnostics(),
        nativeProgram.getSemanticDiagnostics(),
      ]),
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
    if (configProblems.length)
      return { program: undefined, problems: [...configProblems, ...problems], close }

    const graphTimer = new Timer()
    timer?.start('graph', graphTimer)
    graphTimer.start('metadata')
    const allNames = await nativeProgram.getSourceFileNames()
    const metadata = await Promise.all(
      allNames.map((file) => nativeProgram.getSourceFileMetadata(file)),
    )
    const external = new Set(
      allNames.filter((_file, index) => metadata[index]?.isFromExternalLibrary).map(canonical),
    )
    const libraries = new Set(
      allNames.filter((_file, index) => metadata[index]?.isDefaultLibrary).map(canonical),
    )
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
    const shorthand: { local: ts.Identifier; native: NativeNode }[] = []
    const elements: ts.ElementAccessExpression[] = []
    const importSpecifiers: ts.StringLiteralLike[] = []
    const importTargets: ts.Expression[] = []
    const pathImports: ts.StringLiteralLike[] = []
    if (lexical.value.length && (appPrefix || !diagnostics.length)) {
      problems.push(...lexical.value)
      return { program: undefined, problems, close }
    }
    let filePackageProof: Awaited<ReturnType<typeof import('./file-packages.ts').proveFilePackages>>
    if (config && 'file' in config) {
      try {
        filePackageProof = await (await import('./file-packages.ts')).proveFilePackages(
          root,
          new Set(maintained.map((file) => resolve(root, file))),
          localFiles,
          config.file,
          async (file, specifier) =>
            (await nativeProgram.getResolvedModule(file, specifier, ModuleKind.ESNext))
              ?.resolvedFileName,
        )
      } catch (error) {
        problems.push(
          `Rust checker unsupported: Cannot verify local file package. ${error instanceof Error ? error.message : String(error)}`,
        )
        return { program: undefined, problems, close }
      }
    }
    const semanticNames = names.map((file) => filePackageProof?.copies.get(file) ?? file)
    if (filePackageProof)
      for (const copy of filePackageProof.copies.values()) external.delete(canonical(copy))
    graphTimer.start('native-asts')
    const remoteFiles = await Promise.all(
      semanticNames.map((file) => nativeProgram.getSourceFile(file)),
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
      const properties: ts.ShorthandPropertyAssignment[] = []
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
          if (node.importClause?.name) visit(node.importClause.name)
          const bindings = node.importClause?.namedBindings
          if (bindings && ts.isNamespaceImport(bindings)) visit(bindings.name)
          else if (bindings && ts.isNamedImports(bindings))
            for (const binding of bindings.elements) visit(binding.name)
          return
        }
        if (node.parent === ast && ts.isExportDeclaration(node)) {
          if (node.moduleSpecifier) visit(node.moduleSpecifier)
          return
        }
        if (ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node))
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
        if (
          appPrefix &&
          ts.isShorthandPropertyAssignment(node) &&
          (referenceNames.has(node.name.text) || componentNames.has(node.name.text))
        ) {
          properties.push(node)
          if (node.objectAssignmentInitializer) visit(node.objectAssignmentInitializer)
          return
        }
        if (
          appPrefix &&
          importSpecifier &&
          ts.isStringLiteralLike(node) &&
          node.text.startsWith('~/')
        )
          pathImports.push(node)
        // References use property-name identifiers, not whole accesses or ordinary
        // strings. Loader primitives can be a direct variable-initializer callee.
        if (
          importTarget ||
          (ts.isIdentifier(node) &&
            (referenceNames.has(node.text) ||
              componentNames.has(node.text) ||
              (appPrefix && jsxTagReference(ts, node) === 'component'))) ||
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
        [...candidates.filter((node) => !ts.isIdentifier(node)), ...expressions, ...properties].map(
          (node) => ({
            start: node.getStart(ast),
            end: node.end,
            kind: ts.SyntaxKind[node.kind],
          }),
        ),
      )
      const nativeFor = (local: ts.Node): NativeNode => {
        const native = remoteNodes.get(
          nodeKey(local.getStart(ast), local.end, ts.SyntaxKind[local.kind]),
        )
        if (!native)
          throw new Error(
            `Unsupported native AST mapping: ${file}:${local.getStart(ast)} (${ts.SyntaxKind[local.kind]})`,
          )
        return native
      }
      const queries = candidates.map((local) =>
        ts.isIdentifier(local) ? { local } : { local, native: nativeFor(local) },
      )
      for (const property of properties)
        shorthand.push({ local: property.name, native: nativeFor(property) })
      localSpans.set(canonical(file), spans)
      nativeFiles.set(canonical(file), remote)
      nativeSpans.set(canonical(file), remoteNodes)
      const observed = canonical(semanticNames[index]!)
      if (observed !== canonical(file)) {
        localSpans.set(observed, spans)
        nativeFiles.set(observed, remote)
      }
      requests.push(queries)
    }

    const typeModules =
      baseline && !problems.length
        ? await jsxAugmentationUses(api, baseline, nativeProgram, localFiles.values(), allNames)
        : undefined

    const projectedCopies = new Map(
      [...(filePackageProof?.copies ?? [])].map(([original, copy]) => [
        canonical(copy),
        localFiles.get(canonical(original))!,
      ]),
    )
    const allFiles = allNames.map(
      (file) =>
        projectedCopies.get(canonical(file)) ??
        localFiles.get(canonical(file)) ??
        ({ fileName: file, kind: ts.SyntaxKind.SourceFile } as ts.SourceFile),
    )
    const fileMap = new Map(allFiles.map((file, index) => [canonical(allNames[index]!), file]))
    const symbols = new Map<string, NativeSymbol>()
    const aliases = new Map<string, NativeSymbol>()
    const locations = new Map<ts.Node, NativeSymbol | undefined>()
    const add = (symbol: NativeSymbol | undefined) => {
      if (symbol) symbols.set(keyOf(symbol), symbol)
      return symbol
    }
    graphTimer.start('symbols')
    const responses = await Promise.all(
      requests.map(async (entries, file) => {
        const identifiers = entries.filter((entry) => !entry.native)
        const nodes = entries.filter((entry) => entry.native)
        const [tokens, symbols] = await Promise.all([
          identifiers.length
            ? checker.getSymbolAtPosition(
                semanticNames[file]!,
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
      entries.forEach((entry, index) => locations.set(entry.local, add(response[index])))
    })
    await Promise.all(
      shorthand.map(async ({ local, native }) =>
        locations.set(local, add(await checker.getShorthandAssignmentValueSymbol(native))),
      ),
    )
    if (filePackageProof) {
      const projected = new Set(
        [...filePackageProof.copies].flatMap(([original, copy]) => [
          canonical(original),
          canonical(copy),
        ]),
      )
      const seenModules = new Set<string>()
      let opaque: NativeSymbol[] = []
      const inspect = (module: NativeSymbol) => {
        const key = keyOf(module)
        if (
          !seenModules.has(key) &&
          module.declarations.some(
            (declaration) =>
              (declaration.kind === SyntaxKind.SourceFile ||
                declaration.kind === SyntaxKind.ModuleDeclaration) &&
              !nativeFiles.has(canonical(declaration.path)),
          )
        ) {
          seenModules.add(key)
          opaque.push(module)
        }
      }
      for (const [node, symbol] of locations)
        if (symbol && ts.isStringLiteralLike(node)) inspect(symbol)
      while (opaque.length) {
        const modules = opaque
        opaque = []
        const blocked = await Promise.all(
          modules.map(async (module) => {
            const members = await checker.getExportsOfModule(module)
            const targets = await Promise.all(
              members.map((member) =>
                member.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(member) : member,
              ),
            )
            for (const target of targets) {
              const declaration = target.declarations.find(({ path }) =>
                projected.has(canonical(path)),
              )
              if (declaration)
                return `External module ${module.name} cannot supply package ancestry for ${relative(root, declaration.path)}`
              inspect(target)
            }
          }),
        )
        const problem = blocked.find((item) => item !== undefined)
        if (problem)
          return { program: undefined, problems: [...problems, problem], close, graphTimer }
      }
    }
    if (appPrefix && pathImports.length) {
      const measured = new Set(maintained.map((file) => canonical(resolve(root, file))))
      const bun = (globalThis as { Bun?: { resolveSync(name: string, from: string): string } }).Bun
      for (const specifier of pathImports) {
        const from = specifier.getSourceFile()
        const line = from.getLineAndCharacterOfPosition(specifier.getStart()).line + 1
        const declarations = locations.get(specifier)?.declarations ?? []
        const target =
          declarations.length === 1 && declarations[0]?.kind === SyntaxKind.SourceFile
            ? canonical(declarations[0].path)
            : undefined
        if (
          !canonical(from.fileName).startsWith(appPrefix) ||
          !target?.startsWith(appPrefix) ||
          !measured.has(target)
        ) {
          problems.push(
            `Rust checker unsupported: Use ${specifier.text} only for imports within the same maintained TSX configuration at ${relative(root, from.fileName)}:${line}`,
          )
          continue
        }
        const parent = specifier.parent
        if (
          (ts.isImportDeclaration(parent) && parent.importClause?.isTypeOnly) ||
          (ts.isExportDeclaration(parent) && parent.isTypeOnly)
        )
          continue
        let runtimeTarget: string | undefined
        try {
          runtimeTarget = bun?.resolveSync(specifier.text, dirname(from.fileName))
        } catch {
          // A runtime lookup failure cannot establish agreement with the native compiler.
        }
        if (!runtimeTarget || canonical(runtimeTarget) !== target)
          problems.push(
            `Rust checker unsupported: Bun and tsrs resolve ${specifier.text} differently at ${relative(root, from.fileName)}:${line}. Use a direct import of the maintained file`,
          )
      }
    }

    graphTimer.start('exports')
    const moduleExports = new Map<string, readonly NativeSymbol[]>()
    const importModules = new Map<string, NativeSymbol>()
    for (const specifier of importSpecifiers) {
      const symbol = locations.get(specifier)
      if (symbol) importModules.set(keyOf(symbol), symbol)
    }
    await Promise.all(
      [...importModules].map(async ([key, symbol]) => {
        const entries = await checker.getExportsOfModule(symbol)
        entries.forEach(add)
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
    const nativeTypes = remoteExpressions.length
      ? await checker.getTypeAtLocation(remoteExpressions)
      : []
    if (!Array.isArray(nativeTypes) || nativeTypes.length !== remoteExpressions.length)
      throw new Error(`Invalid native type batch: expected ${remoteExpressions.length} results`)
    const types = new Map<ts.Node, NativeType>()
    const typeSymbols = new Map<number, NativeSymbol | undefined>()
    const properties = new Map<string, NativeSymbol | undefined>()
    nativeTypes.forEach((type, index) => types.set(expressions[index], type))
    const uniqueTypes = new Map(nativeTypes.map((type) => [type.id, type]))
    await Promise.all(
      [...uniqueTypes.values()].map(async (type) => {
        typeSymbols.set(type.id, add(await type.getSymbol()))
      }),
    )
    const selections = new Map<string, { type: NativeType; name: string }>()
    nativeTypes.forEach((type, index) => {
      const symbol = typeSymbols.get(type.id)
      if (
        !symbol?.declarations.some(
          (declaration) =>
            declaration.kind === SyntaxKind.SourceFile &&
            !external.has(canonical(declaration.path)),
        )
      )
        return
      const selector = elements[index].argumentExpression
      if (ts.isStringLiteralLike(selector))
        selections.set(`${type.id}\0${selector.text}`, { type, name: selector.text })
    })
    await Promise.all(
      [...selections].map(async ([key, { type, name }]) => {
        properties.set(key, add(await checker.getPropertyOfType(type, name)))
      }),
    )

    graphTimer.start('aliases')
    await Promise.all(
      [...symbols.values()]
        .filter((symbol) => symbol.flags & SymbolFlags.Alias)
        .map(async (symbol) => {
          const target = add(await checker.getAliasedSymbol(symbol))
          if (target) aliases.set(keyOf(symbol), target)
        }),
    )

    graphTimer.start('declarations')
    const handleKey = (handle: NonNullable<NativeSymbol['valueDeclaration']>) =>
      `${handle.path}\0${handle.index}\0${handle.kind}`
    const resolvedDeclarations = new Map<string, ts.Declaration>()
    const resolveValues = async (candidates: (NativeSymbol | undefined)[]) => {
      const handles = new Map<string, NonNullable<NativeSymbol['valueDeclaration']>>()
      for (const symbol of candidates) {
        const handle = symbol?.valueDeclaration
        if (
          handle &&
          nativeFiles.has(canonical(handle.path)) &&
          (handle.kind === SyntaxKind.FunctionDeclaration ||
            handle.kind === SyntaxKind.VariableDeclaration) &&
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
    // Only the internal binding-loader adapter inspects value declarations.
    // Other graph references need symbol identity, not materialized AST nodes.
    const targetSymbols = importTargets.map((target) => locations.get(target))
    await resolveValues(targetSymbols)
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
    await resolveValues(primitives)
    const declarations = (handle: NativeSymbol['valueDeclaration']): ts.Declaration | undefined => {
      if (!handle) return undefined
      const file = canonical(handle.path)
      if (handle.kind === SyntaxKind.SourceFile)
        return fileMap.get(file) as unknown as ts.Declaration
      return resolvedDeclarations.get(handleKey(handle))
    }
    const views = new Map<string, SymbolView>()
    const symbolView = (symbol: NativeSymbol | undefined): ts.Symbol | undefined => {
      if (!symbol) return undefined
      const key = keyOf(symbol)
      let view = views.get(key)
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
        views.set(key, view)
      }
      return view as ts.Symbol
    }
    const typeViews = new Map<number, TypeView>()
    const typeView = (type: NativeType): ts.Type => {
      let view = typeViews.get(type.id)
      if (!view) {
        view = { getSymbol: () => symbolView(typeSymbols.get(type.id)) }
        typeViews.set(type.id, view)
      }
      return view as ts.Type
    }
    const viewSymbols = new Map<ts.Symbol, NativeSymbol>()
    symbols.forEach((symbol) => viewSymbols.set(symbolView(symbol)!, symbol))
    const viewTypes = new Map<ts.Type, NativeType>()
    nativeTypes.forEach((type) => viewTypes.set(typeView(type), type))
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
        return (moduleExports.get(keyOf(native)) ?? []).map((entry) => symbolView(entry)!)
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
        return symbolView(properties.get(`${native.id}\0${name}`))
      },
    }
    const program = {
      getSourceFile: (file: string) => localFiles.get(canonical(file)),
      getSourceFiles: () => (projectedCopies.size ? [...new Set(allFiles)] : allFiles),
      isSourceFileFromExternalLibrary: (file: ts.SourceFile) =>
        external.has(canonical(file.fileName)),
      isSourceFileDefaultLibrary: (file: ts.SourceFile) => libraries.has(canonical(file.fileName)),
      getTypeChecker: () => semantic,
    } as unknown as ts.Program
    graphTimer.start('rules')
    return {
      program,
      problems,
      close,
      graphTimer,
      typeModules,
      filePackages: filePackageProof?.receipt,
    }
  } catch (error) {
    await close().catch(() => {})
    throw error
  }
}
