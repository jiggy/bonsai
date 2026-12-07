import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { displayWidth } from '../src/cli-interface.ts'
import { cliEnvironment, executable, runCli } from './cli.ts'
import { createProject } from './project.ts'
import { characters, hasPty, quote } from './terminal.ts'

function fixture() {
  return createProject({
    'handler.ts': `import { middle } from './subject.ts'
throw new Error('explain must not load application modules')
export function order() { return middle() }
`,
    'subject.ts': `export function middle() { return subject() }
export function subject() { return { status: 'ok' } }
export function unused() { return 'unused' }
`,
    'bindings.ts': `import { order } from './handler.ts'
export const actions = { order: order }
`,
    'unit.test.ts': `import { subject } from './subject.ts'
import { assertValue } from './assertions.test.ts'
export function checksSubject() { return assertValue(subject()) }
`,
    'assertions.test.ts': 'export function assertValue(value: unknown) { return value }\n',
    'orders.feature': `Feature: Orders
Scenario Outline: Place an order
 When I invoke "order" with {"quantity": <quantity>}
 Then response "status" equals "ok"
 Examples:
 | quantity |
 | 1 |
 | 2 |
 | 3 |
`,
  })
}

function run(root: string, target: string, args: string[] = [], tty = false) {
  const command = [process.execPath, executable, 'explain', target, '--root', root, ...args]
  const options = {
    encoding: 'utf8' as const,
    timeout: 20000,
    env: cliEnvironment({
      NO_COLOR: '',
      BONSAI_NO_COLOR: '',
      FORCE_COLOR: '',
      TERM: 'xterm-256color',
      COLUMNS: '40',
      LANG: 'C.UTF-8',
      LC_ALL: 'C.UTF-8',
    }),
  }
  const result = tty
    ? spawnSync('script', ['-qefc', command.map(quote).join(' '), '/dev/null'], options)
    : runCli(['explain', target, '--root', root, ...args], options)
  assert.equal(result.error, undefined, String(result.error))
  assert.equal(result.status, 0, result.stderr || result.stdout)
  return { stdout: result.stdout.replaceAll('\r\n', '\n'), stderr: result.stderr }
}

