import { createRequire } from 'node:module'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, relative, resolve, sep } from 'node:path'
import type ts from 'typescript'

export type TypeScriptProjects = {
  projects: string[]
  runtime: string
  generatedDeclarations?: string[]
}
const require = createRequire(import.meta.url)

export function validateTypeScriptProjects(value: unknown): asserts value is TypeScriptProjects {
  const relativePath = (path: unknown): path is string =>
    typeof path === 'string' &&
    !path.includes('\\') &&
    !path.includes(':') &&
    !path.includes('\0') &&
    path.split('/').every((part) => part !== '' && part !== '.' && part !== '..')
  const configPath = (path: unknown): path is string => relativePath(path) && path.endsWith('.json')
  const config = value as Partial<TypeScriptProjects> | null
  if (
    !config ||
    !Array.isArray(config.projects) ||
    !config.projects.length ||
    !config.projects.every(configPath) ||
    new Set(config.projects).size !== config.projects.length ||
    !configPath(config.runtime) ||
    basename(config.runtime) !== 'tsconfig.json' ||
    !config.projects.includes(config.runtime)
  )
    throw new Error(
      'TypeScript projects require unique project-relative configs and a runtime tsconfig.json from that list',
    )
  const generated = config.generatedDeclarations
  if (generated !== undefined && (!Array.isArray(generated) || !generated.every(relativePath)))
    throw new Error(
      'TypeScript generatedDeclarations requires project-relative files or directories',
    )
}

export function configuredRuntime(root: string, config: TypeScriptProjects): string {
  return dirname(resolve(root, config.runtime))
}

/** Read the explicit local TypeScript input chain without opening compiler programs. */
export function projectCompilerInputs(
  root: string,
  config: TypeScriptProjects,
  sources: string[] = [],
  lockfiles: readonly string[] = [],
) {
  const physical = realpathSync(root)
  const compiler = require('typescript') as typeof ts
  const files = new Map<string, Buffer>()
  const pending = new Set<string>()
  const read = (file: string): Buffer => {
    if (
      !file.startsWith(physical + sep) ||
      !lstatSync(file, { throwIfNoEntry: false })?.isFile() ||
      realpathSync(file) !== file
    )
      throw new Error(
        `TypeScript project input must be a regular file inside the project: ${relative(physical, file)}`,
      )
    return readFileSync(file)
  }
  const visit = (file: string): void => {
    if (pending.has(file))
      throw new Error(`Circular TypeScript configuration: ${relative(physical, file)}`)
    if (files.has(file)) return
    const bytes = read(file)
    const text = bytes.toString('utf8')
    const parsed = compiler.parseConfigFileTextToJson(file, text)
    if (
      parsed.error ||
      !parsed.config ||
      typeof parsed.config !== 'object' ||
      Array.isArray(parsed.config)
    )
      throw new Error(`Invalid TypeScript configuration: ${relative(physical, file)}`)
    const unambiguous = (node: ts.Node): boolean => {
      if (compiler.isObjectLiteralExpression(node)) {
        const keys = new Set<string>()
        for (const property of node.properties) {
          if (
            !property.name ||
            !compiler.isStringLiteral(property.name) ||
            keys.has(property.name.text)
          )
            return false
          keys.add(property.name.text)
        }
      }
      return (
        compiler.forEachChild(node, (child) => (unambiguous(child) ? undefined : false)) ?? true
      )
    }
    if (!unambiguous(compiler.parseJsonText(file, text)))
      throw new Error(`Use distinct quoted keys in ${relative(physical, file)}`)
    const value = parsed.config
    const parents: unknown[] =
      value.extends === undefined
        ? []
        : Array.isArray(value.extends)
          ? value.extends
          : [value.extends]
    if (value.references !== undefined)
      throw new Error(
        `List TypeScript configurations directly in Bonsai: ${relative(physical, file)}`,
      )
    pending.add(file)
    for (const parent of parents) {
      if (typeof parent !== 'string' || !/^\.\.?\//.test(parent) || !parent.endsWith('.json'))
        throw new Error(
          `TypeScript configuration requires a relative JSON extends path: ${relative(physical, file)}`,
        )
      visit(resolve(dirname(file), parent))
    }
    pending.delete(file)
    files.set(file, bytes)
  }
  config.projects.forEach((file) => visit(resolve(physical, file)))

  const searched = new Set<string>()
  for (const source of [...sources, ...config.projects]) {
    let directory = dirname(resolve(physical, source))
    while (!searched.has(directory)) {
      searched.add(directory)
      for (const name of ['package.json', ...(directory === physical ? [] : lockfiles)]) {
        const file = resolve(directory, name)
        if (lstatSync(file, { throwIfNoEntry: false })) files.set(file, read(file))
      }
      if (directory === physical) break
      directory = dirname(directory)
    }
  }

  // The verifier runs from the selected directory. Refuse unreviewed loading options.
  for (let directory = configuredRuntime(physical, config); ; directory = dirname(directory)) {
    const file = resolve(directory, 'bunfig.toml')
    if (lstatSync(file, { throwIfNoEntry: false })) {
      const text = read(file)
      if (!/^\s*env\s*=\s*false\s*$/.test(text.toString('utf8')))
        throw new Error(`Unsupported Bun options in ${relative(physical, file)}`)
      files.set(file, text)
    }
    if (directory === physical) break
  }
  return files
}
