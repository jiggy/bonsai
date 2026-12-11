import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  retainedClassification,
  retainedClassificationV3,
  type RetainedFingerprint,
} from './inventory.ts'
import type { Config, Source } from './model.ts'
import { embeddedWoff2 } from './retained-font.ts'

type Weights = {
  weights: { instructions: number; content: number }
  copies?: Record<string, string>
}
type RoleDeclarations = { instructions?: string[]; content?: string[] }
export type RetainedCostPolicy = Weights &
  (
    | { model: 'weighted-v1' }
    | { model: 'weighted-v2'; roles: RoleDeclarations }
    | { model: 'weighted-v3'; roles?: RoleDeclarations }
  )
export type WeightedRetainedCost = {
  model: RetainedCostPolicy['model']
  units: number
  derivedTokens: number
}

// These versions describe the whole-inventory token rules, including plain text.
export const lexicalMetrics = {
  tsrs: 'typescript-lexical-v1',
  python: 'python-stdlib-v1',
  'rust-analyzer': 'rust-lexical-v1',
} as const
type LexicalMetric = (typeof lexicalMetrics)[keyof typeof lexicalMetrics]

type LegacyInventory = {
  schema: 'retained-inventory-v1'
  lexical?: LexicalMetric
  scope: string
  policy: string
  budgetPolicy: string
  replayBasis: string
  maintained: string[]
  excluded: string[]
  tokens: { implementation: number; instructions: number; content: number }
  instructionFiles: { path: string; scope: string; tokens: number }[]
  copyCandidates: { path: string; digest: string; tokens: number }[]
}

const rolesByReason = {
  executable: 'implementation',
  'code-owned-resource': 'implementation',
  'required-verification': 'verification',
  unclassified: 'unclassified',
  'legacy-instruction-name': 'instructions',
  'legacy-content-format': 'content',
  'recognized-instructions': 'instructions',
  'declared-instructions': 'instructions',
  'declared-passive-content': 'content',
  'declared-passive-font': 'content',
} as const
type RetainedReason = keyof typeof rolesByReason
type Eligibility =
  | 'executable'
  | 'code-owned-resource'
  | 'required-verification'
  | 'instruction-file'
  | 'passive-markdown'
  | 'unclassified'
export type RetainedFileFact = {
  path: string
  rawTokens: number
  legacyRole: keyof LegacyInventory['tokens']
  eligibility: Eligibility
  digest?: string
  woff2Digest?: string
}
type FileInventory = Omit<LegacyInventory, 'schema'> & {
  schema: 'retained-inventory-v2'
  classification?: typeof retainedClassification | typeof retainedClassificationV3
  files: RetainedFileFact[]
}
export type RetainedInventory = LegacyInventory | FileInventory
export type RetainedFileCost = {
  path: string
  rawTokens: number
  role: (typeof rolesByReason)[RetainedReason]
  reason: RetainedReason
  weight: number
  chargedThousandths: number
  instructionScope?: string
  canonical?: { path: string; digest: string }
}
export type RetainedMeasurement = {
  schema: 'retained-measurement-v1'
  model: 'raw-v1' | WeightedRetainedCost['model']
  rawTokens: number
  chargedThousandths: number
  units: number
  derivedTokens: number
  files: RetainedFileCost[]
}
type CostProjection = {
  measurement?: RetainedMeasurement
  cost?: WeightedRetainedCost
  problems: string[]
}

const scale = 1000
const protectedModel = (model: RetainedMeasurement['model'] | undefined) =>
  model === 'weighted-v2' || model === 'weighted-v3'
export const isWeightedModel = (value: unknown): value is WeightedRetainedCost['model'] =>
  value === 'weighted-v1' || value === 'weighted-v2' || value === 'weighted-v3'
const positiveInteger = (value: number) => Number.isSafeInteger(value) && value > 0
const editorial = (path: string) => /\.md$/i.test(path)
const authority = (path: string) => /(?:^|\/)(?:AGENTS|SKILL|CLAUDE|GEMINI)\.md$/i.test(path)
const media = (path: string) =>
  /\.(?:(?:woff2?|ttf|otf)\.base64\.txt|woff2?|ttf|otf|png|jpe?g|gif|webp|avif|ico)$/i.test(path)
