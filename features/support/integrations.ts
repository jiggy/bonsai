import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { observedRequirements } from './basic.ts'
import { invoke } from './cli.ts'
import { project, write } from './project.ts'

type PublisherInput = {
  case: 'publisher'
  examples?: number
  missing?: 'sample' | 'materials'
}

type HttpInput = { case: 'http-route'; route: 'creates-order' | 'absent' | 'replies-ok' }
type TypeScriptInput = { case: 'typescript'; view: 'selected' | 'overlapping' | 'regression' }

export function typeScriptProject(view: TypeScriptInput['view']) {
  const runtime = 'app/tsconfig.json'
  const alternative = 'app/preview.json'
  const projects = [runtime, 'jobs/tsconfig.json']
  if (view === 'overlapping') projects.push(alternative)
  const installed = {
    'app/node_modules/@check/render/package.json': JSON.stringify({
      name: '@check/render',
      type: 'module',
      exports: {
        './jsx-runtime': { types: './jsx.d.ts', default: './jsx.js' },
        './jsx-dev-runtime': './jsx.js',
      },
    }),
    'app/node_modules/@check/render/jsx.d.ts':
      'export namespace JSX { interface Element { text: string } interface IntrinsicElements { h1: { children: string } } }',
    'app/node_modules/@check/render/jsx.js':
      'export const jsx = (tag, props) => ({ text: tag + ":" + props.children }); export const jsxs = jsx; export const jsxDEV = jsx',
  }
  const sources = {
    'report.feature': `Feature: An inventory report
  Scenario: Display a report heading
    When I invoke "view" with {}
    Then response "text" equals "h1:inventory"
  Scenario: Name the report that a background job exports
    When I invoke "export" with {}
    Then response "text" equals "csv:inventory"
`,
    'bindings.ts': `import { view } from './app/screen.tsx'
import { download } from './jobs/export.ts'
export const actions = { view: view, 'export': download }
`,
    'app/generated/base.json': JSON.stringify({
      compilerOptions: {
        target: 'ESNext',
        module: 'Preserve',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        jsxImportSource: '@check/render',
        allowImportingTsExtensions: true,
        paths: { '@report/title': ['../title.ts'] },
      },
    }),
    [runtime]: JSON.stringify({
      extends: './generated/base.json',
      files: ['screen.tsx', 'title.ts'],
    }),
    [alternative]: JSON.stringify({
      extends: './tsconfig.json',
      compilerOptions: { jsxImportSource: '@check/alternate' },
    }),
    'jobs/tsconfig.json': JSON.stringify({
      compilerOptions: {
        target: 'ES2023',
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        allowImportingTsExtensions: true,
      },
      files: ['export.ts'],
    }),
    'app/title.ts': 'export const title = "inventory"',
    'app/screen.tsx': `import { title } from '@report/title'
function Heading() { return <h1>{${view === 'regression' ? "'summary' + title.slice(0, 0)" : 'title'}}</h1> }
export function view() { return Heading() }
`,
    'jobs/export.ts': `import { title } from '../app/title.ts'
export function download() { return { text: 'csv:' + title } }
`,
  }
  const fixture = project({ ...sources, ...installed }, {}, { maintained: Object.keys(sources) })
  const config = { ...fixture.config, typescript: { projects, runtime } }
  write(fixture.root, 'bonsai.json', JSON.stringify(config))
  return { ...fixture, config }
}

export function httpRouteProject() {
  const fixture = project({
    'orders.feature': `Feature: Submit an order over HTTP
  Scenario: Create an order
    When I invoke "POST /orders" with {"quantity": 1}
    Then response "status" equals 201
    And response "body.quantity" equals 1
`,
    'bindings.ts': `import { submit } from './bridge.ts'
export const actions = { 'POST /orders': submit }
`,
    'bridge.ts': `import { POST as postOrders } from './routes/orders+api.ts'
export async function submit(input: unknown) {
  const request = new Request('http://localhost/orders', { method: 'POST', body: JSON.stringify(input) })
  const reply = await postOrders(request)
  return { status: reply.status, body: await reply.json() }
}
`,
    'routes/orders+api.ts': "export { create as POST } from '../orders.ts'\n",
    'orders.ts': `export async function create(request: Request) {
  const { quantity } = await request.json()
  return Response.json({ quantity }, { status: 201 })
}
`,
  })
  const { maintained } = fixture.config
  write(
    fixture.root,
    'bonsai.json',
    JSON.stringify({
      ...fixture.config,
      maintained: [...maintained.filter((path) => !path.startsWith('routes/')), 'routes'],
      httpRoutes: { root: 'routes', suffix: '+api.ts', actions: ['POST /orders'] },
    }),
  )
  return fixture
}

function checkHttpIntegration(input: HttpInput) {
  const fixture = httpRouteProject()
  try {
    if (input.route === 'absent') rmSync(join(fixture.root, 'routes/orders+api.ts'))
    else if (input.route === 'replies-ok') {
      const source = readFileSync(join(fixture.root, 'orders.ts'), 'utf8')
      write(fixture.root, 'orders.ts', source.replace('status: 201', 'status: 200'))
    }
    return invoke(['check', '--root', fixture.root, '--no-report'])
  } finally {
    fixture.dispose()
  }
}

