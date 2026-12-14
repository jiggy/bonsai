import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { typeScriptProject } from '../features/support/integrations.ts'
import { collectEvidence } from '../src/evidence.ts'
import { fingerprint, inventory } from '../src/inventory.ts'
import { evaluate } from '../src/policy.ts'
import { snapshot } from '../src/project.ts'

test('one inventory traces a rendered heading and a job through their shared source', async () => {
  for (const [view, expected] of [
    ['selected', 'pass'],
    ['regression', 'reject'],
  ] as const) {
    const { root, config, dispose } = typeScriptProject(view)
    try {
      const current = await snapshot(root, config, false)
      assert.deepEqual(current.source.problems, [])
      assert.deepEqual(current.unrooted, [])
      assert.deepEqual(current.source.actions, {
        view: 'app/screen.tsx#view',
        export: 'jobs/export.ts#download',
      })
      const title = current.source.files.filter(({ file }) => file === 'app/title.ts')
      assert.equal(title.length, 1)
      assert.ok(title[0]!.tokens > 0)
      assert.deepEqual(
        current.ancestry['app/title.ts#title'],
        current.contracts.checks.map(({ id }) => id),
      )
      current.verification = { profile: 'in-process-v1', workers: 1 }
      current.evidence = await collectEvidence(
        root,
        config,
        current.contracts,
        current.fingerprint,
        current.identity,
      )
      assert.deepEqual(
        current.evidence.checks.map(({ status }) => status),
        [expected === 'pass' ? 'passed' : 'failed', 'passed'],
      )
      assert.equal(evaluate(undefined, current, config.policy).status, expected)
    } finally {
      dispose()
    }
  }
})

test('inherited configuration bytes are evidence inputs even outside retained scope', () => {
  const { root, config, dispose } = typeScriptProject('selected')
  try {
    config.maintained = config.maintained.filter((file) => file !== 'app/generated/base.json')
    const files = inventory(root, config.maintained)
    const original = fingerprint(root, files, config)
    const inherited = join(root, 'app/generated/base.json')
    writeFileSync(inherited, readFileSync(inherited, 'utf8') + '\n')
    assert.notEqual(fingerprint(root, files, config), original)
    assert.deepEqual(inventory(root, config.maintained), files)
  } finally {
    dispose()
  }
})

test('a second compiler owner and a conflicting imported view block ancestry', async () => {
  const overlap = typeScriptProject('overlapping')
  const divergence = typeScriptProject('selected')
  try {
    const current = await snapshot(overlap.root, overlap.config, false)
    assert.match(
      current.source.problems.join('\n'),
      /screen\.tsx has multiple TypeScript project owners/,
    )
    assert.equal(evaluate(undefined, current, overlap.config.policy).status, 'incomplete')

    const app = join(divergence.root, 'app/tsconfig.json')
    const jobs = join(divergence.root, 'jobs/tsconfig.json')
    const rootConfig = JSON.parse(readFileSync(app, 'utf8'))
    const jobConfig = JSON.parse(readFileSync(jobs, 'utf8'))
    rootConfig.files.push('prefix.ts')
    jobConfig.files.push('prefix.ts')
    jobConfig.compilerOptions.paths = { '@report/prefix': ['./prefix.ts'] }
    writeFileSync(app, JSON.stringify(rootConfig))
    writeFileSync(jobs, JSON.stringify(jobConfig))
    writeFileSync(join(divergence.root, 'app/prefix.ts'), 'export const prefix = "app"')
    writeFileSync(join(divergence.root, 'jobs/prefix.ts'), 'export const prefix = "job"')
    writeFileSync(
      join(divergence.root, 'app/title.ts'),
      'import { prefix } from "@report/prefix"; export const title = prefix',
    )
    const inherited = join(divergence.root, 'app/generated/base.json')
    const inheritedConfig = JSON.parse(readFileSync(inherited, 'utf8'))
    inheritedConfig.compilerOptions.paths['@report/prefix'] = ['../prefix.ts']
    writeFileSync(inherited, JSON.stringify(inheritedConfig))
    divergence.config.maintained.push('app/prefix.ts', 'jobs/prefix.ts')
    const conflict = await snapshot(divergence.root, divergence.config, false)
    assert.match(
      conflict.source.problems.join('\n'),
      /projects resolve different dependencies in app\/title\.ts/,
    )
    assert.equal(evaluate(undefined, conflict, divergence.config.policy).status, 'incomplete')
  } finally {
    overlap.dispose()
    divergence.dispose()
  }
})
