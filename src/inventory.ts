import { readFileSync, readdirSync, lstatSync, realpathSync } from 'node:fs'
import { resolve, relative, sep } from 'node:path'
import { createHash } from 'node:crypto'
import type { Config } from './model.ts'
import { excludedBy } from './exclusions.ts'

export class InventoryError extends Error {
  constructor(path: string) {
    super(`Maintained path does not exist: ${path}`)
    this.name = 'InventoryError'
  }
}

export function inventory(root: string, paths: string[], exclude: string[] = []): string[] {
  const found = new Set<string>()
  const excluded = excludedBy(exclude)
  // Resolve the owned root once for this synchronous inventory. Every child
  // still receives its own lstat and canonical-path check before fingerprinting.
  const absoluteRoot = resolve(root)
  const physicalRoot = realpathSync(absoluteRoot) + sep
  const ownedRoot = absoluteRoot + sep
  const walk = (path: string): void => {
    const absolute = resolve(absoluteRoot, path)
    if (!absolute.startsWith(ownedRoot)) throw new Error(`Maintained path escapes root: ${path}`)
    const local = relative(root, absolute).split(sep).join('/')
    if (excluded(local)) return
    let stat
    try {
      stat = lstatSync(absolute)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'ENOENT' || code === 'ENOTDIR') throw new InventoryError(local)
      throw error
    }
    if (stat.isDirectory() && excluded(local, true)) return
    if (!realpathSync(absolute).startsWith(physicalRoot))
      throw new Error(`Maintained path escapes root: ${path}`)
    if (stat.isSymbolicLink()) throw new Error(`Symlinks are unsupported: ${path}`)
    if (stat.isDirectory()) {
      for (const name of readdirSync(absolute).sort()) walk(relative(root, resolve(absolute, name)))
    } else if (stat.isFile()) found.add(relative(root, absolute).split(sep).join('/'))
  }
  paths.forEach(walk)
  if (realpathSync(absoluteRoot) + sep !== physicalRoot)
    throw new Error('Maintained root changed during inventory')
  return [...found].sort()
}

/** The binding is an explicit verification input, even when it carries no retained cost. */
export function withBinding(files: string[], binding: string): string[] {
  return files.includes(binding) ? files : [...files, binding].sort()
}

export type MarkdownFingerprint = {
  digest: string
  format: 'executable' | 'passive' | 'text' | 'unclassified'
}

// Version changes to eligibility or Markdown format facts. Keep readers for saved versions.
export const retainedClassification = 'retained-roles-v2' as const

function markdownFingerprint(bytes: Buffer, mode: number): MarkdownFingerprint {
  const digest = createHash('sha256').update(bytes).digest('hex')
  if ((mode & 0o111) !== 0 || /^\uFEFF?#!/.test(bytes.toString('utf8', 0, 5)))
    return { digest, format: 'executable' }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    if (!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)) {
      const passive =
        /^(?:[ \t]*\r?\n)* {0,3}#{1,6}[ \t]+[^\s#]/.test(text) &&
        !/<(?:!|\/?[a-z][a-z0-9:-]*(?:[ \t\r\n]|\/?>))|\bjavascript\s*:/i.test(text)
      return { digest, format: passive ? 'passive' : 'text' }
    }
  } catch {
    // Undecodable bytes cannot prove a passive text format.
  }
  return { digest, format: 'unclassified' }
}

export function fingerprint(
  root: string,
  files: string[],
  config: Config,
  markdown?: Map<string, MarkdownFingerprint>,
): string {
  const inputs = withBinding(files, config.bindings)
  if (inputs !== files) {
    if (!/\.[cm]?ts$/.test(config.bindings))
      throw new Error('Non-TypeScript bindings must be in maintained inventory')
    if (!inventory(root, [config.bindings], config.exclude).includes(config.bindings))
      throw new Error(`Binding must be a regular, non-excluded project file: ${config.bindings}`)
  }
  const hash = createHash('sha256').update('bonsai-snapshot-v2\0').update(JSON.stringify(config))
  const protectedRoles = config.policy.retainedCost?.model === 'weighted-v2'
  if (protectedRoles) hash.update('\0retained-classification\0' + retainedClassification)
  for (const file of inputs) {
    const absolute = resolve(root, file)
    const bytes = readFileSync(absolute)
    hash.update('\0' + file + '\0').update(bytes)
    if ((markdown || protectedRoles) && /\.md$/i.test(file)) {
      const stat = lstatSync(absolute)
      if (!stat.isFile()) throw new Error(`Markdown must be a regular file: ${file}`)
      const observed = markdownFingerprint(bytes, stat.mode)
      markdown?.set(file, observed)
      if (protectedRoles) hash.update('\0retained-markdown\0' + observed.format)
    }
  }
  // Dependency resolution inputs remain evidence inputs even when not retained inventory.
  for (const file of [
    'bun.lock',
    'bun.lockb',
    'package-lock.json',
    'npm-shrinkwrap.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    ...(config.bindings.endsWith('.py')
      ? ['uv.lock', 'poetry.lock', 'Pipfile.lock', 'pylock.toml']
      : []),
  ]) {
    const absolute = resolve(root, file)
    let stat
    try {
      stat = lstatSync(absolute)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      hash.update('\0lockfile\0' + file + '\0absent')
      continue
    }
    if (!stat.isFile() || stat.isSymbolicLink())
      throw new Error(`Lockfile must be a regular file: ${file}`)
    hash.update('\0lockfile\0' + file + '\0present\0').update(readFileSync(absolute))
  }
  return hash.digest('hex')
}
