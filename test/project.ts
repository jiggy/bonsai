import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Config, Policy } from '../src/model.ts'

export function createFixture(
  sources: Record<string, string>,
  prefix: string,
  directory = tmpdir(),
) {
  mkdirSync(directory, { recursive: true })
  const root = mkdtempSync(join(directory, prefix))
  for (const [file, text] of Object.entries(sources)) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  return { root, dispose: () => rmSync(root, { recursive: true, force: true }) }
}

export function createProject(
  sources: Record<string, string>,
  policy: Partial<Policy> = {},
  prefix = 'bonsai-test-',
  directory = tmpdir(),
) {
  const { root, dispose } = createFixture(sources, prefix, directory)
  const files = [...Object.keys(sources), 'bonsai.json']
  const config: Config = {
    maintained: files,
    bindings: 'bindings.ts',
    policy: {
      bootstrap: 10000,
      bootstrapSurface: 1,
      perDoubling: 0,
      hardLimit: 10000,
      maxFeedbackMs: 15000,
      ...policy,
    },
  }
  const save = () => writeFileSync(join(root, 'bonsai.json'), JSON.stringify(config))
  save()
  return { root, files, config, save, dispose }
}
