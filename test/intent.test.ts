import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compileContracts } from '../src/contracts.ts'
import { assessIntent, authorizedChecks, type IntentConfig } from '../src/intent.ts'
import { invoke } from '../features/support/cli.ts'
import { project, write } from '../features/support/project.ts'

const ordering = '@intent:checkout\nFeature: Ordering\n'
const accept = `Scenario: Accept a positive quantity
  When I invoke "place-order" with {"quantity": 1}
  Then response "items[0].price" equals 10
`
const reject = `Scenario: Reject zero quantity
  When I invoke "place-order" with {"quantity": 0}
  Then response "items[1].price" equals 0
`
const review = {
  mode: 'review',
  purpose: 'Let customers place accurate orders',
  jobs: { order: 'Submit an order' },
  commitments: {
    checkout: { title: 'Use required order rules', jobs: ['order'], state: 'established' },
  },
} satisfies IntentConfig

function contracts(content: string, file = 'orders.feature') {
  const compiled = compileContracts([{ file, text: ordering + content }])
  assert.deepEqual(compiled.problems, [])
  return compiled
}

test('footprints protect concrete outcomes and order, independent of feature location and prose', () => {
  const original = contracts(accept + reject)
  const approved = assessIntent(review, original).cases.map((entry) => entry.fingerprint)
  const policy = { ...review, mode: 'enforce', approved } satisfies IntentConfig
  const renamed = contracts(
    accept.replace('Accept a positive quantity', 'Accept the order') + reject,
    'checkout.feature',
  )
  assert.deepEqual(assessIntent(policy, renamed).violations, [])

  const changed = contracts(accept + reject.replace('equals 0', 'equals 10'))
  assert.deepEqual(changed.pairs, original.pairs)
  const result = assessIntent(policy, changed)
  assert.equal(authorizedChecks(result).size, 1)
  assert.equal(result.pairs.length, 1)
  assert.equal(result.violations.length, 2)

  const reordered = assessIntent(policy, contracts(reject + accept))
  assert.equal(authorizedChecks(reordered).size, 2)
  assert.match(reordered.violations[0]!, /execution order differs/)
  const repeated = assessIntent(policy, contracts(accept + reject + accept))
  assert.equal(authorizedChecks(repeated).size, 2)
  assert.equal(repeated.pairs.length, 1)
  assert.equal(repeated.violations.length, 1)
})

test('a protected transition only accepts the reviewed replacement and cannot replay the old plan', () => {
  const previous = contracts(accept + reject)
  const replacement = contracts(accept)
  const policy = {
    ...review,
    mode: 'enforce',
    approved: assessIntent(review, previous).cases.map((entry) => entry.fingerprint),
    transition: assessIntent(review, replacement).cases.map((entry) => entry.fingerprint),
  } satisfies IntentConfig
  assert.equal(assessIntent(policy, replacement).violations.length, 1)
  assert.deepEqual(assessIntent(policy, previous, previous).violations, [])
  assert.deepEqual(assessIntent(policy, replacement, previous).violations, [])
  assert.deepEqual(assessIntent(policy, replacement, replacement).violations, [])
  const rejected = assessIntent(policy, previous, replacement)
  assert.equal(rejected.violations.length, 1)
  assert.deepEqual(rejected.pairs, replacement.pairs)
  assert.equal(authorizedChecks(rejected).size, 1)
  assert.equal(assessIntent(policy, replacement, contracts(reject)).problems.length, 1)
})

test('a protected transition cannot drop the final case for an active obligation', () => {
  const previous = contracts(accept + '@intent:pickup\n' + reject)
  const replacement = contracts(accept)
  const policy = {
    ...review,
    mode: 'enforce',
    approved: assessIntent(review, previous).cases.map((entry) => entry.fingerprint),
    transition: assessIntent(review, replacement).cases.map((entry) => entry.fingerprint),
    commitments: {
      ...review.commitments,
      pickup: {
        ...review.commitments.checkout,
        state: 'retiring',
        obligation: 'Keep rejecting zero quantities while the old pickup client is supported',
        retirement: 'Confirm the remaining pickup clients have migrated',
      },
    },
  } satisfies IntentConfig
  assert.deepEqual(assessIntent(policy, previous, previous).violations, [])
  const result = assessIntent(policy, replacement, previous)
  assert.deepEqual(result.uncoveredObligations, ['pickup'])
  assert.equal(result.violations.length, 1)
  assert.equal(result.missingApproved, 0)
  assert.deepEqual(result.pairs, replacement.pairs)
  const released = {
    ...policy.commitments.pickup,
    state: 'retired' as const,
    obligation: undefined,
  }
  assert.deepEqual(
    assessIntent(
      { ...policy, commitments: { ...policy.commitments, pickup: released } },
      replacement,
      previous,
    ).violations,
    [],
  )
})