const local = (path: unknown): path is string =>
  typeof path === 'string' &&
  !/[\\\x00-\x1f]/.test(path) &&
  path.split('/').every((part) => part && part !== '.' && part !== '..')
const object = (value: unknown) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const hash = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const amount = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && [...value].every((item) => typeof item === 'string')

export const digest = (text: string | Buffer) => createHash('sha256').update(text).digest('hex')

export function replayBasis(config: Config) {
  const { bootstrap, bootstrapSurface, perDoubling, hardLimit, retainedCost, ...fixed } =
    config.policy
  return digest(JSON.stringify({ ...config, policy: fixed }))
}

export function validateRetainedCostPolicy(cost: RetainedCostPolicy | undefined) {
  if (cost === undefined) return
  if (
    !object(cost) ||
    !isWeightedModel(cost.model) ||
    Object.keys(cost).some(
      (key) =>
        !['model', 'weights', 'copies'].includes(key) &&
        !(protectedModel(cost.model) && key === 'roles'),
    )
  )
    throw new Error('Set policy.retainedCost.model to weighted-v1, weighted-v2, or weighted-v3')
  const { weights, copies } = cost
  if (
    !object(weights) ||
    Object.keys(weights).length !== 2 ||
    !positiveInteger(weights.instructions) ||
    weights.instructions <= scale ||
    !positiveInteger(weights.content) ||
    weights.content >= scale
  )
    throw new Error(
      'Set instruction weight above 1000 and content weight between 1 and 999 in policy.retainedCost.weights',
    )
  if (cost.model !== 'weighted-v1') {
    const roles = cost.model === 'weighted-v3' && cost.roles === undefined ? {} : cost.roles
    const declared = (paths: string[] | undefined, font = false) =>
      paths === undefined ||
      (strings(paths) &&
        new Set(paths).size === paths.length &&
        paths.every(
          (path) =>
            local(path) &&
            !/[:\x7f]/.test(path) &&
            (cost.model !== 'weighted-v3' || !/[*?\[\]{}]/.test(path)) &&
            (editorial(path) || (font && embeddedWoff2(path))),
        ))
    if (
      !object(roles) ||
      !roles ||
      Object.keys(roles).some((key) => key !== 'instructions' && key !== 'content') ||
      !declared(roles.instructions) ||
      !declared(roles.content, cost.model === 'weighted-v3') ||
      roles.content?.some((path) => authority(path) || roles.instructions?.includes(path))
    )
      throw new Error(
        cost.model === 'weighted-v3'
          ? 'Use distinct exact Markdown or .woff2.base64.txt content paths in policy.retainedCost.roles'
          : 'Use distinct maintained Markdown paths in policy.retainedCost.roles',
      )
  }
  if (copies === undefined) return
  const content = cost.model === 'weighted-v1' ? undefined : cost.roles?.content
  if (
    !object(copies) ||
    Object.entries(copies).some(
      ([path, canonical]) =>
        !local(path) ||
        !local(canonical) ||
        !editorial(path) ||
        !editorial(canonical) ||
        authority(path) ||
        authority(canonical) ||
        Object.hasOwn(copies, canonical) ||
        (cost.model !== 'weighted-v1' &&
          !(content?.includes(path) && content.includes(canonical))),
    )
  )
    throw new Error(
      'Set policy.retainedCost.copies to direct maintained Markdown copies and their canonical paths',
    )
}

const scopeOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/'))) || '.'
const executablePath = (path: string) => /\.(?:[cm]?[jt]sx?|py|rs|sh|bash)$/i.test(path)
const executableSource = ({ executable, kind }: Source['files'][number]) =>
  executable ?? kind !== undefined
const verificationPath = (path: string) =>
  /(?:^|\/)(?:test|tests|spec|specs|features|fixtures|verification)\/|\.(?:test|spec)\.|\.feature$/i.test(
    path,
  )
