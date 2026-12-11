import ts from 'typescript'
import type { API, Program, Snapshot } from 'tsrs/unstable/async'
import { isTsxFile } from './typescript-files.ts'

export type TypeModuleUses = Map<ts.ModuleDeclaration, ts.Identifier[]>

function passiveAssetSuffix(statement: ts.ModuleDeclaration): string | undefined {
  if (
    !ts.isStringLiteral(statement.name) ||
    !/^\*(?:\.[\w.-]+|\?[\w-]+)$/.test(statement.name.text) ||
    !statement.getSourceFile().isDeclarationFile ||
    ts.isExternalModule(statement.getSourceFile()) ||
    statement.modifiers?.length !== 1 ||
    statement.modifiers[0]?.kind !== ts.SyntaxKind.DeclareKeyword ||
    !statement.body ||
    !ts.isModuleBlock(statement.body) ||
    statement.body.statements.length !== 2
  )
    return
  const [values, exported] = statement.body.statements
  if (
    !values ||
    !ts.isVariableStatement(values) ||
    !(values.declarationList.flags & ts.NodeFlags.Const) ||
    values.declarationList.declarations.length !== 1 ||
    !exported ||
    !ts.isExportAssignment(exported) ||
    exported.isExportEquals ||
    !ts.isIdentifier(exported.expression)
  )
    return
  const value = values.declarationList.declarations[0]!
  if (
    ts.isIdentifier(value.name) &&
    value.name.text === exported.expression.text &&
    value.type?.kind === ts.SyntaxKind.StringKeyword &&
    !value.initializer
  )
    return statement.name.text.slice(1)
}

/** Leave any declaration with a possible module consumer outside the supported slice. */
async function unusedAssetSuffixes(
  program: Program,
  files: readonly string[],
  suffixes: Set<string>,
): Promise<Set<string>> {
  for (let start = 0; start < files.length && suffixes.size; start += 32) {
    const sources = await Promise.all(
      files.slice(start, start + 32).map((file) => program.getSourceFile(file)),
    )
    for (const source of sources) {
      if (!source) return new Set()
      const specifiers: string[] = []
      for (const entry of [...source.imports, ...source.moduleAugmentations]) {
        if (!('text' in entry) || typeof entry.text !== 'string') return new Set()
        specifiers.push(entry.text)
      }
      if (/\brequire\b/.test(source.text))
        for (const imported of ts.preProcessFile(source.text, true, true).importedFiles)
          specifiers.push(imported.fileName)
      for (const suffix of suffixes)
        if (specifiers.some((specifier) => specifier.endsWith(suffix))) suffixes.delete(suffix)
    }
  }
  return suffixes
}

function packageAugmentation(node: ts.ModuleDeclaration): boolean {
  return (
    ts.isStringLiteral(node.name) &&
    /^(?:@[\w.-]+\/)?[\w][\w.-]*(?:\/[\w][\w.-]*)*$/.test(node.name.text) &&
    ts.isExternalModule(node.getSourceFile()) &&
    node.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.DeclareKeyword) === true &&
    node.body !== undefined &&
    ts.isModuleBlock(node.body) &&
    node.body.statements.every(ts.isInterfaceDeclaration)
  )
}

/** Prove compiler-only dependencies by isolating one declaration in a native snapshot. */
export async function jsxAugmentationUses(
  api: API,
  baseline: Snapshot,
  program: Program,
  files: Iterable<ts.SourceFile>,
  programFiles: readonly string[],
): Promise<TypeModuleUses> {
  const uses: TypeModuleUses = new Map()
  const assets = new Map<ts.ModuleDeclaration, string>()
  const views: ts.SourceFile[] = []
  for (const file of files) {
    if (isTsxFile(file.fileName)) views.push(file)
    for (const statement of file.statements) {
      if (!ts.isModuleDeclaration(statement)) continue
      if (packageAugmentation(statement)) uses.set(statement, [])
      else {
        const suffix = passiveAssetSuffix(statement)
        if (suffix) assets.set(statement, suffix)
      }
    }
  }
  if (!uses.size && !assets.size) return uses
  const spans = new Map<string, Map<number, ts.Identifier>>()
  const viewPaths = views.map(({ fileName }) => fileName)
  for (const file of views) {
    const sites = new Map<number, ts.Identifier>()
    const visit = (node: ts.Node) => {
      if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name))
        sites.set(node.name.getStart(file), node.name)
      ts.forEachChild(node, visit)
    }
    visit(file)
    if (sites.size) spans.set(file.fileName, sites)
  }
  for (const [declaration, sites] of uses) {
    const file = declaration.getSourceFile()
    const start = declaration.getStart(file)
    const end = declaration.end
    const masked =
      file.text.slice(0, start) +
      file.text.slice(start, end).replace(/[^\r\n]/g, ' ') +
      file.text.slice(end)
    await api.runWithTemporaryFileUpdate(baseline, file.fileName, masked, async (alternate) => {
      const changed = alternate.getProgram(program.id)
      if (!changed || (await changed.getSourceFile(file.fileName))?.text !== masked)
        throw new Error('Native augmentation probe could not verify its compiler snapshot')
      const verifiedSites = new Set<ts.SourceFile>()
      for (const diagnostic of await changed.getSemanticDiagnostics(viewPaths)) {
        if (diagnostic.code !== 2322 || diagnostic.pos === undefined) continue
        const site = spans.get(diagnostic.fileName ?? '')?.get(diagnostic.pos)
        if (!site || site.end !== diagnostic.end) continue
        const view = site.getSourceFile()
        if (!verifiedSites.has(view)) {
          if ((await changed.getSourceFile(view.fileName))?.text !== view.text)
            throw new Error('JSX source changed during the native augmentation probe')
          verifiedSites.add(view)
        }
        sites.push(site)
      }
    })
  }
  if (assets.size) {
    const unused = await unusedAssetSuffixes(program, programFiles, new Set(assets.values()))
    for (const [declaration, suffix] of assets) if (unused.has(suffix)) uses.set(declaration, [])
  }
  return uses
}
