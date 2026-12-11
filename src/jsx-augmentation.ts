import ts from 'typescript'
import type { API, Program, Snapshot } from 'tsrs/unstable/async'
import { isTsxFile } from './typescript-files.ts'

export type TypeModuleUses = Map<ts.ModuleDeclaration, ts.Identifier[]>

function packageAugmentation(node: ts.Statement): node is ts.ModuleDeclaration {
  return (
    ts.isModuleDeclaration(node) &&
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
): Promise<TypeModuleUses> {
  const uses: TypeModuleUses = new Map()
  const views: ts.SourceFile[] = []
  for (const file of files) {
    if (isTsxFile(file.fileName)) views.push(file)
    for (const statement of file.statements)
      if (packageAugmentation(statement)) uses.set(statement, [])
  }
  if (!uses.size) return uses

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
  return uses
}