export function checkIntegrations(input: PublisherInput | HttpInput | TypeScriptInput) {
  if (input.case === 'typescript') {
    const fixture = typeScriptProject(input.view)
    try {
      return invoke(['check', '--root', fixture.root])
    } finally {
      fixture.dispose()
    }
  }
  if (input.case === 'http-route') return checkHttpIntegration(input)
  const fixture = project({
    'publisher.feature': [
      'Feature: Commission a useful pilot',
      ...Array.from(
        { length: input.examples ?? 1 },
        (_, index) => `  Scenario: Commission ${index + 1}
    Given a publisher has chosen "daily practice"
    When they commission a pilot
    Then they receive a sample and its practice materials`,
      ),
      '',
    ].join('\n'),
    'bindings.ts': `import { pilot } from './publisher.ts'
export const actions = { pilot: pilot }
export const steps = [
  { given: 'a publisher has chosen {problem:string}', input: { problem: { parameter: 'problem' } } },
  { when: 'they commission a pilot', action: 'pilot' },
  { then: 'they receive a sample and its practice materials', observations: [
    { selector: 'sample.available', equals: true },
    { selector: 'materials.available', equals: true },
  ] },
]
`,
    'publisher.ts': `import { appendFileSync } from 'node:fs'
export function pilot(input: { problem: string }) {
  appendFileSync(new URL('./commissions.jsonl', import.meta.url), JSON.stringify(input.problem) + '\\n')
  return {
    sample: { available: ${input.missing === 'sample' ? 'false' : 'input.problem.length > 0'} },
    materials: { available: ${input.missing === 'materials' ? 'false' : 'input.problem.length > 0'} },
  }
}
`,
  })
  try {
    const report = invoke(['check', '--serial', '--root', fixture.root, '--no-report'])
    const log = join(fixture.root, 'commissions.jsonl')
    const inputValues = existsSync(log)
      ? readFileSync(log, 'utf8')
          .trim()
          .split('\n')
          .map((line) => JSON.parse(line))
      : []
    return { ...report, invocationCount: inputValues.length, inputValues }
  } finally {
    fixture.dispose()
  }
}

export function explainIntegrations(input: { target: string }) {
  const fixture = project({
    'pilot.feature': `Feature: Commission through a named route
  Scenario: Prepare a pilot
    When I invoke "pilot" with {}
    Then response "status" equals "ready"
`,
    'bindings.ts': `import { pilot } from './handler.ts'
export const actions = { pilot: pilot }
`,
    'handler.ts': `import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
writeFileSync(new URL('./application-loaded', import.meta.url), 'loaded')
export function pilot(input: unknown) {
  writeFileSync(new URL('./handler-executed', import.meta.url), 'executed')
  const child = spawnSync('jig', ['run', 'binding:pilot', '--input', JSON.stringify(input), '--json'], {
    cwd: new URL('./', import.meta.url), encoding: 'utf8',
  })
  if (child.error) throw child.error
  if (child.status !== 0) throw new Error(child.stderr)
  return JSON.parse(child.stdout)
}
`,
    'jig.ts': `import { defineJig, discover } from '@jigging/jig'
export default defineJig({ flows: discover('./flows'), bindings: discover('./bindings') })
`,
    'bindings/pilot.ts': `import { defineBinding } from '@jigging/jig'
export default defineBinding({ package: 'flows/pilot' })
`,
    'flows/pilot/FLOW.ts': `import { handle } from '@jigging/flow'
import { execute } from './method.ts'
await handle(execute)
`,
    'flows/pilot/method.ts': `import { writeFileSync } from 'node:fs'
import { createMaterials } from './materials.ts'
writeFileSync(new URL('../../application-loaded', import.meta.url), 'loaded')
export async function execute() {
  return { outcome: 'done', output: { status: createMaterials() } }
}
`,
    'flows/pilot/materials.ts': `export function createMaterials() { return 'ready' }
`,
    'flows/unrelated/method.ts': `export async function execute() { return { outcome: 'done' } }
`,
  })
  try {
    // Type-only stand-ins make this static boundary inspectable without installing or running Jig.
    write(
      fixture.root,
      'node_modules/@jigging/jig/package.json',
      '{"name":"@jigging/jig","version":"0.0.0-spec","type":"module","types":"index.d.ts"}',
    )
    write(
      fixture.root,
      'node_modules/@jigging/jig/index.d.ts',
      'export declare function discover(pattern: string): string[];\n' +
        'export declare function defineJig(config: unknown): unknown;\n' +
        'export declare function defineBinding(config: unknown): unknown;\n',
    )
    write(
      fixture.root,
      'node_modules/@jigging/flow/package.json',
      '{"name":"@jigging/flow","version":"0.0.0-spec","type":"module","types":"index.d.ts"}',
    )
    write(
      fixture.root,
      'node_modules/@jigging/flow/index.d.ts',
      'export declare function handle(handler: () => Promise<unknown>): Promise<void>;\n',
    )
    const report = invoke(['explain', input.target, '--root', fixture.root])
    return {
      ...report,
      requirements:
        report.components &&
        observedRequirements(
          report.components.flatMap(
            (component: { checks: { action: string; selector: string; expected: unknown }[] }) =>
              component.checks,
          ),
        ),
      applicationLoaded: existsSync(join(fixture.root, 'application-loaded')),
      handlerExecuted: existsSync(join(fixture.root, 'handler-executed')),
    }
  } finally {
    fixture.dispose()
  }
}
