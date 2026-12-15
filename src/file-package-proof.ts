import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultBunOptions } from './runtime-options.ts'

export type RuntimeImport = { from: string; specifier: string }
export type FilePackageProof = {
  files: [file: string, digest: string][]
  imports: [from: string, specifier: string, target: string][]
  scopes: [file: string, manifest: string, tsconfig: string | null, bunfig: string | null][]
}

const local = (value: unknown): value is string =>
  typeof value === 'string' &&
  !/[:\\\0]/.test(value) &&
  value.split('/').every((part) => part && part !== '.' && part !== '..')
const builtin = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:node|bun):[\w/.-]+$/.test(value)
const row = (value: unknown, length: number): value is unknown[] =>
  Array.isArray(value) && value.length === length

export function validFilePackageProof(value: unknown): value is FilePackageProof {
  const proof = value as Partial<FilePackageProof> | undefined
  return (
    Array.isArray(proof?.files) &&
    proof.files.length > 0 &&
    proof.files.every(
      (item) =>
        row(item, 2) &&
        local(item[0]) &&
        typeof item[1] === 'string' &&
        /^[a-f\d]{64}$/.test(item[1]),
    ) &&
    Array.isArray(proof.imports) &&
    proof.imports.length > 0 &&
    proof.imports.every(
      (item) =>
        row(item, 3) &&
        local(item[0]) &&
        typeof item[1] === 'string' &&
        (local(item[2]) || builtin(item[2])),
    ) &&
    Array.isArray(proof.scopes) &&
    proof.scopes.length > 0 &&
    proof.scopes.every(
      (item) =>
        row(item, 4) &&
        local(item[0]) &&
        local(item[1]) &&
        (item[2] === null || local(item[2])) &&
        (item[3] === null || local(item[3])),
    )
  )
}

export const packageDigest = (bytes: string | Buffer) =>
  createHash('sha256').update(bytes).digest('hex')

export const filePackageIdentity = (proof?: FilePackageProof) =>
  proof === undefined ? undefined : packageDigest(JSON.stringify(proof))

export const filePackageFingerprint = (fingerprint: string, identity?: string) =>
  identity === undefined
    ? fingerprint
    : packageDigest(`${fingerprint}\0file-packages-v1\0${identity}`)

export function packageBytes(file: string): Buffer {
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile() || realpathSync(file) !== file)
    throw new Error(`Local package input must be a regular file: ${file}`)
  return readFileSync(file)
}

export function nearestPackageInput(root: string, from: string, name: string) {
  for (
    let directory = dirname(from);
    directory === root || directory.startsWith(root + sep);
    directory = dirname(directory)
  ) {
    const file = resolve(directory, name)
    if (lstatSync(file, { throwIfNoEntry: false })) return file
  }
  return null
}

export const resolveRuntimeModule = ({ from, specifier }: RuntimeImport): string | null => {
  try {
    const bun = (
      globalThis as typeof globalThis & { Bun: { resolveSync(name: string, from: string): string } }
    ).Bun
    const target = bun.resolveSync(specifier, dirname(from))
    return isAbsolute(target) ? realpathSync(target) : target
  } catch {
    return null
  }
}

export function resolvedRuntimeImports(cwd: string, imports: RuntimeImport[]): (string | null)[] {
  const child = spawnSync(
    process.execPath,
    [
      '--eval',
      `
    import { realpathSync } from 'node:fs'
    import { dirname, isAbsolute } from 'node:path'
    const requests = await Bun.stdin.json()
    console.log(JSON.stringify(requests.map(({ from, specifier }) => {
      try {
        const path = Bun.resolveSync(specifier, dirname(from))
        return isAbsolute(path) ? realpathSync(path) : path
      } catch { return null }
    })))
  `,
    ],
    { cwd, input: JSON.stringify(imports), encoding: 'utf8' },
  )
  if (child.status === 0) {
    const targets: unknown = JSON.parse(child.stdout)
    if (
      Array.isArray(targets) &&
      targets.length === imports.length &&
      targets.every((target) => target === null || typeof target === 'string')
    )
      return targets
  }
  throw new Error('Bun could not establish the configured runtime import targets')
}

export function verifyFilePackageProof(root: string, proof: FilePackageProof): void {
  root = realpathSync(root)
  if (!validFilePackageProof(proof) || !defaultBunOptions(true))
    throw new Error('Local package evidence requires default Bun options and a valid proof')
  for (const [file, digest] of proof.files)
    if (packageDigest(packageBytes(resolve(root, file))) !== digest)
      throw new Error(`Local package input changed: ${file}. Refresh dependencies and rerun Bonsai`)
  for (const [file, ...scope] of proof.scopes) {
    const from = resolve(root, file)
    if (
      ['package.json', 'tsconfig.json', 'bunfig.toml'].some((name, index) => {
        const expected = scope[index]
        return nearestPackageInput(root, from, name) !== (expected ? resolve(root, expected) : null)
      })
    )
      throw new Error(`Local package scope changed for ${file}`)
  }
  for (const [file, specifier, target] of proof.imports)
    if (
      resolveRuntimeModule({ from: resolve(root, file), specifier }) !==
      (builtin(target) ? target : resolve(root, target))
    )
      throw new Error(`Bun now resolves ${specifier} differently from ${file}`)
}

/** Use a fresh loader because Bun memoizes resolutions in each process. */
export function recheckFilePackageProof(
  root: string,
  cwd: string,
  proof: FilePackageProof,
  signal?: AbortSignal,
) {
  return new Promise<void>((done, fail) => {
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL('./file-package-proof.ts', import.meta.url))],
      { cwd, signal, stdio: ['pipe', 'ignore', 'pipe'] },
    )
    let detail = ''
    child.stderr.on('data', (bytes: Buffer) => {
      detail = (detail + bytes.toString()).slice(0, 4096)
    })
    child.once('error', fail)
    child.once('close', (status) =>
      status === 0
        ? done()
        : fail(new Error(detail.trim() || 'Local package integrity check interrupted')),
    )
    child.stdin.on('error', fail)
    child.stdin.end(JSON.stringify({ root, proof }))
  })
}

if ((import.meta as ImportMeta & { main?: boolean }).main) {
  try {
    const { root, proof } = JSON.parse(readFileSync(0, 'utf8')) as {
      root: string
      proof: FilePackageProof
    }
    verifyFilePackageProof(root, proof)
  } catch (error) {
    console.error(String(error))
    process.exitCode = 1
  }
}