const verificationInput = (path: string) =>
  /(?:^|\/)(?:fixtures|proofs?|evidence)\/|\.(?:test|spec|proof|evidence)\./i.test(path) ||
  (verificationPath(path) && !authority(path))

function legacyFacts(files: RetainedFileFact[]) {
  const tokens = { implementation: 0, instructions: 0, content: 0 }
  const instructionFiles: LegacyInventory['instructionFiles'] = []
  const copyCandidates: LegacyInventory['copyCandidates'] = []
  for (const { path, rawTokens, legacyRole, digest } of files) {
    tokens[legacyRole] += rawTokens
    if (legacyRole === 'instructions')
      instructionFiles.push({ path, scope: scopeOf(path), tokens: rawTokens })
    else if (legacyRole === 'content' && digest && local(path))
      copyCandidates.push({ path, digest, tokens: rawTokens })
  }
  return { tokens, instructionFiles, copyCandidates }
}

function legacyClassifier(source: Source) {
  const executable = new Set(
    source.components.filter(({ name }) => name !== '<resource>').map(({ file }) => file),
  )
  return ({ file, executable: runs }: Source['files'][number]): RetainedFileFact['legacyRole'] =>
    runs || executable.has(file)
      ? 'implementation'
      : authority(file)
        ? 'instructions'
        : editorial(file) || media(file)
          ? 'content'
          : 'implementation'
}

export function retainedInventory(
  source: Source,
  config: Config,
  formats: ReadonlyMap<string, RetainedFingerprint>,
): FileInventory {
  const automaticRoles = config.policy.retainedCost?.model === 'weighted-v3'
  const legacyRole = legacyClassifier(source)
  const resources = new Set(
    source.components.filter(({ name }) => name === '<resource>').map(({ file }) => file),
  )
  const runnerPaths = (config.runners ?? []).flatMap(({ command, report, coverage }) =>
    [report, ...(coverage ? [coverage.report] : []), ...command].flatMap((arg) => {
      const equals = arg.indexOf('=')
      return equals < 0
        ? [posix.normalize(arg)]
        : [posix.normalize(arg), posix.normalize(arg.slice(equals + 1))]
    }),
  )
  const files = source.files.map((entry): RetainedFileFact => {
    const { file: path, tokens: rawTokens } = entry
    const legacy = legacyRole(entry)
    const bytes = formats.get(path)
    let eligibility: Eligibility = 'unclassified'
    if (
      path === config.bindings ||
      entry.kind === 'test' ||
      verificationInput(path) ||
      runnerPaths.some(
        (input) => input === path || (input.startsWith('/') && input.endsWith('/' + path)),
      )
    )
      eligibility = 'required-verification'
    else if (executableSource(entry) || executablePath(path) || bytes?.format === 'executable')
      eligibility = 'executable'
    else if (resources.has(path)) eligibility = 'code-owned-resource'
    else if (legacy === 'instructions' && (bytes?.format === 'passive' || bytes?.format === 'text'))
      eligibility = 'instruction-file'
    else if (legacy === 'content' && bytes?.format === 'passive') eligibility = 'passive-markdown'
    return {
      path,
      rawTokens,
      legacyRole: legacy,
      eligibility,
      ...(bytes && editorial(path) && { digest: bytes.digest }),
      ...(automaticRoles &&
        legacy === 'content' &&
        local(path) &&
        bytes?.format === 'passive-woff2' &&
        (eligibility === 'code-owned-resource' || eligibility === 'unclassified') && {
          woff2Digest: bytes.digest,
        }),
    }
  })
  const { maintained, exclude = [], bindings } = config
  return {
    schema: 'retained-inventory-v2',
    classification: automaticRoles ? retainedClassificationV3 : retainedClassification,
    lexical: bindings.endsWith('.py')
      ? lexicalMetrics.python
      : bindings.endsWith('.rs')
        ? lexicalMetrics['rust-analyzer']
        : lexicalMetrics.tsrs,
    scope: digest(JSON.stringify([maintained, exclude, bindings])),
    policy: digest(JSON.stringify(config)),
    budgetPolicy: digest(JSON.stringify(config.policy)),
    replayBasis: replayBasis(config),
    maintained,
    excluded: exclude,
    ...legacyFacts(files),
    files,
  }
}

