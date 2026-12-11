import { lstatSync, readFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import ts from 'typescript'
import {
  nearestPackageInput,
  packageBytes,
  packageDigest,
  packagePath,
  resolvePackageImport,
  type FilePackageReceipt,
} from './file-package-receipt.ts'

type Json = Record<string, unknown>
type NativeResolution = (file: string, specifier: string) => Promise<string | undefined>

const object = (value: unknown): Json | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : undefined
const inside = (directory: string, file: string) => file.startsWith(directory + sep)
const dependencyGroups = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
]
const ownPath = (file: string) =>
  /^(?:[\w@.-]+\/)*[\w@.-]+$/.test(file) &&
  file.split('/').every((part) => part !== '.' && part !== '..' && part !== 'node_modules')
const sourcePath = /\.tsx?$/
const namePattern = /^(?:@[a-z\d][a-z\d._-]*\/)?[a-z\d][a-z\d._-]*$/
const utf8 = new TextDecoder('utf-8', { fatal: true })

function assert(ok: unknown, detail: string): asserts ok {
  if (!ok) throw new Error(detail)
}

function json(file: string, bytes: Buffer, lock = false): Json {
  const text = utf8.decode(bytes)
  const tree = ts.parseJsonText(file, text)
  const unique = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const keys = new Set<string>()
      for (const property of node.properties) {
        assert(
          ts.isPropertyAssignment(property) && ts.isStringLiteral(property.name),
          'Expected literal keys in ' + file,
        )
        const key = property.name.text
        assert(!keys.has(key) && key !== '__proto__', 'Ambiguous key in ' + file)
        keys.add(key)
      }
    }
    ts.forEachChild(node, unique)
  }
  unique(tree)
  const parsed = lock
    ? ts.parseConfigFileTextToJson(file, text)
    : { config: JSON.parse(text), error: undefined }
  const value = object(parsed.config)
  assert(!parsed.error && value, 'Invalid JSON in ' + file)
  return value
}

function dependencies(manifest: Json, name: string) {
  return dependencyGroups
    .map((group) => object(manifest[group])?.[name])
    .filter((entry) => entry !== undefined)
}

function packageName(specifier: string) {
  const parts = specifier.split('/')
  const name = parts.slice(0, specifier.startsWith('@') ? 2 : 1).join('/')
  return namePattern.test(name) ? name : undefined
}

function literalTarget(manifest: Json, subpath: string) {
  const exported = manifest.exports
  const map = object(exported)
  const subpaths = map && Object.keys(map).every((key) => key === '.' || key.startsWith('./'))
  const rootFields = [manifest.main, manifest.module, manifest.types, manifest.typings].filter(
    (entry) => entry !== undefined,
  )
  let selected =
    exported === undefined
      ? subpath === '.'
        ? rootFields[0]
        : undefined
      : subpaths
        ? map[subpath]
        : subpath === '.'
          ? exported
          : undefined
  let substitution: string | undefined
  if (subpaths && !Object.hasOwn(map, subpath)) {
    for (const [pattern, entry] of Object.entries(map)) {
      const [prefix = '', suffix, ...rest] = pattern.split('*')
      if (
        suffix === undefined ||
        rest.length ||
        !subpath.startsWith(prefix) ||
        !subpath.endsWith(suffix) ||
        subpath.length <= prefix.length + suffix.length
      )
        continue
      assert(substitution === undefined, 'Overlapping package export patterns for ' + subpath)
      substitution = subpath.slice(prefix.length, subpath.length - suffix.length)
      selected = entry
    }
  }
  const conditions = object(selected)
  assert(
    !conditions ||
      (Object.keys(conditions).every((key) =>
        ['types', 'import', 'default', 'react-native'].includes(key),
      ) &&
        (!Object.hasOwn(conditions, 'react-native') || typeof conditions.default === 'string')),
    'Unsupported package export conditions',
  )
  const options = (
    conditions
      ? Object.entries(conditions)
          .filter(([key]) => key !== 'react-native')
          .map(([, value]) => value)
      : [selected]
  ).map((value) =>
    typeof value === 'string' && substitution !== undefined
      ? value.replace('*', substitution)
      : value,
  )
  const target = options[0]
  assert(
    typeof target === 'string' &&
      target.startsWith('./') &&
      ownPath(target.slice(2)) &&
      sourcePath.test(target) &&
      !target.endsWith('.d.ts') &&
      options.every((option) => option === target) &&
      (subpath !== '.' || rootFields.every((option) => option === target)),
    'Expected one literal TypeScript entry for ' + subpath,
  )
  return target
}

