import { realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import type { Program } from 'tsrs/unstable/async'
import { isTypeScriptFile, isTsxFile } from './typescript-files.ts'
import {
  nearestPackageInput,
  packageBytes,
  packageDigest,
  resolvedRuntimeImports,
  type FilePackageProof,
  type RuntimeImport,
} from './file-package-proof.ts'

type ResolvedImport = { specifier: string; to?: string; runtime: boolean }
export type PackageModule = { ast: ts.SourceFile; imports: ResolvedImport[] }
export type PackageEntry = {
  from: string
  specifier: string
  to?: string
  directory: string
  program: Program
}

const inside = (parent: string, file: string) => file.startsWith(parent + sep)

/** Use the native view and live Bun loader to qualify the copied source before projecting symbols. */
export async function proveFilePackages(
  root: string,
  cwd: string,
  measured: ReadonlySet<string>,
  owners: ReadonlyMap<string, Program>,
  entries: PackageEntry[],
  module: (program: Program, file: string) => Promise<PackageModule>,
  jsxRuntime: string,
  localDependency: (from: string, specifier: string) => string | null | undefined,
) {
  const bytes = new Map<string, Buffer>()
  const copies = new Map<string, string>()
  const scopes = new Map<string, FilePackageProof['scopes'][number]>()
  const requests: (RuntimeImport & { expected?: string; matching?: number })[] = []
  const visited = new Map<Program, Set<string>>()
  const path = (file: string) => {
    if (!inside(root, file)) throw new Error(`Local package input is outside the project: ${file}`)
    return relative(root, file).split(sep).join('/')
  }
  const capture = (original: string, installed: string) => {
    const authoredPath = path(original)
    path(installed)
    if (!measured.has(original) || measured.has(installed))
      throw new Error(`Local package copy needs a maintained source: ${authoredPath}`)
    const authoredBytes = bytes.get(original) ?? packageBytes(original)
    const installedBytes = bytes.get(installed) ?? packageBytes(installed)
    if (!authoredBytes.equals(installedBytes))
      throw new Error(`Installed package differs from ${authoredPath}`)
    bytes.set(original, authoredBytes)
    bytes.set(installed, installedBytes)
    return authoredBytes.toString('utf8')
  }
  const scope = (file: string, manifest: string) => {
    const tsconfig = nearestPackageInput(root, file, 'tsconfig.json')
    const bunfig = nearestPackageInput(root, file, 'bunfig.toml')
    if (nearestPackageInput(root, file, 'package.json') !== manifest)
      throw new Error(`Unexpected nested package scope for ${path(file)}`)
    for (const input of [tsconfig, bunfig])
      if (input && !bytes.has(input)) bytes.set(input, packageBytes(input))
    scopes.set(file, [
      path(file),
      path(manifest),
      tsconfig && path(tsconfig),
      bunfig && path(bunfig),
    ])
    return [tsconfig, bunfig].join('\0')
  }
  const matching = (original: string, installed: string, specifier: string) => {
    const index = requests.length
    requests.push({ from: original, specifier }, { from: installed, specifier, matching: index })
  }

  for (const entry of entries) {
    if (!entry.to)
      throw new Error(`Can't resolve local package ${entry.specifier} from ${path(entry.from)}`)
    const installedEntry = realpathSync(entry.to)
    const installedManifest = nearestPackageInput(root, installedEntry, 'package.json')
    if (!installedManifest) throw new Error(`Missing installed manifest for ${entry.specifier}`)
    const installedRoot = dirname(installedManifest)
    const manifest = resolve(entry.directory, 'package.json')
    const metadata = JSON.parse(capture(manifest, installedManifest))
    if (metadata.type !== 'module')
      throw new Error(`Local package ${entry.specifier} must use ES modules`)
    const counterpart = (file: string) => {
      if (!inside(installedRoot, file))
        throw new Error(`Local package import escapes ${path(installedRoot)}`)
      return resolve(entry.directory, relative(installedRoot, file))
    }
    requests.push({ from: entry.from, specifier: entry.specifier, expected: installedEntry })
    let seen = visited.get(entry.program)
    if (!seen) visited.set(entry.program, (seen = new Set()))
    const queue = [entry.to]
    for (const nativePath of queue) {
      const installed = realpathSync(nativePath)
      const original = counterpart(installed)
      if (copies.has(nativePath) && copies.get(nativePath) !== original)
        throw new Error(`Conflicting maintained sources for ${path(installed)}`)
      copies.set(nativePath, original)
      if (seen.has(nativePath)) continue
      seen.add(nativePath)
      if (!isTypeScriptFile(installed) || installed.endsWith('.cts') || !owners.has(original))
        throw new Error(`Local package requires an owned TypeScript file: ${path(original)}`)
      const text = capture(original, installed)
      if (scope(original, manifest) !== scope(installed, installedManifest))
        throw new Error(`Local package runtime configuration differs for ${path(original)}`)
      const authored = await module(owners.get(original)!, original)
      const copied = await module(entry.program, nativePath)
      if (
        authored.ast.text !== text ||
        copied.ast.text !== text ||
        !ts.isExternalModule(authored.ast) ||
        authored.imports.length !== copied.imports.length
      )
        throw new Error(`Cannot match compiler source at ${path(original)}`)
      checkPackageSyntax(authored.ast)
      for (const [index, imported] of copied.imports.entries()) {
        const { specifier, to, runtime } = imported
        if (specifier.startsWith('macro:'))
          throw new Error(`Unsupported macro import in ${path(original)}`)
        const dependency = authored.imports[index]
        if (dependency?.specifier !== specifier || dependency.runtime !== runtime)
          throw new Error(`Compiler import views differ for ${path(original)}`)
        if (specifier.startsWith('./') || specifier.startsWith('../')) {
          if (
            !to ||
            !dependency.to ||
            counterpart(realpathSync(to)) !== realpathSync(dependency.to)
          )
            throw new Error(`Relative package import differs for ${specifier} in ${path(original)}`)
          queue.push(to)
          if (runtime)
            requests.push(
              { from: original, specifier, expected: realpathSync(dependency.to) },
              { from: installed, specifier, expected: realpathSync(to) },
            )
        } else {
          if (localDependency(original, specifier) !== undefined)
            throw new Error(`Local package uses an unproved package dependency: ${specifier}`)
          if (
            to !== dependency.to &&
            (!to || !dependency.to || realpathSync(to) !== realpathSync(dependency.to))
          )
            throw new Error(`Compiler dependency differs for ${specifier} in ${path(original)}`)
          if (runtime) matching(original, installed, specifier)
        }
      }
      if (isTsxFile(original)) {
        matching(original, installed, `${jsxRuntime}/jsx-runtime`)
        matching(original, installed, `${jsxRuntime}/jsx-dev-runtime`)
      }
    }
  }
  const targets = resolvedRuntimeImports(cwd, requests)
  const resolutions = new Map<string, FilePackageProof['imports'][number]>()
  requests.forEach(({ from, specifier, expected, matching: peer }, index) => {
    const target = targets[index]
    if (
      !target ||
      (expected && target !== expected) ||
      (peer !== undefined && target !== targets[peer])
    )
      throw new Error(
        `Bun and TypeScript disagree on local package import ${specifier} from ${path(from)}`,
      )
    if (!expected && isAbsolute(target) && measured.has(target))
      throw new Error(
        `Local package uses an unproved bare import of maintained source: ${specifier}`,
      )
    const row: FilePackageProof['imports'][number] = [
      path(from),
      specifier,
      isAbsolute(target) ? path(target) : target,
    ]
    resolutions.set(JSON.stringify(row), row)
  })
  const proof: FilePackageProof = {
    files: [...bytes]
      .map(([file, content]): FilePackageProof['files'][number] => [
        path(file),
        packageDigest(content),
      ])
      .sort(),
    imports: [...resolutions.values()].sort(),
    scopes: [...scopes.values()].sort(),
  }
  return { copies, proof }
}

function checkPackageSyntax(ast: ts.SourceFile) {
  if (
    ast.referencedFiles.length ||
    ast.typeReferenceDirectives.length ||
    ast.libReferenceDirectives.length
  )
    throw new Error(`Unsupported reference directive in ${ast.fileName}`)
  const visit = (node: ts.Node): void => {
    if (
      ts.isImportEqualsDeclaration(node) ||
      ts.isExportAssignment(node) ||
      (ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword) ||
      (ts.isIdentifier(node) && node.text === 'require') ||
      ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.attributes) ||
      (ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        (node.arguments.length !== 1 || !ts.isStringLiteralLike(node.arguments[0])))
    )
      throw new Error(`Unsupported local package module syntax in ${ast.fileName}`)
    ts.forEachChild(node, visit)
  }
  visit(ast)
}