test('a retired link can remain for history when another live commitment owns the behavior', () => {
  const sole = contracts(accept)
  const shared = compileContracts([
    { file: 'orders.feature', text: '@intent:orders\n' + ordering + accept },
  ])
  assert.deepEqual(shared.problems, [])
  const commitments = {
    checkout: { ...review.commitments.checkout, state: 'retired' },
    orders: { ...review.commitments.checkout, title: 'Preserve placed orders' },
  } as const
  const policy = {
    ...review,
    commitments,
    mode: 'enforce',
    approved: assessIntent(review, sole).cases.map((entry) => entry.fingerprint),
  } satisfies IntentConfig
  assert.equal(assessIntent(policy, sole).pairs.length, 0)
  const approved = assessIntent(review, shared).cases.map((entry) => entry.fingerprint)
  const remaining = assessIntent({ ...policy, approved }, shared)
  assert.deepEqual(remaining.violations, [])
  assert.deepEqual(remaining.pairs, sole.pairs)
})

test('graduation preserves the authorized surface while obligations retain capacity during retirement', () => {
  const trial = compileContracts([
    {
      file: 'orders.feature',
      text:
        'Feature: Ordering\n@intent:checkout\n' +
        accept +
        '@intent:pilot\n' +
        reject.replace('items[1].price', 'status'),
    },
  ])
  assert.deepEqual(trial.problems, [])
  const approved = assessIntent(review, trial).cases.map((entry) => entry.fingerprint)
  const measure = (commitment: IntentConfig['commitments'][string]) =>
    assessIntent(
      {
        ...review,
        mode: 'enforce',
        approved,
        commitments: { ...review.commitments, pilot: commitment },
      },
      trial,
    )
  const pilot = {
    title: 'Validate pilot orders',
    jobs: ['order'],
    bet: { hypothesis: 'A new checkout can validate pilot orders', review: 'Review completion' },
  }
  const result = measure({ ...pilot, state: 'experimental' })
  assert.deepEqual(result.pairs, trial.pairs)
  assert.deepEqual(result.enduringPairs, contracts(accept).pairs)
  for (const commitment of [
    { ...pilot, state: 'established' as const },
    { ...pilot, state: 'retiring' as const, retirement: 'Migrate remaining clients' },
    { ...pilot, state: 'experimental' as const, obligation: 'Preserve the pilot order history' },
  ]) {
    const enduring = measure(commitment)
    assert.deepEqual(enduring.pairs, result.pairs)
    assert.deepEqual(enduring.enduringPairs, result.pairs)
  }
})

test('individually affordable changes still face the same ceiling on the integrated candidate', () => {
  const feature =
    ordering +
    `Scenario: Accept an order
  When I invoke "place-order" with {"quantity": 1}
  Then response "status" equals "accepted"
`
  const source = (pricing: boolean, stock: boolean) =>
    [
      ...(pricing
        ? ['def quote(quantity):', '    subtotal = quantity + 2', '    return subtotal - 2', '']
        : []),
      ...(stock
        ? [
            'def reserve(quantity):',
            '    available = quantity * 2',
            '    return available // 2',
            '',
          ]
        : []),
      'def place_order(request):',
      '    quantity = request["quantity"]',
      ...(pricing ? ['    quantity = quote(quantity)'] : []),
      ...(stock ? ['    quantity = reserve(quantity)'] : []),
      '    return {"status": "accepted" if quantity > 0 else "rejected"}',
      '',
    ].join('\n')
  const fixture = project(
    {
      'bindings.py': 'from orders import place_order\nactions = {"place-order": place_order}\n',
      'orders.py': source(true, true),
      'orders.feature': feature,
    },
    {},
    { bindings: 'bindings.py' },
  )
  try {
    const check = () => invoke(['check', '--root', fixture.root])
    const configure = (intent: IntentConfig, ceiling = fixture.config.policy.hardLimit) =>
      write(
        fixture.root,
        'bonsai.json',
        JSON.stringify({
          ...fixture.config,
          policy: { ...fixture.config.policy, bootstrap: ceiling, hardLimit: ceiling },
          intent,
        }),
      )

    configure(review)
    const combinedBaseline = check()
    assert.equal(combinedBaseline.exitCode, 0, JSON.stringify(combinedBaseline.decision))
    const approved = combinedBaseline.snapshot.intent.cases.map(
      (entry: { fingerprint: string }) => entry.fingerprint,
    )
    configure({ ...review, mode: 'enforce', approved })
    const integratedCost = check().decision.retained as number
    const ceiling = integratedCost - 1
    configure({ ...review, mode: 'enforce', approved }, ceiling)

    for (const [pricing, stock] of [
      [true, false],
      [false, true],
      [true, true],
    ] as const) {
      write(fixture.root, 'orders.py', source(pricing, stock))
      const actual = check()
      const integrated = pricing && stock
      assert.equal(
        actual.decision.status,
        integrated ? 'reject' : 'pass',
        JSON.stringify(actual.decision),
      )
      assert.equal(actual.decision.surface, 1)
      assert.equal(actual.decision.ceiling, ceiling)
      assert.deepEqual(
        actual.snapshot.evidence.checks.map((entry: { status: string }) => entry.status),
        ['passed'],
      )
      assert.deepEqual(actual.snapshot.unrooted, [])
      if (integrated) assert.equal(actual.decision.retained, integratedCost)
    }
  } finally {
    fixture.dispose()
  }
})
