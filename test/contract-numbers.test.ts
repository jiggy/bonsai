import assert from 'node:assert/strict'
import { test } from 'node:test'
import ts from 'typescript'
import { project, write } from '../features/support/project.ts'
import { compileContracts } from '../src/contracts.ts'
import { collectDomainSteps } from '../src/domain-steps.ts'
import { assessIntent, type IntentConfig } from '../src/intent.ts'
import { runCli } from './cli.ts'

const feature = (input: string, expected: string) =>
  `@intent:readings
Feature: Sensor readings
  Scenario: Inspect a reading
    When I invoke "inspect" with {"readings":[${input}]}
    Then response "value" equals ${expected}
`

const review = {
  mode: 'review',
  purpose: 'Inspect the submitted reading',
  jobs: { inspect: 'Read sensor values' },
  commitments: { readings: { title: 'Inspect readings', jobs: ['inspect'], state: 'established' } },
} satisfies IntentConfig

for (const serial of [false, true]) {
  for (const enforce of [false, true]) {
    const profile = serial ? 'serial' : 'isolated'
    const admission = enforce ? 'approved' : 'ordinary'
    test(`Python cannot pass an ${admission} requirement by changing a nested non-finite input to null (${profile})`, () => {
      const file = 'readings.feature'
      const fixture = project(
        {
          'bindings.py': 'from readings import inspect\nactions = {"inspect": inspect}\n',
          'readings.py': 'def inspect(request):\n    return {"value": request["readings"][0]}\n',
          [file]: feature('1e400', 'null'),
        },
        {},
        { bindings: 'bindings.py' },
      )
      const check = () => {
        const result = runCli([
          'check',
          '--root',
          fixture.root,
          '--json',
          '--no-report',
          ...(serial ? ['--serial'] : []),
        ])
        assert.equal(result.error, undefined)
        return { result, report: JSON.parse(result.stdout) }
      }
      const approve = (approved: string) =>
        write(
          fixture.root,
          'bonsai.json',
          JSON.stringify({
            ...fixture.config,
            intent: { ...review, mode: 'enforce', approved: [approved] },
          }),
        )
      try {
        // The pre-fix compiler fingerprinted this exact case and approved its plan.
        if (enforce) approve('b11ac98c50fdba6c0358921f0f982ec977a81b8ff14a99ef3baec1e80fed65d4')
        const invalid = check()
        assert.equal(invalid.result.status, 2, invalid.result.stdout + invalid.result.stderr)
        assert.equal(invalid.report.decision.status, 'incomplete')
        assert.match(
          invalid.report.snapshot.contracts.problems.join('\n'),
          /readings.feature:4.*finite/,
        )
        assert.equal(invalid.report.snapshot.evidence, undefined)
        assert.equal(
          invalid.report.snapshot.timing.stages.find(
            ({ name }: { name: string }) => name === 'verification',
          ).status,
          'skipped',
        )

        const value = '{"values":[1.25,7,0,"1e400",null]}'
        const text = feature(value, value)
        write(fixture.root, file, text)
        if (enforce)
          approve(assessIntent(review, compileContracts([{ file, text }])).cases[0]!.fingerprint)
        const valid = check()
        assert.equal(valid.result.status, 0, valid.result.stdout + valid.result.stderr)
        assert.equal(valid.report.decision.status, 'pass')
        if (enforce) assert.equal(valid.report.snapshot.intent.cases[0].authorized, true)
        assert.equal(valid.report.snapshot.evidence.complete, true)
        assert.deepEqual(valid.report.snapshot.evidence.checks, [
          { id: valid.report.snapshot.contracts.checks[0].id, status: 'passed' },
        ])
      } finally {
        fixture.dispose()
      }
    })
  }
}

test('the contract compiler rejects lossy numbers in input, expected values, and domain steps', () => {
  for (const value of [
    '1e400',
    '-0.0',
    '1e-400',
    '9007199254740993',
    '9.007199254740993e15',
    '1000000000000000128',
    '100000000000000000000000',
  ]) {
    const invalid = [feature(value, 'null'), feature('null', `{"nested":[${value}]}`)]
    for (const text of invalid) {
      const contracts = compileContracts([{ file: 'readings.feature', text }])
      assert.match(
        contracts.problems.join('\n'),
        /readings.feature:[45].*(number|negative zero)/i,
        value,
      )
      assert.deepEqual(contracts.cases, [], value)
    }
  }

  const definitions = `export const steps = [
    { given: 'a sensor recorded {reading:json}', input: { reading: { parameter: 'reading' } } },
    { when: 'the reading is inspected', action: 'inspect', input: { scale: VALUE } },
    { then: 'it shows {reading:json}', observations: [
      { selector: 'value', equals: { parameter: 'reading' } },
      { selector: 'scale', equals: VALUE },
    ] },
  ]`
  const collect = (literal: string) =>
    collectDomainSteps(
      ts,
      ts.createSourceFile(
        'bindings.ts',
        definitions.replaceAll('VALUE', literal),
        ts.ScriptTarget.Latest,
        true,
      ),
      'bindings.ts',
    )
  for (const literal of [
    '[-0]',
    '[1e400]',
    '[1e-400]',
    '[9_007_199_254_740_993]',
    '[0x20000000000001]',
  ]) {
    const { definitions, problems } = collect(literal)
    assert.match(problems.join('\n'), /bindings.ts:1.*(number|negative zero)/i, literal)
    assert.deepEqual(definitions, [], literal)
  }

  const domain = collect('[1.25, 7, 0x10, 0, "-0", null, 1.25e100]')
  assert.deepEqual(domain.problems, [])
  const text = `Feature: Sensor readings
  Scenario: Inspect a reading
    Given a sensor recorded {"numbers":[0.125,9007199254740992]}
    When the reading is inspected
    Then it shows {"numbers":[0.125,9007199254740992]}
`
  for (const value of ['1e400', '-0', '9007199254740993']) {
    const invalid = compileContracts(
      [{ file: 'readings.feature', text: text.replace('0.125', value) }],
      domain.definitions,
    )
    assert.match(invalid.problems.join('\n'), /readings.feature:3.*(number|negative zero)/i, value)
    assert.deepEqual(invalid.cases, [], value)
  }
  const valid = compileContracts([{ file: 'readings.feature', text }], domain.definitions)
  const scale = [1.25, 7, 16, 0, '-0', null, 1.25e100]
  const reading = { numbers: [0.125, 9007199254740992] }
  assert.deepEqual(valid.problems, [])
  const action = valid.cases[0]!.steps[0]!
  assert.equal(action.kind, 'action')
  assert.deepEqual(action.input, { reading, scale })
  assert.deepEqual(
    valid.checks.map(({ selector, expected }) => [selector, expected]),
    [
      ['value', reading],
      ['scale', scale],
    ],
  )
})
