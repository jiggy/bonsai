import type TypeScript from 'typescript'

export function hasAmbiguousJsonKeys(ts: typeof TypeScript, node: TypeScript.Node): boolean {
  if (ts.isObjectLiteralExpression(node)) {
    const keys = new Set<string>()
    for (const property of node.properties) {
      if (!property.name || !ts.isStringLiteral(property.name) || keys.has(property.name.text))
        return true
      keys.add(property.name.text)
    }
  }
  return ts.forEachChild(node, (child) => hasAmbiguousJsonKeys(ts, child)) ?? false
}

export function bindingIdentifiers(
  ts: typeof TypeScript,
  name: TypeScript.BindingName,
): TypeScript.Identifier[] {
  if (ts.isIdentifier(name)) return [name]
  return name.elements.flatMap((element) =>
    ts.isBindingElement(element) ? bindingIdentifiers(ts, element.name) : [],
  )
}

export function jsxTagReference(
  ts: typeof TypeScript,
  name: TypeScript.Identifier,
): 'component' | 'intrinsic' | undefined {
  const member = ts.isPropertyAccessExpression(name.parent) && name.parent.name === name
  const tag = member ? name.parent : name
  if (!ts.isJsxOpeningLikeElement(tag.parent) || tag.parent.tagName !== tag) return undefined
  return !member && /^[a-z]|-/.test(name.text) ? 'intrinsic' : 'component'
}