function verifiedCopies(
  policy: RetainedCostPolicy,
  candidates: LegacyInventory['copyCandidates'],
  problems: string[],
) {
  const byPath = new Map(candidates.map((item) => [item.path, item]))
  const verified = new Map<string, NonNullable<RetainedFileCost['canonical']>>()
  for (const [path, original] of Object.entries(policy.copies ?? {})) {
    const copy = byPath.get(path)
    if (!copy) continue
    const source = byPath.get(original)
    if (!source || copy.digest !== source.digest || copy.tokens !== source.tokens) {
      problems.push(`Can't verify retained copy ${path} against ${original}`)
      continue
    }
    verified.set(path, { path: original, digest: source.digest })
  }
  return verified
}

function roundedUnits(thousandths: number) {
  if (!amount(thousandths)) throw new Error('Weighted retained cost exceeds the supported range')
  return Math.ceil(thousandths / scale)
}

function sumCharges(files: RetainedFileCost[]) {
  let rawTokens = 0
  let chargedThousandths = 0
  let derivedTokens = 0
  for (const file of files) {
    rawTokens += file.rawTokens
    chargedThousandths += file.chargedThousandths
    if (file.canonical) derivedTokens += file.rawTokens
  }
  return { rawTokens, chargedThousandths, derivedTokens }
}

function recordedReason(
  file: RetainedFileFact,
  model: RetainedMeasurement['model'],
): RetainedReason {
  if (!protectedModel(model)) {
    if (file.legacyRole === 'instructions') return 'legacy-instruction-name'
    if (file.legacyRole === 'content') return 'legacy-content-format'
  }
  if (model === 'weighted-v3' && file.eligibility === 'instruction-file')
    return 'recognized-instructions'
  switch (file.eligibility) {
    case 'executable':
    case 'code-owned-resource':
    case 'required-verification':
      return file.eligibility
    default:
      return 'unclassified'
  }
}

function canDeclareInstructions(inventory: FileInventory, file?: RetainedFileFact) {
  return (
    file?.eligibility === 'instruction-file' ||
    (inventory.classification !== undefined && file?.eligibility === 'passive-markdown')
  )
}

function verifiedFont(file?: RetainedFileFact) {
  return (
    file !== undefined &&
    hash(file.woff2Digest) &&
    local(file.path) &&
    embeddedWoff2(file.path) &&
    !verificationInput(file.path) &&
    file.legacyRole === 'content' &&
    (file.eligibility === 'unclassified' || file.eligibility === 'code-owned-resource')
  )
}

