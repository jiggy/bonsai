import type TypeScript from 'typescript'

/** Outside the budget, a binding may declare connections to handlers and nothing else. */
export function isDeclarativeRegistry(ts: typeof TypeScript, source: TypeScript.SourceFile) {
  let hasRegistry = false
  for (const statement of source.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      statement.importClause &&
      !statement.attributes &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      /^\.\.?\//.test(statement.moduleSpecifier.text)
    )
      continue
    if (
      hasRegistry ||
      !ts.isVariableStatement(statement) ||
      !statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ||
      !(statement.declarationList.flags & ts.NodeFlags.Const) ||
      statement.declarationList.declarations.length !== 1
    )
      return false
    const declaration = statement.declarationList.declarations[0]!
    if (
      !ts.isIdentifier(declaration.name) ||
      declaration.name.text !== 'actions' ||
      declaration.type ||
      !declaration.initializer ||
      !ts.isObjectLiteralExpression(declaration.initializer) ||
      !declaration.initializer.properties.every(
        (property) =>
          ts.isPropertyAssignment(property) &&
          (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
          ts.isIdentifier(property.initializer),
      )
    )
      return false
    hasRegistry = true
  }
  return hasRegistry
}

export const registryScopeProblem =
  'Bindings outside maintained inventory must contain only local imports and a literal actions registry. Add bindings with other code to maintained inventory.'