test('human explanations show static contract routes and test subjects without running handlers', () => {
  const project = fixture()
  try {
    const result = run(project.root, 'assertions.test.ts#assertValue', ['--output', 'human'])
    assert.equal(result.stderr, '')
    const output = result.stdout.replace(/\s+/g, ' ')
    assert.match(output, /Contract: order \/ status/)
    assert.match(
      output,
      /Path to subject: handler.ts#order → subject.ts#middle → subject.ts#subject/,
    )
    assert.match(output, /Static test subject: subject.ts#subject/)
    assert.match(output, /References: unit.test.ts#checksSubject → subject.ts#subject/)
    assert.match(output, /Support: unit.test.ts#checksSubject → assertions.test.ts#assertValue/)
    assert.match(output, /Explain doesn't run handlers or supporting tests/)
    const registry = run(project.root, 'bindings.ts#actions', ['--output', 'human'])
    assert.match(registry.stdout.replace(/\s+/g, ' '), /Registry: bindings.ts#actions/)
    assert.doesNotMatch(registry.stdout, /Path: bindings.ts#actions.*handler.ts/)
  } finally {
    project.dispose()
  }
})

test('human path limits keep complete machine facts and stable plain columns', () => {
  const project = fixture()
  try {
    const bounded = run(project.root, 'subject.ts#subject', ['--output', 'human', '--limit', '1'])
    assert.equal((bounded.stdout.match(/Contract:/g) ?? []).length, 1)
    assert.match(bounded.stdout.replace(/\s+/g, ' '), /Showing 1 of 3 contract paths/)
    const all = run(project.root, 'subject.ts#subject', ['--output', 'human', '--limit', '0'])
    assert.equal((all.stdout.match(/Contract:/g) ?? []).length, 3)
    assert.doesNotMatch(all.stdout, /Showing /)
    const machine = run(project.root, 'subject.ts#subject', ['--json', '--limit', '1'])
    assert.equal(JSON.parse(machine.stdout).components[0].contractPaths.length, 3)
    assert.doesNotMatch(machine.stdout, /\x1b\[/)
    const plain = run(project.root, 'subject.ts#subject', ['--plain', '--limit', '1'])
    assert.equal(plain.stdout.trimEnd().split('\t').length, 4)
    assert.doesNotMatch(plain.stdout, /Contract:|Path:|\x1b\[/)
  } finally {
    project.dispose()
  }
})

test('terminal path values stay primary through narrow wrapping and structure stays muted', {
  skip: !hasPty,
}, () => {
  const project = fixture()
  try {
    const result = run(project.root, 'subject.ts#subject', ['--limit', '1'], true)
    const plain = stripVTControlCharacters(result.stdout)
    const visible = characters(result.stdout)
    for (const phrase of ['handler.ts#order', 'subject.ts#middle', 'subject.ts#subject']) {
      const index = plain.indexOf(phrase, plain.indexOf('Path:'))
      assert.ok(index >= 0, plain)
      for (const character of visible.slice(index, index + phrase.length)) {
        assert.equal(character.color, 37, phrase)
        assert.equal(character.dim, false, phrase)
      }
    }
    assert.ok(plain.includes('\n     subject.ts#middle'), plain)
    assert.ok(visible.some((character) => character.value === '├' && character.color === 90))
    for (const line of plain.trimEnd().split('\n')) assert.ok(displayWidth(line) <= 40, line)
  } finally {
    project.dispose()
  }
})

test('a wrapped unknown commitment keeps its warning role in an intent explanation', {
  skip: !hasPty,
}, () => {
  const project = fixture()
  try {
    const config = join(project.root, 'bonsai.json')
    writeFileSync(
      config,
      JSON.stringify({
        ...JSON.parse(readFileSync(config, 'utf8')),
        intent: {
          mode: 'review',
          purpose: 'Let customers order the items they need for pickup',
          jobs: { order: 'Submit an accurate order' },
          commitments: {},
        },
      }),
    )
    const feature = join(project.root, 'orders.feature')
    writeFileSync(feature, '@intent:legacy-checkout\n' + readFileSync(feature, 'utf8'))
    const output = run(project.root, 'subject.ts#subject', ['--limit', '1'], true).stdout
    const plain = stripVTControlCharacters(output)
    const warning = /Unknown product commitment\n\s+"legacy-checkout"/.exec(plain)
    assert.ok(warning, plain)
    const visible = characters(output)
    for (const phrase of ['Unknown product commitment', '"legacy-checkout"']) {
      const start = plain.indexOf(phrase, warning.index)
      assert.ok(start >= 0, plain)
      for (const character of visible.slice(start, start + phrase.length)) {
        assert.equal(character.color, 33, phrase)
        assert.equal(character.dim, false, phrase)
      }
    }
    for (const line of plain.trimEnd().split('\n')) assert.ok(displayWidth(line) <= 40, line)
  } finally {
    project.dispose()
  }
})

test('verbose intent explanations show recorded evidence through graduation', () => {
  const project = fixture()
  try {
    const config = join(project.root, 'bonsai.json')
    const baseline = JSON.parse(readFileSync(config, 'utf8'))
    const target = 'assertions.test.ts#assertValue'
    const args = ['--output', 'human', '--limit', '1']
    const hypothesis = 'Pickup customers can review their order before submitting it'
    const review = 'Discuss the result with order owners'
    const reviewSource = 'Pickup pilot interviews recorded by order owners'
    const limitations = 'The pilot included weekday pickup customers at one store'
    const configure = (state: string, evidence?: object) =>
      writeFileSync(
        config,
        JSON.stringify({
          ...baseline,
          intent: {
            mode: 'review',
            purpose: 'Let customers order the items they need for pickup',
            jobs: { order: 'Submit an accurate order' },
            commitments: {
              checkout: {
                title: 'Place an order',
                jobs: ['order'],
                state,
                bet: { hypothesis, review, evidence },
              },
            },
          },
        }),
      )
    const feature = join(project.root, 'orders.feature')
    writeFileSync(feature, '@intent:checkout\n' + readFileSync(feature, 'utf8'))

    configure('experimental')
    const pending = run(project.root, target, [...args, '--verbose']).stdout.replace(/\s+/g, ' ')
    assert.match(pending, /Experiment review pending/)
    assert.doesNotMatch(pending, /Evidence (?:status|source|limitations):/)
    assert.ok(pending.includes(`Hypothesis: ${hypothesis}`), pending)

    configure('experimental', { status: 'contradicted', source: reviewSource })
    const colored = runCli(['explain', target, '--root', project.root, ...args, '--verbose'], {
      env: cliEnvironment({
        NO_COLOR: '',
        BONSAI_NO_COLOR: '',
        FORCE_COLOR: '1',
        COLUMNS: '32',
        TERM: 'xterm-256color',
      }),
    })
    assert.equal(colored.status, 0, colored.stderr)
    assert.equal(colored.stderr, '')
    const plain = stripVTControlCharacters(colored.stdout)
    const warning = /Evidence status:\n\s+contradicted/.exec(plain)
    assert.ok(warning, plain)
    assert.doesNotMatch(plain, /Evidence limitations:/)
    assert.ok(plain.replace(/\s+/g, ' ').includes(`Evidence source: ${reviewSource}`), plain)
    const visible = characters(colored.stdout)
    for (const phrase of ['Evidence status:', 'contradicted']) {
      const start = plain.indexOf(phrase, warning.index)
      for (const character of visible.slice(start, start + phrase.length)) {
        assert.equal(character.color, 33, phrase)
        assert.equal(character.dim, false, phrase)
      }
    }
    for (const line of plain.trimEnd().split('\n')) assert.ok(displayWidth(line) <= 32, line)

    const evidence = { status: 'supported', source: reviewSource, limitations }
    for (const state of ['experimental', 'established']) {
      configure(state, evidence)
      const result = run(project.root, target, [...args, '--verbose'])
      assert.equal(result.stderr, '')
      const output = result.stdout.replace(/\s+/g, ' ')
      assert.ok(output.includes(`Place an order (${state})`), output)
      assert.ok(output.includes(`Hypothesis: ${hypothesis}`), output)
      assert.ok(output.includes('Evidence status: supported'), output)
      assert.ok(output.includes(`Evidence source: ${reviewSource}`), output)
      assert.ok(output.includes(`Evidence limitations: ${limitations}`), output)
      assert.equal(output.includes(`Review condition: ${review}`), state === 'experimental')
      assert.match(output, /Static test subject: subject\.ts#subject/)
      assert.match(output, /Explain doesn't run handlers or supporting tests/)
    }

    const ordinary = run(project.root, target, args).stdout.replace(/\s+/g, ' ')
    assert.match(ordinary, /Place an order \(established\)/)
    assert.doesNotMatch(ordinary, /Hypothesis:|Evidence (?:status|source|limitations):/)
  } finally {
    project.dispose()
  }
})

test('enforcing explanations warn about scope while preserving authored paths and exit status', () => {
  const project = fixture()
  try {
    const config = join(project.root, 'bonsai.json')
    writeFileSync(
      config,
      JSON.stringify({
        ...JSON.parse(readFileSync(config, 'utf8')),
        intent: {
          mode: 'enforce',
          purpose: 'Let customers order the items they need for pickup',
          jobs: { order: 'Submit an accurate order' },
          commitments: {
            checkout: { title: 'Place an order', jobs: ['order'], state: 'established' },
          },
          approved: ['0'.repeat(64)],
        },
      }),
    )
    const feature = join(project.root, 'orders.feature')
    writeFileSync(feature, '@intent:checkout\n' + readFileSync(feature, 'utf8'))
    const configResult = runCli(['config', 'show', '--root', project.root, '--output', 'human'])
    assert.equal(configResult.status, 0, configResult.stderr)
    assert.match(configResult.stdout, /Product intent: enforce/)
    assert.match(configResult.stdout, /checkout \(established\)/)
    assert.match(configResult.stdout, /Scenarios in approved plan: 1/)

    const target = 'subject.ts#subject'
    const human = run(project.root, target, ['--output', 'human', '--limit', '0', '--verbose'])
    assert.equal(human.stderr, '')
    const expanded = human.stdout.replace(/\s+/g, ' ')
    assert.match(expanded, /0 of 3 authored scenarios authorized/)
    assert.match(expanded, /Scope rejection .*outside the reviewed intent plan/)
    assert.match(expanded, /1 approved scenario is missing or changed/)
    assert.equal((human.stdout.match(/Contract: order \/ status/g) ?? []).length, 3)
    assert.equal((human.stdout.match(/expected "ok"/g) ?? []).length, 3)

    const machine = JSON.parse(run(project.root, target, ['--json']).stdout)
    assert.equal(
      machine.intent.cases.filter((entry: { authorized: boolean }) => entry.authorized).length,
      0,
    )
    assert.equal(machine.components[0].contractPaths.length, 3)

    const colored = runCli(
      ['explain', target, '--root', project.root, '--output', 'human', '--limit', '1'],
      {
        env: cliEnvironment({
          NO_COLOR: '',
          BONSAI_NO_COLOR: '',
          FORCE_COLOR: '1',
          COLUMNS: '40',
          TERM: 'xterm-256color',
        }),
      },
    )
    assert.equal(colored.status, 0, colored.stderr)
    const plain = stripVTControlCharacters(colored.stdout)
    const warning = /Scope rejection[^\n]*\n\s+order" \(orders\.feature:0\)/.exec(plain)
    assert.ok(warning, plain)
    const visible = characters(colored.stdout)
    for (const phrase of ['Scope rejection', 'order" (orders.feature:0)']) {
      const start = plain.indexOf(phrase, warning.index)
      for (const character of visible.slice(start, start + phrase.length)) {
        assert.equal(character.color, 33, phrase)
        assert.equal(character.dim, false, phrase)
      }
    }
    for (const line of plain.trimEnd().split('\n')) assert.ok(displayWidth(line) <= 40, line)
  } finally {
    project.dispose()
  }
})