function moduleInputs(ast: ts.SourceFile, strict = false) {
  const found: ts.StringLiteralLike[] = []
  let jsx = false
  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningLikeElement(node) || ts.isJsxOpeningFragment(node)) jsx = true
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (strict) assert(!node.attributes, 'Unsupported import attributes in ' + ast.fileName)
      if (node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier))
        found.push(node.moduleSpecifier)
    } else if (ts.isImportTypeNode(node)) {
      if (strict)
        assert(
          !node.attributes &&
            ts.isLiteralTypeNode(node.argument) &&
            ts.isStringLiteralLike(node.argument.literal),
          'Unsupported import type in ' + ast.fileName,
        )
      if (ts.isLiteralTypeNode(node.argument) && ts.isStringLiteralLike(node.argument.literal))
        found.push(node.argument.literal)
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const argument = node.arguments[0]
      const literal = node.arguments.length === 1 && argument && ts.isStringLiteralLike(argument)
      if (strict) assert(literal, 'Unsupported dynamic import in ' + ast.fileName)
      if (argument && ts.isStringLiteralLike(argument)) found.push(argument)
    }
    if (strict)
      assert(
        !ts.isImportEqualsDeclaration(node) &&
          !ts.isExportAssignment(node) &&
          !(ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name)) &&
          !(ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword) &&
          !(
            ts.isIdentifier(node) &&
            ['require', 'module', 'exports', 'eval', 'Function'].includes(node.text)
          ),
        'Unsupported module syntax in ' + ast.fileName,
      )
    ts.forEachChild(node, visit)
  }
  visit(ast)
  return { specifiers: found, jsx }
}

function typeOnlyImport(specifier: ts.StringLiteralLike) {
  const parent = specifier.parent
  if (ts.isImportDeclaration(parent)) return parent.importClause?.isTypeOnly === true
  if (ts.isExportDeclaration(parent)) return parent.isTypeOnly
  return ts.isLiteralTypeNode(parent) && ts.isImportTypeNode(parent.parent)
}

