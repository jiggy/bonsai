import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultBunOptions } from './runtime-options.ts'

type ModuleScope = {
  file: string
  manifest: string
  tsconfig: string | null
  bunfig: string | null
}

export type FilePackageReceipt = {
  schema: 'file-packages-v1'
  manifest: string
  files: { file: string; digest: string }[]
  imports: { from: string; specifier: string; to: string }[]
  scopes: ModuleScope[]
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const local = (value: unknown): value is string =>
  typeof value === 'string' &&
  !/[:\\\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every((part) => part && part !== '.' && part !== '..')

export function validFilePackageReceipt(value: unknown): value is FilePackageReceipt {
  if (
    !record(value) ||
    value.schema !== 'file-packages-v1' ||
    Object.keys(value).length !== 5 ||
    !local(value.manifest) ||
    !/(?:^|\/)package\.json$/.test(value.manifest) ||
    !Array.isArray(value.files) ||
    !value.files.every(
      (row) =>
        record(row) &&
        Object.keys(row).length === 2 &&
        local(row.file) &&
        typeof row.digest === 'string' &&
        /^[\da-f]{64}$/.test(row.digest),
    )
  )
    return false
  const files = new Set(value.files.map((row) => row.file))
  const input = (file: unknown) => local(file) && files.has(file)
  return (
    files.size === value.files.length &&
    files.has(value.manifest.replace(/package\.json$/, 'bun.lock')) &&
    files.has(value.manifest) &&
    Array.isArray(value.imports) &&
    value.imports.length > 0 &&
    value.imports.every(
      (row) =>
        record(row) &&
        Object.keys(row).length === 3 &&
        input(row.from) &&
        local(row.to) &&
        typeof row.specifier === 'string' &&
        row.specifier.length > 0,
    ) &&
    Array.isArray(value.scopes) &&
    value.scopes.length > 0 &&
    value.scopes.every(
      (row) =>
        record(row) &&
        Object.keys(row).length === 4 &&
        input(row.file) &&
        input(row.manifest) &&
        (row.tsconfig === null || input(row.tsconfig)) &&
        (row.bunfig === null || input(row.bunfig)),
    )
  )
}

export const packageDigest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

export function packageBytes(file: string): Buffer {
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile() || realpathSync(file) !== file)
    throw new Error(`Expected a regular local package input at ${file}`)
  return readFileSync(file)
}

export function nearestPackageInput(file: string, name: string): string | undefined {
  for (let directory = dirname(file); ; directory = dirname(directory)) {
    const candidate = resolve(directory, name)
    if (lstatSync(candidate, { throwIfNoEntry: false })) return candidate
    if (dirname(directory) === directory) return undefined
  }
}

export function packagePath(root: string, file: string) {
  return relative(root, file).split(sep).join('/')
}

const bun = (
  globalThis as {
    Bun?: { resolveSync(name: string, from: string): string }
  }
).Bun

export function resolvePackageImport(from: string, specifier: string): string | undefined {
  try {
    return bun?.resolveSync(specifier, dirname(from))
  } catch {
    return undefined
  }
}

/** Recheck the compiler's recorded paths in the current Bun loading context. */
export function verifyFilePackageReceipt(root: string, receipt: FilePackageReceipt): void {
  if (!validFilePackageReceipt(receipt) || !defaultBunOptions(true))
    throw new Error(
      'Local package verification needs a valid source receipt and default Bun settings',
    )
  root = realpathSync(root)
  for (const { file, digest } of receipt.files)
    if (packageDigest(packageBytes(resolve(root, file))) !== digest)
      throw new Error(
        `Local package input changed at ${file}. Refresh the installation and rerun the check`,
      )
  for (const { file, manifest, tsconfig, bunfig } of receipt.scopes) {
    const from = resolve(root, file)
    if (
      nearestPackageInput(from, 'package.json') !== resolve(root, manifest) ||
      nearestPackageInput(from, 'tsconfig.json') !==
        (tsconfig ? resolve(root, tsconfig) : undefined) ||
      nearestPackageInput(from, 'bunfig.toml') !== (bunfig ? resolve(root, bunfig) : undefined)
    )
      throw new Error(`Local package configuration changed for ${file}. Rerun the check`)
  }
  for (const { from, specifier, to } of receipt.imports)
    if (resolvePackageImport(resolve(root, from), specifier) !== resolve(root, to))
      throw new Error(
        `Bun now resolves ${specifier} differently from ${from}. Refresh the installation and rerun the check`,
      )
}

export function packageFingerprint(fingerprint: string, receipt?: FilePackageReceipt): string {
  return receipt
    ? createHash('sha256')
        .update(fingerprint)
        .update('\0')
        .update(JSON.stringify(receipt))
        .digest('hex')
    : fingerprint
}

/** Bun caches package lookups in a process, including missing shadow directories. */
export function recaptureFilePackageReceipt(
  root: string,
  receipt: FilePackageReceipt,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((done, reject) => {
    const child = execFile(
      process.execPath,
      [fileURLToPath(new URL('./file-package-receipt.ts', import.meta.url))],
      { signal },
      (error, output) => {
        if (error) reject(new Error(output.trim() || 'Local package integrity check interrupted'))
        else done()
      },
    )
    child.stdin!.on('error', reject)
    child.stdin!.end(JSON.stringify({ root, receipt }))
  })
}

if ((import.meta as ImportMeta & { main?: boolean }).main) {
  try {
    const { root, receipt } = JSON.parse(readFileSync(0, 'utf8')) as {
      root: string
      receipt: FilePackageReceipt
    }
    verifyFilePackageReceipt(root, receipt)
  } catch (error) {
    process.stdout.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}
