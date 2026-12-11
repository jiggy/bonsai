import type { TestContext } from 'node:test'
import type { Decision, Policy } from '../src/model.ts'
import { createProject } from './project.ts'

export const reportVerdicts = [
  { outcome: 'pass', checkExit: 0, deliveryFailureExit: 1 },
  { outcome: 'reject', checkExit: 1, deliveryFailureExit: 1 },
  { outcome: 'incomplete', checkExit: 2, deliveryFailureExit: 2 },
] as const

export const previousReport = '<!doctype html><title>Previous complete report</title>'

export function reportProject(
  test: TestContext,
  sources: Record<string, string> = { 'bindings.ts': 'export const actions = {}\n' },
  policy?: Partial<Policy>,
  prefix?: string,
) {
  const project = createProject(sources, policy, prefix)
  test.after(project.dispose)
  return project.root
}

export function readinessProject(
  test: TestContext,
  outcome: Decision['status'],
  app: string,
  options: { missing: 'registration' | 'scenario'; modulePackage?: boolean; prefix: string },
) {
  const missingRegistration = outcome === 'incomplete' && options.missing === 'registration'
  const missingScenario = outcome === 'incomplete' && options.missing === 'scenario'
  return reportProject(
    test,
    {
      ...(options.modulePackage ? { 'package.json': '{"type":"module"}\n' } : {}),
      'app.ts': app,
      'bindings.ts': `import { ready } from './app.ts'
export const actions = { ${missingRegistration ? 'uncontracted' : 'ready'}: ready }
`,
      'ready.feature':
        `Feature: Readiness
Scenario: Read the current status
 When I invoke "ready" with {}
 Then response "status" equals "ok"
` +
        (missingScenario
          ? `Scenario: A required action is not connected
 When I invoke "unbound" with {}
 Then response "status" equals "ok"
`
          : ''),
    },
    outcome === 'reject' ? { bootstrap: 0, hardLimit: 0 } : {},
    options.prefix,
  )
}