/** Price the measured facts using the selected policy, including archive projections. */
export function projectRetainedCost(
  inventory: RetainedInventory,
  policy?: RetainedCostPolicy,
): CostProjection {
  try {
    validateRetainedCostPolicy(policy)
    const problems: string[] = []
    const model = policy?.model ?? 'raw-v1'
    if (
      model === 'weighted-v3' &&
      (inventory.schema !== 'retained-inventory-v2' ||
        inventory.classification !== retainedClassificationV3)
    )
      return {
        problems: [
          'The retained inventory lacks weighted-v3 role proofs. Collect a fresh weighted-v3 report',
        ],
      }
    if (inventory.schema === 'retained-inventory-v1') {
      if (!policy) return { problems }
      if (protectedModel(policy.model))
        return {
          problems: ['The retained inventory lacks protected role facts. Collect a fresh report'],
        }
      const { problems: legacyProblems, ...cost } = weightedCost(inventory, policy)
      return { cost, problems: legacyProblems }
    }
    const declared = new Map<string, RetainedReason>()
    let candidates = inventory.copyCandidates
    if (policy && policy.model !== 'weighted-v1') {
      const byPath = new Map(inventory.files.map((file) => [file.path, file]))
      candidates = []
      for (const path of policy.roles?.instructions ?? []) {
        if (!verificationInput(path) && canDeclareInstructions(inventory, byPath.get(path)))
          declared.set(path, 'declared-instructions')
        else if (inventory.classification === undefined && !authority(path))
          problems.push(`Can't verify mandatory instructions at ${path}. Collect a fresh report`)
        else problems.push(`Can't verify mandatory instructions at ${path}`)
      }
      for (const path of policy.roles?.content ?? []) {
        const file = byPath.get(path)
        if (policy.model === 'weighted-v3' && embeddedWoff2(path)) {
          if (verifiedFont(file)) declared.set(path, 'declared-passive-font')
          else
            problems.push(
              `Can't verify passive retained content at ${path}. Supply a supported base64 WOFF2 font and check it with Bun 1.4.4 or newer`,
            )
          continue
        }
        if (verificationInput(path) || file?.eligibility !== 'passive-markdown' || !file.digest) {
          problems.push(`Can't verify passive retained content at ${path}`)
          continue
        }
        declared.set(path, 'declared-passive-content')
        candidates.push({ path, digest: file.digest, tokens: file.rawTokens })
      }
    }
    const copies = policy && verifiedCopies(policy, candidates, problems)
    const files = inventory.files.map((file): RetainedFileCost => {
      const { path, rawTokens } = file
      const reason = declared.get(path) ?? recordedReason(file, model)
      const role = rolesByReason[reason]
      const weight =
        policy && (role === 'instructions' || role === 'content') ? policy.weights[role] : scale
      const canonical = copies?.get(path)
      return {
        path,
        rawTokens,
        role,
        reason,
        weight,
        chargedThousandths: canonical ? 0 : rawTokens * weight,
        ...(model === 'weighted-v3' &&
          role === 'instructions' && { instructionScope: scopeOf(path) }),
        ...(canonical && { canonical }),
      }
    })
    const totals = sumCharges(files)
    const units = roundedUnits(totals.chargedThousandths)
    const measurement: RetainedMeasurement = {
      schema: 'retained-measurement-v1',
      model,
      units,
      ...totals,
      files,
    }
    const cost = policy && { model: policy.model, units, derivedTokens: totals.derivedTokens }
    return { measurement, ...(cost && { cost }), problems }
  } catch (error) {
    return { problems: [error instanceof Error ? error.message : String(error)] }
  }
}

/** Compatibility entry point for consumers that need only weighted totals. */
export function weightedCost(inventory: RetainedInventory, policy: RetainedCostPolicy) {
  if (inventory.schema === 'retained-inventory-v1' && policy.model === 'weighted-v1') {
    validateRetainedCostPolicy(policy)
    const problems: string[] = []
    const { implementation, instructions, content } = inventory.tokens
    const copies = verifiedCopies(policy, inventory.copyCandidates, problems)
    const derivedTokens = inventory.copyCandidates.reduce(
      (total, file) => total + (copies.has(file.path) ? file.tokens : 0),
      0,
    )
    const thousandths =
      implementation * scale +
      instructions * policy.weights.instructions +
      (content - derivedTokens) * policy.weights.content
    return { model: policy.model, units: roundedUnits(thousandths), derivedTokens, problems }
  }
  const { cost, problems } = projectRetainedCost(inventory, policy)
  if (!cost) throw new Error(problems.join('\n'))
  return { ...cost, problems }
}

