import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../../skills/bonsai/scripts/trial-rule.ts', import.meta.url))

function runRule(root: string, args: string[]) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 5000,
  })
  if (result.error) throw result.error
  if (result.status === null) throw new Error(`Trial rule helper stopped: ${result.signal}`)
  return { ...result, status: result.status }
}

export function trialRule(input: {
  rule: string
  changedNote?: string
  savedCopy?: 'changed' | 'missing'
  saveAgain?: boolean
}) {
  const root = mkdtempSync(join(tmpdir(), 'bonsai-trial-rule-'))
  try {
    const working = join(root, 'rule.md')
    const saved = join(root, 'saved rule.md')
    writeFileSync(working, input.rule)
    const original = runRule(root, ['save', working, saved])
    if (original.status !== 0) throw new Error(original.stderr)
    if (input.changedNote) writeFileSync(working, input.changedNote)

    if (input.saveAgain) {
      const result = runRule(root, ['save', working, saved])
      return { exitCode: result.status, savedRule: readFileSync(saved, 'utf8') }
    }

    if (input.savedCopy === 'missing') unlinkSync(saved)
    if (input.savedCopy === 'changed') writeFileSync(saved, 'Require improvement of 10 points.')
    const result = runRule(root, ['read', saved, original.stdout.trim()])
    return { exitCode: result.status, rule: result.stdout }
  } finally {
    rmSync(root, { force: true, recursive: true })
  }
}
