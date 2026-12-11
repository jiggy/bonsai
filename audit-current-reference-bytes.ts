import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fingerprint, inventory } from '../../src/inventory.ts'
import type { Config, Decision, Snapshot } from '../../src/model.ts'
import { referenceSources } from '../../test/skill-references.ts'

const scratch = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(scratch, '../..')
const config = JSON.parse(readFileSync(resolve(root, 'bonsai.json'), 'utf8')) as Config
const report = JSON.parse(readFileSync(resolve(scratch, 'e9629db-exact-root-report.json'), 'utf8')) as { snapshot: Snapshot; decision: Decision }
const paths = inventory(root, config.maintained, config.exclude)
assert.deepEqual(paths, report.snapshot.source.files.map(({ file }) => file))
assert.equal(fingerprint(root, paths, config), report.snapshot.fingerprint)
const measuredByPath = new Map(report.snapshot.source.files.map(({ file, tokens }) => [file, tokens]))
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const refs = Object.entries(referenceSources).map(([source, name]) => {
  const bundlePath = 'skills/bonsai/reference/' + name
  const authored = readFileSync(resolve(root, source))
  const bundled = readFileSync(resolve(root, bundlePath))
  const rawTokens = measuredByPath.get(bundlePath)
  assert.ok(rawTokens !== undefined, bundlePath)
  return {
    source, bundlePath, rawTokens, authoredBytes: authored.length, bundledBytes: bundled.length,
    byteEqual: authored.equals(bundled), authoredDigest: digest(authored), bundledDigest: digest(bundled)
  }
})
const transformed = refs.filter(ref => !ref.byteEqual)
assert.ok(refs.find(ref => ref.source === 'docs/usage.md')?.byteEqual)
assert.ok(refs.find(ref => ref.source === 'docs/adoption.md')?.byteEqual)
assert.ok(refs.find(ref => ref.source === 'docs/verification.md')?.byteEqual)
console.log(JSON.stringify({
  candidate: 'e9629db61a87088d8538abd3e0d1515cfaff6b69',
  actualReportSha256: digest(readFileSync(resolve(scratch, 'e9629db-exact-root-report.json'))),
  measuredInventoryFingerprint: report.snapshot.fingerprint,
  allRawTokens: report.decision.retained,
  byteEqualCount: refs.filter(ref => ref.byteEqual).length,
  transformedCount: transformed.length,
  transformedRawTokens: transformed.reduce((sum, ref) => sum + ref.rawTokens, 0),
  refs
}, null, 2))