export function validRetainedInventory(value: unknown): value is RetainedInventory {
  if (!object(value)) return false
  const inventory = value as RetainedInventory
  if (
    (inventory.schema !== 'retained-inventory-v1' &&
      inventory.schema !== 'retained-inventory-v2') ||
    (inventory.lexical !== undefined &&
      !Object.values(lexicalMetrics).includes(inventory.lexical)) ||
    !hash(inventory.scope) ||
    !hash(inventory.policy) ||
    !hash(inventory.replayBasis) ||
    !hash(inventory.budgetPolicy) ||
    !strings(inventory.maintained) ||
    !strings(inventory.excluded) ||
    !object(inventory.tokens) ||
    Object.keys(inventory.tokens).length !== 3 ||
    !amount(inventory.tokens.implementation) ||
    !amount(inventory.tokens.instructions) ||
    !amount(inventory.tokens.content) ||
    !Array.isArray(inventory.instructionFiles) ||
    !Array.isArray(inventory.copyCandidates)
  )
    return false
  let instructionTotal = 0
  const instructionPaths = new Set<string>()
  for (const item of inventory.instructionFiles) {
    if (
      !object(item) ||
      typeof item.path !== 'string' ||
      !authority(item.path) ||
      item.scope !== scopeOf(item.path) ||
      !amount(item.tokens) ||
      instructionPaths.has(item.path)
    )
      return false
    instructionPaths.add(item.path)
    instructionTotal += item.tokens
  }
  if (instructionTotal !== inventory.tokens.instructions) return false
  const seen = new Set<string>()
  let total = 0
  for (const item of inventory.copyCandidates) {
    if (
      !object(item) ||
      !local(item.path) ||
      !editorial(item.path) ||
      authority(item.path) ||
      seen.has(item.path) ||
      !hash(item.digest) ||
      !amount(item.tokens)
    )
      return false
    seen.add(item.path)
    total += item.tokens
  }
  if (total > inventory.tokens.content) return false
  return inventory.schema === 'retained-inventory-v1' || validFileInventory(inventory)
}

function validFileInventory(inventory: FileInventory) {
  if (
    !Array.isArray(inventory.files) ||
    (inventory.classification !== undefined &&
      inventory.classification !== retainedClassification &&
      inventory.classification !== retainedClassificationV3)
  )
    return false
  const paths = new Set<string>()
  for (const file of inventory.files) {
    if (
      !object(file) ||
      typeof file.path !== 'string' ||
      !file.path.length ||
      paths.has(file.path) ||
      !amount(file.rawTokens) ||
      !['implementation', 'instructions', 'content'].includes(file.legacyRole) ||
      ![
        'executable',
        'code-owned-resource',
        'required-verification',
        'instruction-file',
        'passive-markdown',
        'unclassified',
      ].includes(file.eligibility) ||
      (editorial(file.path) ? !hash(file.digest) : file.digest !== undefined) ||
      (file.legacyRole === 'content' &&
        (authority(file.path) || (!editorial(file.path) && !media(file.path)))) ||
      (file.eligibility === 'instruction-file' && file.legacyRole !== 'instructions') ||
      (inventory.classification !== undefined &&
        (file.eligibility === 'instruction-file' || file.eligibility === 'passive-markdown') &&
        verificationInput(file.path)) ||
      (file.eligibility === 'passive-markdown' &&
        (file.legacyRole !== 'content' || verificationPath(file.path) || !hash(file.digest))) ||
      (file.woff2Digest !== undefined &&
        (inventory.classification !== retainedClassificationV3 || !verifiedFont(file)))
    )
      return false
    paths.add(file.path)
  }
  const { tokens, instructionFiles, copyCandidates } = legacyFacts(inventory.files)
  return (
    isDeepStrictEqual(tokens, inventory.tokens) &&
    isDeepStrictEqual(instructionFiles, inventory.instructionFiles) &&
    isDeepStrictEqual(copyCandidates, inventory.copyCandidates)
  )
}

export function retainedInventoryMatchesSource(inventory: RetainedInventory, source: Source) {
  if (inventory.schema === 'retained-inventory-v1')
    return (
      Object.values(inventory.tokens).reduce((sum, count) => sum + count, 0) ===
      source.files.reduce((sum, file) => sum + file.tokens, 0)
    )
  const byPath = new Map(inventory.files.map((file) => [file.path, file]))
  const legacyRole = legacyClassifier(source)
  const componentFiles = new Set(source.components.map(({ file }) => file))
  for (const entry of source.files) {
    const file = byPath.get(entry.file)
    if (!file || file.rawTokens !== entry.tokens || file.legacyRole !== legacyRole(entry))
      return false
    if (
      (file.eligibility === 'instruction-file' || file.eligibility === 'passive-markdown') &&
      (executableSource(entry) || componentFiles.has(entry.file))
    )
      return false
    if (
      file.woff2Digest &&
      (executableSource(entry) ||
        entry.kind === 'test' ||
        componentFiles.has(entry.file) !== (file.eligibility === 'code-owned-resource'))
    )
      return false
    byPath.delete(entry.file)
  }
  return byPath.size === 0
}

