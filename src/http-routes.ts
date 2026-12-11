import type TypeScript from 'typescript'
import { dirname, resolve } from 'node:path'
import type { Component, Source } from './model.ts'

export type HttpRoutes = { root: string; suffix: string; actions: string[] }

const actionPattern = /^([A-Z]+) (\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+)$/

export function validateHttpRoutes(value: HttpRoutes | undefined, bindings: string): void {
  if (value === undefined) return
  if (!/\.[cm]?ts$/.test(bindings)) throw new Error('httpRoutes requires TypeScript bindings')
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => key !== 'root' && key !== 'suffix' && key !== 'actions') ||
    typeof value.root !== 'string' ||
    !/^[A-Za-z0-9_][\w.-]*(?:\/[A-Za-z0-9_][\w.-]*)*$/.test(value.root) ||
    typeof value.suffix !== 'string' ||
    !/^(?:[+._-][\w-]+)?\.ts$/.test(value.suffix) ||
    value.suffix === '.d.ts' ||
    !Array.isArray(value.actions) ||
    !value.actions.length ||
    !value.actions.every((action) => typeof action === 'string' && actionPattern.test(action)) ||
    new Set(value.actions).size !== value.actions.length
  )
    throw new Error(
      'Set httpRoutes.root to a project-relative directory, httpRoutes.suffix to a .ts suffix, and httpRoutes.actions to unique literal routes such as POST /orders',
    )
}

function functionBody(ts: typeof TypeScript, declaration: TypeScript.Node | undefined) {
  if (!declaration) return undefined
  if (ts.isFunctionDeclaration(declaration)) return declaration.body
  if (
    ts.isVariableDeclaration(declaration) &&
    ts.isVariableDeclarationList(declaration.parent) &&
    !!(declaration.parent.flags & ts.NodeFlags.Const) &&
    declaration.initializer &&
    (ts.isArrowFunction(declaration.initializer) ||
      ts.isFunctionExpression(declaration.initializer))
  )
    return declaration.initializer.body
}

function namedMethodCount(ts: typeof TypeScript, route: TypeScript.SourceFile, method: string) {
  let count = 0
  for (const statement of route.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (
        !statement.isTypeOnly &&
        !statement.attributes &&
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause)
      )
        count += statement.exportClause.elements.filter(
          (entry) => !entry.isTypeOnly && entry.name.text === method,
        ).length
      continue
    }
    if (
      (!ts.isFunctionDeclaration(statement) && !ts.isVariableStatement(statement)) ||
      !statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ||
      statement.modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword)
    )
      continue
    const declarations = ts.isFunctionDeclaration(statement)
      ? [statement]
      : statement.declarationList.declarations
    count += declarations.filter(
      ({ name }) => name && ts.isIdentifier(name) && name.text === method,
    ).length
  }
  return count
}

/** Validate the existing action root and its real call before giving it route ancestry. */
export function checkHttpRoutes(
  ts: typeof TypeScript,
  root: string,
  config: HttpRoutes,
  source: Source,
  program: TypeScript.Program,
  nodes: ReadonlyMap<TypeScript.Node, Component>,
  symbols: ReadonlyMap<TypeScript.Symbol, Component>,
) {
  const checker = program.getTypeChecker()
  const declarations = new Map([...nodes].map(([node, component]) => [component.id, node]))
  const maintained = new Set(
    source.files.filter(({ kind }) => kind === 'production').map(({ file }) => file),
  )
  const check = (action: string, method: string, file: string): string | undefined => {
    const route = maintained.has(file) ? program.getSourceFile(resolve(root, file)) : undefined
    if (!route) return `Include the expected route file ${file} in maintained production source`
    const exports = namedMethodCount(ts, route, method)
    if (exports !== 1)
      return exports
        ? `Keep one named ${method} export in ${file}`
        : `Export ${method} by name from ${file}`

    const bridge = declarations.get(source.actions[action])
    const body = functionBody(ts, bridge)
    if (!bridge || !body || !ts.isBlock(body))
      return 'Register a maintained action function with a block body'
    const imports = new Set<TypeScript.Symbol>()
    for (const statement of bridge.getSourceFile().statements) {
      if (
        !ts.isImportDeclaration(statement) ||
        statement.attributes ||
        !ts.isStringLiteral(statement.moduleSpecifier) ||
        !/^\.\.?\//.test(statement.moduleSpecifier.text) ||
        resolve(dirname(statement.getSourceFile().fileName), statement.moduleSpecifier.text) !==
          route.fileName ||
        !checker.getSymbolAtLocation(statement.moduleSpecifier)?.declarations?.includes(route) ||
        statement.importClause?.isTypeOnly
      )
        continue
      const bindings = statement.importClause?.namedBindings
      if (!bindings || !ts.isNamedImports(bindings)) continue
      for (const binding of bindings.elements) {
        if (binding.isTypeOnly || (binding.propertyName ?? binding.name).text !== method) continue
        const symbol = checker.getSymbolAtLocation(binding.name)
        if (!symbol || !(symbol.flags & ts.SymbolFlags.Alias)) continue
        const target = symbols.get(checker.getAliasedSymbol(symbol))
        if (target?.kind === 'production' && functionBody(ts, declarations.get(target.id)))
          imports.add(symbol)
      }
    }
    if (!imports.size) return `Import the maintained ${method} function directly from ${file}`

    let calls = 0
    for (const statement of body.statements) {
      if (
        !ts.isVariableStatement(statement) ||
        !(statement.declarationList.flags & ts.NodeFlags.Const)
      )
        continue
      for (const { initializer } of statement.declarationList.declarations) {
        if (!initializer || !ts.isAwaitExpression(initializer)) continue
        const call = initializer.expression
        if (
          !ts.isCallExpression(call) ||
          call.questionDotToken ||
          !ts.isIdentifier(call.expression)
        )
          continue
        const symbol = checker.getSymbolAtLocation(call.expression)
        if (symbol && imports.has(symbol)) calls++
      }
    }
    if (calls !== 1)
      return `Await exactly one call to ${method} from ${file} in a direct const assignment in the action function`
  }

  for (const action of config.actions) {
    const [, method, path] = actionPattern.exec(action)!
    const file = config.root + path + config.suffix
    const problem = check(action, method, file)
    if (problem) {
      delete source.actions[action]
      source.problems.push(`Can't connect HTTP route ${action}. ${problem}`)
    }
  }
}