/** Project installed native symbols onto matching maintained files. */
export async function proveFilePackages(
  root: string,
  maintained: ReadonlySet<string>,
  files: ReadonlyMap<string, ts.SourceFile>,
  config: string,
  nativeResolve: NativeResolution,
) {
  const application = dirname(config)
  const rootManifest = resolve(application, 'package.json')
  const lockFile = resolve(application, 'bun.lock')
  if (!lstatSync(rootManifest, { throwIfNoEntry: false })?.isFile()) return undefined
  let declared: Json | undefined
  try {
    declared = object(JSON.parse(readFileSync(rootManifest, 'utf8')))
  } catch {
    // Leave ordinary external package diagnostics to the native compiler.
    return undefined
  }
  if (!declared) return undefined
  const declarations = declared
  const owned = new Set<string>()
  for (const group of dependencyGroups) {
    for (const [name, entry] of Object.entries(object(declarations[group]) ?? {})) {
      if (typeof entry !== 'string' || !entry.startsWith('file:')) continue
      const directory = resolve(application, entry.slice('file:'.length))
      for (const input of maintained) {
        if (!inside(directory, input)) continue
        owned.add(name)
        break
      }
    }
  }
  if (!owned.size) return undefined
  const ownedCopies = [...owned].map((name) => resolve(application, 'node_modules', name))
  const governed = (file: string) =>
    maintained.has(file) ||
    ownedCopies.some(
      (directory) =>
        inside(directory, file) &&
        !file
          .slice(directory.length + 1)
          .split(sep)
          .includes('node_modules'),
    )
  const imported = [...files.values()].flatMap((ast) => moduleInputs(ast).specifiers)
  const selected = imported.filter((specifier) => owned.has(packageName(specifier.text) ?? ''))
  if (!selected.length) return undefined
  assert(maintained.has(rootManifest), 'The dependency declaration must be maintained')
  const copies = new Map<string, string>()
  const inputs = new Map<string, Buffer>()
  const scopes = new Map<string, FilePackageReceipt['scopes'][number]>()
  const imports = new Map<string, FilePackageReceipt['imports'][number]>()
  const read = (file: string): Buffer => {
    const observed = inputs.get(file)
    if (observed) return observed
    const bytes = packageBytes(file)
    inputs.set(file, bytes)
    return bytes
  }
  const path = (file: string) => packagePath(root, file)
  const manifest = json(rootManifest, read(rootManifest))
  assert(!Object.hasOwn(manifest, 'workspaces'), 'Workspace declaration is unsupported')
  const lock = json(lockFile, read(lockFile), true)
  const locked = object(object(lock.workspaces)?.[''])
  const packages = object(lock.packages)
  assert(
    lock.lockfileVersion === 2 && lock.configVersion === 1 && locked && packages,
    'Expected a Bun 1.4.4 text lockfile with a root importer',
  )

  const capture = (original: string, installed: string) => {
    assert(
      maintained.has(original),
      'Selected package input outside maintained inventory: ' + path(original),
    )
    assert(
      !maintained.has(installed),
      'Installed copy is also a maintained input: ' + path(installed),
    )
    const bytes = read(original)
    assert(
      bytes.equals(read(installed)),
      'Installed package bytes differ at ' +
        path(installed) +
        '. Refresh the installation and rerun the check',
    )
    return bytes
  }
  const scope = (file: string, manifest: string) => {
    const previous = scopes.get(file)
    assert(
      nearestPackageInput(file, 'package.json') === manifest,
      'Unexpected package scope for ' + path(file),
    )
    if (previous) return previous
    const tsconfig = nearestPackageInput(file, 'tsconfig.json')
    const bunfig = nearestPackageInput(file, 'bunfig.toml')
    assert(!tsconfig || tsconfig === config, 'Unexpected compiler configuration for ' + path(file))
    for (const settings of [tsconfig, bunfig]) {
      if (!settings) continue
      assert(maintained.has(settings), 'Unmaintained executable settings for ' + path(file))
      const bytes = read(settings)
      if (settings === bunfig)
        assert(
          /^\s*env[ \t]*=[ \t]*false\s*$/.test(bytes.toString('utf8')),
          'Unsupported Bun settings at ' + path(settings),
        )
    }
    read(manifest)
    read(file)
    const observed = {
      file: path(file),
      manifest: path(manifest),
      tsconfig: tsconfig ? path(tsconfig) : null,
      bunfig: bunfig ? path(bunfig) : null,
    }
    scopes.set(file, observed)
    return observed
  }
  const recordResolution = (file: string, specifier: string, target: string) => {
    assert(inside(root, target), 'Resolved package input is outside the project: ' + specifier)
    const row = { from: path(file), specifier, to: path(target) }
    imports.set(JSON.stringify(row), row)
  }
  const resolved = async (file: string, specifier: ts.StringLiteralLike, expect?: string) => {
    const target = await nativeResolve(file, specifier.text)
    assert(
      target && (!expect || target === expect),
      'Native resolution differs for ' + specifier.text + ' at ' + path(file),
    )
    assert(
      resolvePackageImport(file, specifier.text) === target,
      'Bun resolution differs for ' + specifier.text + ' at ' + path(file),
    )
    recordResolution(file, specifier.text, target)
    return target
  }
  const external = async (file: string, name: string, typeOnly = false) => {
    const declaration = await nativeResolve(file, name)
    assert(
      !declaration || !governed(declaration),
      'Expected an external declaration for ' + name + ' at ' + path(file),
    )
    if (typeOnly) return
    const target = resolvePackageImport(file, name)
    assert(
      target && !governed(target),
      'Expected an external runtime dependency for ' + name + ' at ' + path(file),
    )
    if (target.startsWith('node:')) return
    recordResolution(file, name, target)
  }
  for (const specifier of selected) {
    const parent = specifier.parent
    assert(
      !((ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) && parent.attributes) &&
        !(ts.isCallExpression(parent) && parent.arguments.length !== 1),
      'Unsupported import options for ' + specifier.text,
    )
    const name = packageName(specifier.text)!
    const [declaration, ...duplicates] = dependencies(manifest, name)
    const [lockedDeclaration, ...lockedDuplicates] = dependencies(locked, name)
    assert(
      typeof declaration === 'string' &&
        declaration === lockedDeclaration &&
        !duplicates.length &&
        !lockedDuplicates.length,
      'Dependency declaration and lock disagree for ' + name,
    )
    const destination = declaration.slice('file:'.length).replace(/^\.\//, '')
    const entry = packages[name]
    assert(
      ownPath(destination) &&
        Array.isArray(entry) &&
        typeof entry[0] === 'string' &&
        entry[0].startsWith(name + '@file:') &&
        entry[0].slice((name + '@file:').length).replace(/^\.\//, '') === destination,
      'Lock does not pin the declared package directory for ' + name,
    )
    const source = resolve(application, destination)
    const install = resolve(application, 'node_modules', name)
    const metadata = resolve(source, 'package.json')
    const installedMetadata = resolve(install, 'package.json')
    const packageJson = json(metadata, capture(metadata, installedMetadata))
    assert(
      packageJson.name === name &&
        packageJson.type === 'module' &&
        !['browser', 'imports', 'react-native', 'typesVersions'].some((key) =>
          Object.hasOwn(packageJson, key),
        ),
      'Expected an unambiguous ESM package for ' + name,
    )
    const from = specifier.getSourceFile().fileName
    scope(from, rootManifest)
    const subpath = specifier.text === name ? '.' : '.' + specifier.text.slice(name.length)
    const entryPath = literalTarget(packageJson, subpath)
    const visit = async (original: string, installed: string): Promise<void> => {
      if (copies.has(original)) {
        assert(
          copies.get(original) === installed,
          'Multiple installed instances for ' + path(original),
        )
        return
      }
      assert(
        inside(source, original) &&
          inside(install, installed) &&
          sourcePath.test(original) &&
          !original.endsWith('.d.ts'),
        'Selected closure escapes its package at ' + path(original),
      )
      const bytes = capture(original, installed)
      const authored = scope(original, metadata)
      const runtime = scope(installed, installedMetadata)
      assert(
        authored.tsconfig === runtime.tsconfig && authored.bunfig === runtime.bunfig,
        'Selected package files require the same executable options at ' + path(original),
      )
      const ast = files.get(original)
      assert(
        ast &&
          ast.text === utf8.decode(bytes) &&
          ts.isExternalModule(ast) &&
          !ast.referencedFiles.length &&
          !ast.typeReferenceDirectives.length &&
          !ast.libReferenceDirectives.length &&
          !ts
            .getLeadingCommentRanges(ast.text, 0)
            ?.some(({ pos, end }) => /@(?:jsx\w*|ts-\w+)\b/i.test(ast.text.slice(pos, end))),
        'Unsupported or changed selected source ' + path(original),
      )
      copies.set(original, installed)
      const { specifiers, jsx } = moduleInputs(ast, true)
      for (const member of specifiers) {
        const dependency = member.text
        if (/^(?:\.\.?\/)+[\w./-]+$/.test(dependency)) {
          const next = await resolved(original, member)
          assert(inside(source, next), 'Selected import escapes its package at ' + path(original))
          const nextCopy = resolve(install, next.slice(source.length + 1))
          await resolved(installed, member, nextCopy)
          await visit(next, nextCopy)
        } else {
          assert(
            packageName(dependency) || dependency.startsWith('node:'),
            'Unsupported external package import ' + dependency,
          )
          await external(installed, dependency, typeOnlyImport(member))
        }
      }
      if (jsx) {
        await external(installed, 'react/jsx-runtime')
        await external(installed, 'react/jsx-dev-runtime')
      }
    }
    await resolved(from, specifier, resolve(install, entryPath))
    await visit(resolve(source, entryPath), resolve(install, entryPath))
  }
  const resolvedPackagePaths = new Set([...copies.keys(), ...copies.values()])
  const provenImports = new Set(selected)
  for (const specifier of imported) {
    const from = specifier.getSourceFile().fileName
    if (copies.has(from) || provenImports.has(specifier)) continue
    const target = await nativeResolve(from, specifier.text)
    const runtime = typeOnlyImport(specifier)
      ? undefined
      : resolvePackageImport(from, specifier.text)
    assert(
      ![target, runtime].some((file) => file && resolvedPackagePaths.has(file)),
      'Unverified alternate import of a selected file at ' + path(from),
    )
    if (runtime && inside(root, runtime)) {
      read(from)
      recordResolution(from, specifier.text, runtime)
    }
  }
  const receipt: FilePackageReceipt = {
    schema: 'file-packages-v1',
    manifest: path(rootManifest),
    files: [...inputs].map(([file, bytes]) => ({ file: path(file), digest: packageDigest(bytes) })),
    imports: [...imports.values()],
    scopes: [...scopes.values()],
  }
  return { copies, receipt }
}
