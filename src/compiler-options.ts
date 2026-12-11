import ts from 'typescript'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { defaultBunOptions } from './runtime-options.ts'
import { isTsxFile } from './typescript-files.ts'

export const sourceCompilerOptions: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2023,
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  allowImportingTsExtensions: true,
  noEmit: true,
  strict: true,
  skipLibCheck: true,
}

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

function hasAmbiguousConfigKeys(node: ts.Node): boolean {
  if (ts.isObjectLiteralExpression(node)) {
    const keys = new Set<string>()
    for (const property of node.properties) {
      if (!property.name || !ts.isStringLiteral(property.name) || keys.has(property.name.text))
        return true
      keys.add(property.name.text)
    }
  }
  return ts.forEachChild(node, hasAmbiguousConfigKeys) ?? false
}

function supportedTsxOption([key, value]: [string, unknown]): boolean {
  switch (key) {
    case 'noEmit':
    case 'strict':
    case 'skipLibCheck':
    case 'allowArbitraryExtensions':
    case 'esModuleInterop':
      return value === true
    case 'strictFunctionTypes':
      return value === false
    case 'lib':
      return (
        Array.isArray(value) && value.length === 2 && value[0] === 'dom' && value[1] === 'esnext'
      )
    case 'types':
      return Array.isArray(value) && value.length === 1 && value[0] === 'bun'
    default:
      return ['jsx', 'target', 'module', 'moduleResolution', 'allowImportingTsExtensions'].includes(
        key,
      )
  }
}

/** Prove one config for the explicit TSX program before handing its contents to tsrs. */
export function tsxCompilerConfig(
  root: string,
  scripts: string[],
  maintained: string[],
  cwd: string,
  defaultRuntime: boolean,
): { file: string; json: Record<string, unknown> } | { problem: string } | undefined {
  const view = scripts.find(isTsxFile)
  if (!view) return undefined
  const unsupported = (message: string) => ({ problem: `Rust checker unsupported: ${message}` })
  const owners = new Map<string, string | undefined>()
  const directories = new Set<string>()
  const owner = (directory: string): string | undefined => {
    if (owners.has(directory)) return owners.get(directory)
    directories.add(directory)
    const config = resolve(directory, 'tsconfig.json')
    const parent = dirname(directory)
    const selected = lstatSync(config, { throwIfNoEntry: false })
      ? config
      : parent === directory
        ? undefined
        : owner(parent)
    owners.set(directory, selected)
    return selected
  }
  const file = owner(dirname(resolve(root, view)))
  const location = file && relative(root, file).replaceAll('\\', '/')
  if (!file || !location || !maintained.includes(location))
    return unsupported(`Add the nearest tsconfig.json for ${view} to maintained inventory`)
  if (!lstatSync(file).isFile() || realpathSync(file) !== file)
    return unsupported(`TSX compiler configuration ${location} must be a regular maintained file`)

  for (const script of scripts) {
    const selected = owner(dirname(resolve(root, script)))
    if (selected !== file && (selected !== undefined || isTsxFile(script)))
      return unsupported(
        `Conflicting compiler configuration for ${script}. Use one standalone TSX tsconfig.json`,
      )
  }
  // Bunfig can change loading independently of which tsconfig owns a file.
  const checked = new Set<string>()
  for (const start of [root, cwd, process.cwd(), ...directories]) {
    for (let directory = start; !checked.has(directory); directory = dirname(directory)) {
      checked.add(directory)
      const bunfig = resolve(directory, 'bunfig.toml')
      const stat = lstatSync(bunfig, { throwIfNoEntry: false })
      if (
        stat &&
        (!maintained.includes(relative(root, bunfig).replaceAll('\\', '/')) ||
          !stat.isFile() ||
          realpathSync(bunfig) !== bunfig ||
          !/^[ \t\r\n]*env[ \t]*=[ \t]*false[ \t\r\n]*$/.test(readFileSync(bunfig, 'utf8')))
      )
        return unsupported(
          `TSX analysis requires default Bun settings or a maintained bunfig.toml containing only env = false. Check ${bunfig}`,
        )
    }
  }
  if (!defaultRuntime || !defaultBunOptions(true))
    return unsupported('TSX analysis needs default Bun settings. Rerun without runtime overrides')

  const text = readFileSync(file, 'utf8')
  const parsed = ts.parseConfigFileTextToJson(file, text)
  const json: unknown = parsed.config
  if (
    parsed.error ||
    !object(json) ||
    !object(json.compilerOptions) ||
    Object.keys(json).some(
      (key) => !['compilerOptions', 'files', 'include', 'exclude', 'typeAcquisition'].includes(key),
    ) ||
    (json.typeAcquisition !== undefined &&
      (!object(json.typeAcquisition) ||
        Object.keys(json.typeAcquisition).length !== 1 ||
        typeof json.typeAcquisition.enable !== 'boolean'))
  )
    return unsupported(
      `Unsupported TSX configuration in ${location}. Use a standalone tsconfig.json`,
    )
  if (hasAmbiguousConfigKeys(ts.parseJsonText(file, text)))
    return unsupported(`Use unique, quoted configuration keys in ${location}`)

  const { paths, ...options } = json.compilerOptions
  if (
    !object(paths) ||
    Object.keys(paths).length !== 1 ||
    !Array.isArray(paths['~/*']) ||
    paths['~/*'].length !== 1 ||
    paths['~/*'][0] !== './*' ||
    !Object.entries(options).every(supportedTsxOption)
  )
    return unsupported(
      `Unsupported compiler options in ${location}. Use react-jsx, ESNext, Bundler, and ~/* mapped to ./*`,
    )
  return { file, json }
}
