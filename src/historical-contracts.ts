import { relative, resolve, sep } from 'node:path'
import { compileContracts } from './contracts.ts'
import { collectDomainSteps, type DomainStepDefinition } from './domain-steps.ts'
import { excludedBy } from './exclusions.ts'
import { InventoryError } from './inventory.ts'
import type { Config, Contracts } from './model.ts'
import { isDeclarativeRegistry, registryScopeProblem } from './binding-registry.ts'

/** Project the exact Git tree to the inputs needed to compile its executable plan. */
export async function collectHistoricalContracts(
  root: string,
  config: Config,
  tree: string,
  readBlob: (file: string) => Promise<string>,
): Promise<Contracts> {
  const entries = new Map(
    tree
      .split('\0')
      .filter(Boolean)
      .map((entry) => [entry.slice(entry.indexOf('\t') + 1), entry.slice(0, 6)]),
  )
  const excluded = excludedBy(config.exclude ?? [])
  const children = new Map<string, string[]>()
  for (const file of entries.keys()) {
    const parent = file.slice(0, file.lastIndexOf('/') + 1)
    const siblings = children.get(parent)
    if (siblings) siblings.push(file)
    else children.set(parent, [file])
  }
  const files = new Set<string>()
  const walk = (file: string): void => {
    if (excluded(file)) return
    const mode = entries.get(file)
    if (!mode) throw new InventoryError(file)
    if (mode === '040000') {
      if (!excluded(file, true)) for (const child of children.get(file + '/') ?? []) walk(child)
    } else {
      if (mode !== '100644' && mode !== '100755')
        throw new Error(`Maintained path must be a regular file: ${file}`)
      if (file === config.bindings || file.endsWith('.feature')) files.add(file)
    }
  }
  for (const path of config.maintained) {
    const file = relative(root, resolve(root, path)).split(sep).join('/')
    if (!file || file === '..' || file.startsWith('../'))
      throw new Error(`Maintained path escapes root: ${path}`)
    walk(file)
  }
  const binding = config.bindings
  const outsideInventory = !files.has(binding)
  if (outsideInventory) {
    if (!/\.[cm]?ts$/.test(binding))
      throw new Error('Non-TypeScript bindings must be in maintained inventory')
    if (!['100644', '100755'].includes(entries.get(binding) ?? '') || excluded(binding))
      throw new Error(`Binding must be a regular, non-excluded project file: ${binding}`)
  }
  let definitions: DomainStepDefinition[] | undefined
  if (/\.[cm]?ts$/.test(binding)) {
    const ts = (await import('typescript')).default
    const source = ts.createSourceFile(
      binding,
      await readBlob(binding),
      ts.ScriptTarget.ES2023,
      true,
    )
    const diagnostics = (source as typeof source & { parseDiagnostics: readonly unknown[] })
      .parseDiagnostics
    if (diagnostics.length) throw new Error(`Invalid TypeScript syntax in ${binding}`)
    if (outsideInventory && !isDeclarativeRegistry(ts, source))
      throw new Error(registryScopeProblem)
    const steps = collectDomainSteps(ts, source, binding)
    if (steps.problems.length) throw new Error(steps.problems.join('\n'))
    definitions = steps.definitions
  } else if (!/\.(?:py|rs)$/.test(binding)) {
    throw new Error(`Unsupported historical binding type: ${binding}`)
  }
  const features = []
  for (const file of [...files].sort())
    if (file.endsWith('.feature')) features.push({ file, text: await readBlob(file) })
  return compileContracts(features, definitions)
}
