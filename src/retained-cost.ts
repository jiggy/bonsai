import { createHash } from 'node:crypto'
import type { Config, Source } from './model.ts'

export type RetainedCostPolicy = {
  model: 'weighted-v1'
  weights: { instructions: number; content: number }
  copies?: Record<string, string>
}

export type RetainedInventory = {
  schema: 'retained-inventory-v1'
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

const scale = 1000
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
    cost.model !== 'weighted-v1' ||
    Object.keys(cost).some((key) => !['model', 'weights', 'copies'].includes(key))
  )
    throw new Error('Set policy.retainedCost.model to weighted-v1')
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
  if (copies === undefined) return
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
        Object.hasOwn(copies, canonical),
    )
  )
    throw new Error(
      'Set policy.retainedCost.copies to direct maintained Markdown copies and their canonical paths',
    )
}

export function retainedInventory(
  source: Source,
  config: Config,
  editorialDigests: ReadonlyMap<string, string>,
): RetainedInventory {
  const tokens = { implementation: 0, instructions: 0, content: 0 }
  const instructionFiles: RetainedInventory['instructionFiles'] = []
  const copyCandidates: RetainedInventory['copyCandidates'] = []
  const executable = new Set(
    source.components.filter(({ name }) => name !== '<resource>').map(({ file }) => file),
  )
  for (const { file, tokens: amount, executable: runs } of source.files) {
    if (runs || executable.has(file)) tokens.implementation += amount
    else if (authority(file)) {
      tokens.instructions += amount
      instructionFiles.push({
        path: file,
        scope: file.slice(0, Math.max(0, file.lastIndexOf('/'))) || '.',
        tokens: amount,
      })
    } else if (editorial(file) || media(file)) {
      tokens.content += amount
      const digest = editorialDigests.get(file)
      if (digest && local(file)) copyCandidates.push({ path: file, digest, tokens: amount })
    } else tokens.implementation += amount
  }
  const { maintained, exclude = [], bindings } = config
  return {
    schema: 'retained-inventory-v1',
    scope: digest(JSON.stringify([maintained, exclude, bindings])),
    policy: digest(JSON.stringify(config)),
    budgetPolicy: digest(JSON.stringify(config.policy)),
    replayBasis: replayBasis(config),
    maintained,
    excluded: exclude,
    tokens,
    instructionFiles,
    copyCandidates,
  }
}

export function weightedCost(inventory: RetainedInventory, policy: RetainedCostPolicy) {
  const { implementation, instructions, content } = inventory.tokens
  const candidates = new Map(inventory.copyCandidates.map((item) => [item.path, item]))
  const problems: string[] = []
  let derivedTokens = 0
  for (const [path, original] of Object.entries(policy.copies ?? {})) {
    const copy = candidates.get(path)
    if (!copy) continue
    const source = candidates.get(original)
    if (!source || copy.digest !== source.digest || copy.tokens !== source.tokens) {
      problems.push(`Can't verify retained copy ${path} against ${original}`)
      continue
    }
    derivedTokens += copy.tokens
  }
  const total =
    implementation * scale +
    instructions * policy.weights.instructions +
    (content - derivedTokens) * policy.weights.content
  if (!Number.isSafeInteger(total) || total < 0)
    throw new Error('Weighted retained cost exceeds the supported range')
  return { model: policy.model, units: Math.ceil(total / scale), derivedTokens, problems }
}

export function validRetainedInventory(value: unknown): value is RetainedInventory {
  if (!object(value)) return false
  const inventory = value as RetainedInventory
  const hash = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
  const amount = (value: unknown) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
  const strings = (value: unknown) =>
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  if (
    inventory.schema !== 'retained-inventory-v1' ||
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
      item.scope !== (item.path.slice(0, Math.max(0, item.path.lastIndexOf('/'))) || '.') ||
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
  return total <= inventory.tokens.content
}