/** Validate an archived measurement without pretending to repeat its policy decision. */
export function validRetainedMeasurement(
  value: unknown,
  inventory?: RetainedInventory,
): value is RetainedMeasurement {
  if (!object(value)) return false
  const measurement = value as RetainedMeasurement
  if (
    measurement.schema !== 'retained-measurement-v1' ||
    (measurement.model !== 'raw-v1' && !isWeightedModel(measurement.model)) ||
    !Array.isArray(measurement.files)
  )
    return false
  const automaticRoles = measurement.model === 'weighted-v3'
  const protectedRoles = protectedModel(measurement.model)
  const fileInventory = inventory?.schema === 'retained-inventory-v2' ? inventory : undefined
  if (automaticRoles && fileInventory?.classification !== retainedClassificationV3) return false
  const facts = fileInventory && new Map(fileInventory.files.map((file) => [file.path, file]))
  if (facts && facts.size !== measurement.files.length) return false
  const byPath = new Map<string, RetainedFileCost>()
  const weights = new Map<RetainedFileCost['role'], number>()
  for (const row of measurement.files) {
    if (!object(row)) return false
    const { path, role, reason, rawTokens, weight, chargedThousandths, canonical } = row
    if (
      typeof path !== 'string' ||
      !path.length ||
      byPath.has(path) ||
      !Object.hasOwn(rolesByReason, reason) ||
      role !== rolesByReason[reason] ||
      !amount(rawTokens) ||
      !positiveInteger(weight) ||
      (weights.has(role) && weights.get(role) !== weight) ||
      !amount(chargedThousandths) ||
      (automaticRoles &&
        row.instructionScope !== (role === 'instructions' ? scopeOf(path) : undefined))
    )
      return false
    if (measurement.model === 'raw-v1' || (role !== 'instructions' && role !== 'content')) {
      if (weight !== scale) return false
    } else if (role === 'instructions' ? weight <= scale : weight >= scale) return false
    if (canonical !== undefined) {
      if (
        measurement.model === 'raw-v1' ||
        role !== 'content' ||
        (automaticRoles && reason !== 'declared-passive-content') ||
        !object(canonical) ||
        !local(canonical.path) ||
        !hash(canonical.digest) ||
        chargedThousandths !== 0
      )
        return false
    } else if (chargedThousandths !== rawTokens * weight) return false
    if (facts) {
      const file = facts.get(path)
      if (!file || file.rawTokens !== rawTokens) return false
      if (reason === 'declared-instructions') {
        if (!protectedRoles || !fileInventory || !canDeclareInstructions(fileInventory, file))
          return false
      } else if (reason === 'declared-passive-content') {
        if (!protectedRoles || file.eligibility !== 'passive-markdown') return false
      } else if (reason === 'declared-passive-font') {
        if (!automaticRoles || !verifiedFont(file)) return false
      } else if (reason !== recordedReason(file, measurement.model)) return false
      if (
        canonical &&
        (file.digest !== canonical.digest || facts.get(canonical.path)?.digest !== canonical.digest)
      )
        return false
    }
    byPath.set(path, row)
    weights.set(role, weight)
  }
  for (const row of measurement.files) {
    if (!row.canonical) continue
    const source = byPath.get(row.canonical.path)
    if (
      !source ||
      source.canonical ||
      source.role !== 'content' ||
      (automaticRoles && source.reason !== 'declared-passive-content') ||
      source.rawTokens !== row.rawTokens
    )
      return false
  }
  const totals = sumCharges(measurement.files)
  return (
    amount(totals.rawTokens) &&
    measurement.rawTokens === totals.rawTokens &&
    amount(totals.chargedThousandths) &&
    measurement.chargedThousandths === totals.chargedThousandths &&
    measurement.units === roundedUnits(totals.chargedThousandths) &&
    measurement.derivedTokens === totals.derivedTokens
  )
}
