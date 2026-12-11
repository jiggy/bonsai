import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { Contracts, Verification } from './model.ts'

type OutputPaths = { start: string; document: string; chunk: string }
export type OnePageJourneys = { manifestDigest: string; actions: Record<string, OutputPaths> }
type OutputDigests = { documentDigest: string; chunkDigest: string }
export type OnePageBuild = { manifestDigest: string; outputs: Record<string, OutputDigests> }
export type OnePageEvidence = OnePageBuild & { verified: string[] }
export type JourneyChallenge = {
  nonce: string
  action: string
  start: string
  destination: string
  fingerprint: string
  profile: Verification['profile']
  verifier: string
}

// The public response selector grammar cannot address this technical value.
export const journeySelector = 'one-page-journey'
export const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const digest = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export function validOnePageJourneys(value: unknown): value is OnePageJourneys {
  return (
    record(value) &&
    digest(value.manifestDigest) &&
    record(value.actions) &&
    Object.values(value.actions).every(
      (item) =>
        record(item) &&
        typeof item.start === 'string' &&
        typeof item.document === 'string' &&
        typeof item.chunk === 'string',
    )
  )
}

export function validOnePageEvidence(value: unknown): value is OnePageEvidence {
  return (
    record(value) &&
    digest(value.manifestDigest) &&
    record(value.outputs) &&
    Object.values(value.outputs).every(
      (item) => record(item) && digest(item.documentDigest) && digest(item.chunkDigest),
    ) &&
    Array.isArray(value.verified) &&
    value.verified.every((id) => typeof id === 'string')
  )
}

export const journeyOccurrence = (scenario: string, index: number) => `${scenario}:${index + 1}`

export function requiredOnePageJourneys(contracts: Contracts, journeys?: OnePageJourneys) {
  const required = new Map<string, string>()
  if (journeys)
    for (const { id, steps } of contracts.cases)
      for (const [index, step] of steps.entries())
        if (step.kind === 'action' && Object.hasOwn(journeys.actions, step.action))
          required.set(journeyOccurrence(id, index), step.action)
  return required
}

export function captureOnePageBuild(
  root: string,
  manifest: string,
  journeys: OnePageJourneys,
  actions: Iterable<string>,
  deadline: number,
  signal?: AbortSignal,
): OnePageBuild {
  const physicalRoot = realpathSync(root)
  const digests = new Map<string, string>()
  const read = (file: string) => {
    if (signal?.aborted || performance.now() >= deadline)
      throw new Error('Verification feedback deadline expired or interrupted')
    const saved = digests.get(file)
    if (saved) return saved
    const path = resolve(root, file)
    if (
      !lstatSync(path, { throwIfNoEntry: false })?.isFile() ||
      realpathSync(path) !== resolve(physicalRoot, file)
    )
      throw new Error(
        `One build input ${file} is missing or isn't a regular file. Rebuild without symlinks`,
      )
    const hash = sha256(readFileSync(path))
    digests.set(file, hash)
    return hash
  }
  const manifestDigest = read(manifest)
  if (manifestDigest !== journeys.manifestDigest)
    throw new Error(`One build manifest changed during analysis: ${manifest}`)
  const outputs: OnePageBuild['outputs'] = Object.create(null)
  for (const action of new Set(actions)) {
    const { document, chunk } = journeys.actions[action]!
    outputs[action] = { documentDigest: read(document), chunkDigest: read(chunk) }
  }
  if (signal?.aborted || performance.now() >= deadline)
    throw new Error('Verification feedback deadline expired or interrupted')
  return { manifestDigest, outputs }
}

export function matchesOnePageReceipt(
  value: unknown,
  journey: JourneyChallenge,
  build: OnePageBuild,
): boolean {
  const output = build.outputs[journey.action]!
  if (
    !record(value) ||
    !isDeepStrictEqual(value.journey, journey) ||
    value.manifestDigest !== build.manifestDigest ||
    value.documentDigest !== output.documentDigest ||
    value.chunkDigest !== output.chunkDigest ||
    typeof value.opened !== 'string' ||
    typeof value.activatedHref !== 'string' ||
    typeof value.arrivedUrl !== 'string'
  )
    return false
  const opened = URL.parse(value.opened)
  const clicked = URL.parse(value.activatedHref)
  const arrived = URL.parse(value.arrivedUrl)
  return Boolean(
    opened &&
      clicked &&
      arrived &&
      (opened.protocol === 'http:' || opened.protocol === 'https:') &&
      opened.protocol === clicked.protocol &&
      clicked.protocol === arrived.protocol &&
      opened.origin === clicked.origin &&
      clicked.origin === arrived.origin &&
      opened.pathname === journey.start &&
      clicked.pathname === journey.destination &&
      clicked.pathname === arrived.pathname &&
      clicked.search === arrived.search,
  )
}
