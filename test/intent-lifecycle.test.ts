import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  reviewLifecycle,
  validateLifecycle,
  type IntentLifecycleFields,
} from '../src/intent-lifecycle.ts'

const bet = {
  hypothesis: 'Quantity validation prevents empty orders',
  review: 'Review pickup order corrections',
  reviewBy: '2024-02-29',
}

test('validates authored lifecycle fields and retains experiment evidence after graduation', () => {
  const retiring = {
    state: 'retiring',
    obligation: 'Keep existing pickups available during migration',
    retirement: 'Migrate active pickups before removing legacy checkout',
  }
  const graduated = {
    state: 'established',
    bet: {
      ...bet,
      flag: 'https://flags.example.invalid/checkout/pickup-receipts',
      evidence: { status: 'supported', source: 'Pickup order log', limitations: 'Two stores' },
    },
  }
  assert.doesNotThrow(() => validateLifecycle('checkout', retiring))
  assert.doesNotThrow(() => validateLifecycle('checkout', graduated))
  assert.doesNotThrow(() =>
    validateLifecycle('checkout', { state: 'experimental', bet: { ...bet, reviewBy: undefined } }),
  )
  const guardrail = { summary: 'Cost per order stayed within the cap', source: 'Pilot cost log' }
  for (const status of ['met', 'breached', 'inconclusive'])
    assert.doesNotThrow(() =>
      validateLifecycle('checkout', {
        state: 'experimental',
        bet: { ...bet, guardrail: { ...guardrail, status } },
      }),
    )
  assert.throws(
    () => validateLifecycle('checkout', { ...retiring, state: 'retired' }),
    /obligation/,
  )
  assert.throws(() => validateLifecycle('checkout', { state: 'retiring' }), /retirement/)
  assert.throws(
    () => validateLifecycle('checkout', { state: 'experimental' }),
    /hypothesis.*review/,
  )

  const invalidBets = [
    [{ ...bet, review: ' ' }, /review condition/],
    [{ ...bet, reviewBy: '2025-02-29' }, /reviewBy/],
    [{ ...bet, reviewBy: '2024-02-29T00:00:00Z' }, /reviewBy/],
    [{ ...bet, dependsOn: ['Not an ID'] }, /dependsOn/],
    [{ ...bet, flag: [] }, /bet\.flag/],
    [{ ...bet, flag: '' }, /bet\.flag/],
    [{ ...bet, flag: 'production\tpilot' }, /bet\.flag/],
    [{ ...bet, flag: 'pilot\n' }, /bet\.flag/],
    [{ ...bet, flag: 'pilot\u001b[33m' }, /bet\.flag/],
    [{ ...bet, evidence: { status: 'contradicted', source: '' } }, /evidence/],
    [{ ...bet, evidence: { status: 'approved', source: 'Notes' } }, /evidence/],
    [{ ...bet, guardrail: { ...guardrail, status: 'pass' } }, /bet\.guardrail/],
    [{ ...bet, guardrail: { status: 'breached', source: 'Log' } }, /bet\.guardrail/],
    [{ ...bet, guardrail: { ...guardrail, status: 'breached', source: ' ' } }, /bet\.guardrail/],
  ] as const
  for (const [invalid, error] of invalidBets)
    assert.throws(
      () => validateLifecycle('checkout', { state: 'experimental', bet: invalid }),
      error,
    )
})

test('reviews on UTC date boundaries without changing lifecycle fields', () => {
  const commitments: Record<string, IntentLifecycleFields & { state: string }> = {
    checkout: { state: 'experimental', bet },
    graduated: { state: 'established', bet },
    refunds: {
      state: 'experimental',
      bet: { ...bet, evidence: { status: 'contradicted', source: 'Returns log' } },
    },
  }
  const original = structuredClone(commitments)
  const before = reviewLifecycle(commitments, '2024-02-28')
  const onDate = reviewLifecycle(commitments, '2024-02-29')
  assert.deepEqual(before.findings.checkout, [
    { status: 'pending', review: bet.review, reviewBy: bet.reviewBy },
  ])
  assert.deepEqual(onDate.findings.checkout, [
    { status: 'due', review: bet.review, reviewBy: bet.reviewBy },
  ])
  assert.deepEqual(
    onDate.findings.refunds.map(({ status }) => status),
    ['due', 'contradicted'],
  )
  assert.deepEqual(onDate.findings.graduated, [])
  assert.deepEqual(onDate.problems, [])
  assert.deepEqual(commitments, original)
  assert.throws(() => reviewLifecycle(commitments, '2024-02-29T00:00:00Z'), /UTC date/)
})

test('reports dependencies against the effective commitments in deterministic order', () => {
  const checkout = {
    state: 'experimental',
    bet: { ...bet, dependsOn: ['refunds', 'orders', 'refunds', 'constructor', 'bad id'] },
  }
  const orders = { state: 'established' }
  const refunds = { state: 'experimental', bet: { ...bet, dependsOn: ['checkout', 'refunds'] } }
  const result = reviewLifecycle({ checkout, orders, refunds }, '2024-02-29')
  assert.deepEqual(result, reviewLifecycle({ refunds, orders, checkout }, '2024-02-29'))
  assert.deepEqual(
    result.findings.checkout.find(({ status }) => status === 'dependency-scope'),
    {
      status: 'dependency-scope',
      dependsOn: ['orders', 'refunds'],
    },
  )
  assert.deepEqual(result.problems, [
    { status: 'invalid-dependency', commitment: 'checkout', dependency: 'bad id' },
    { status: 'dangling-dependency', commitment: 'checkout', dependency: 'constructor' },
    { status: 'dependency-cycle', cycle: ['checkout', 'refunds', 'checkout'] },
    { status: 'dependency-cycle', cycle: ['refunds', 'refunds'] },
  ])
})

test('evidence of success still leaves an experiment for the owner to review', () => {
  const checkout = {
    state: 'experimental',
    bet: {
      ...bet,
      reviewBy: undefined,
      evidence: { status: 'supported', source: 'Pickup order log' },
    },
  } satisfies IntentLifecycleFields & { state: string }
  assert.deepEqual(reviewLifecycle({ checkout }, '2024-02-29').findings.checkout, [
    { status: 'supported', source: 'Pickup order log', review: bet.review },
  ])
})
