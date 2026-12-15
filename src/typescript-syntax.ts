import ts from 'typescript'

export const isStringNamedModule = (node: ts.Node): boolean =>
  ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name)

export function importBindingNames(clause: ts.ImportClause): ts.Identifier[] {
  const bindings = clause.namedBindings
  return [
    ...(clause.name ? [clause.name] : []),
    ...(bindings && ts.isNamespaceImport(bindings)
      ? [bindings.name]
      : (bindings?.elements.map((binding) => binding.name) ?? [])),
  ]
}

export function bindingIdentifiers(name: ts.BindingName): ts.Identifier[] {
  if (ts.isIdentifier(name)) return [name]
  return name.elements.flatMap((element) =>
    ts.isBindingElement(element) ? bindingIdentifiers(element.name) : [],
  )
}

/** Associate adjacent signatures only when the compiler gives them one function symbol. */
export function functionOverloads(ast: ts.SourceFile, checker: ts.TypeChecker) {
  const signatures = new Map<ts.Statement, ts.FunctionDeclaration[]>()
  const grouped = new Set<ts.Statement>()
  for (const [index, implementation] of ast.statements.entries()) {
    if (!ts.isFunctionDeclaration(implementation) || !implementation.name || !implementation.body)
      continue
    const members: ts.FunctionDeclaration[] = []
    for (let before = index - 1; before >= 0; before--) {
      const signature = ast.statements[before]!
      if (
        !ts.isFunctionDeclaration(signature) ||
        !signature.name ||
        signature.body ||
        signature.name.text !== implementation.name.text
      )
        break
      const symbol = checker.getSymbolAtLocation(implementation.name)
      if (!symbol || checker.getSymbolAtLocation(signature.name) !== symbol) break
      members.push(signature)
      grouped.add(signature)
    }
    if (members.length) signatures.set(implementation, members.reverse())
  }
  return { signatures, grouped }
}
