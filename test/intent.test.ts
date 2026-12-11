import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { compileContracts } from '../src/contracts.ts'
import { assessIntent, authorizedChecks, type IntentConfig, validateIntent } from '../src/intent.ts'
import { invoke } from '../features/support/cli.ts'
import { project, write } from '../features/support/project.ts'
import { history } from '../features/support/ancestry.ts'
import {
  objectiveHistoryProject,
  objectiveReviewProject,
  pickupProject,
  productReviewProject,
} from '../features/support/intent.ts'
import { cliEnvironment, runCli } from './cli.ts'
import { characters } from './terminal.ts'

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

test('footprints protect concrete outcomes and serial order independently of file location or prose', () => {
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

  const independent = contracts(reject + accept)
  assert.deepEqual(assessIntent(policy, independent, independent).violations, [])
  assert.deepEqual(assessIntent(policy, independent, independent).problems, [])
  const reordered = assessIntent(policy, independent, original, undefined, 'in-process-v1')
  assert.equal(authorizedChecks(reordered).size, 2)
  assert.match(reordered.violations[0]!, /execution order differs/)
  const repeated = assessIntent(policy, contracts(accept + reject + accept))
  assert.equal(authorizedChecks(repeated).size, 2)
  assert.equal(repeated.pairs.length, 1)
  assert.equal(repeated.violations.length, 1)
})

test('scope plan comparison shows exact changed values and matches duplicates in both profiles', (t) => {
  const { root, dispose } = project({
    'orders.feature': ordering + accept + reject + accept,
    'orders.ts': 'export function order() { return { items: [{ price: 10 }, { price: 0 }] } }\n',
    'bindings.ts':
      'import { order } from "./orders.ts"\nexport const actions = {"place-order": order}\n',
  })
  t.after(dispose)
  history(root)
  const exact = accept
    .replace('"quantity": 1', '"quantity": 1.25')
    .replace('equals 10', 'equals 12.5')
  write(root, 'orders.feature', ordering + reject + accept + exact)
  for (const profile of ['isolated', 'serial']) {
    const result = runCli([
      'explain',
      '--scope-plan',
      profile,
      '--intent-base',
      'HEAD',
      '--root',
      root,
      '--json',
    ])
    assert.equal(result.status, 0, result.stderr || result.stdout)
    const plan = JSON.parse(result.stdout)
    assert.match(plan.base, /^[a-f0-9]{40}$/)
    assert.equal(plan.status, 'complete')
    assert.deepEqual(plan.before, [plan.after[1], plan.after[0], plan.after[1]])
    assert.notEqual(plan.after[2], plan.after[1])
    assert.deepEqual(
      plan.removed.map(({ position }: { position: number }) => position),
      [3],
    )
    assert.deepEqual(
      plan.added.map(({ position }: { position: number }) => position),
      [3],
    )
    assert.deepEqual(plan.added[0].steps, [
      { kind: 'action', action: 'place-order', input: '{"quantity": 1.25}' },
      { kind: 'observation', action: 'place-order', selector: 'items[0].price', expected: '12.5' },
    ])
    assert.deepEqual(
      plan.reordered.map(({ from, to }: { from: number; to: number }) => [from, to]),
      profile === 'serial'
        ? [
            [2, 1],
            [1, 2],
          ]
        : [],
    )
  }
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

test('a checkout trial graduates, replaces its implementation, and retires only exclusive code', () => {
  const project = pickupProject()
  const { root, intent } = project
  const configure = (next: IntentConfig) =>
    write(root, 'bonsai.json', JSON.stringify({ ...project.config, intent: next }))
  const check = (...args: string[]) => invoke(['check', '--root', root, ...args])
  const legacy = intent.commitments['legacy-pickup']
  const bet = {
    hypothesis: 'Receipts reduce repeat submissions',
    review: 'Compare repeat submissions after the pickup trial',
  }
  const trial = {
    ...intent.commitments,
    'legacy-pickup': {
      title: legacy.title,
      jobs: legacy.jobs,
      state: 'experimental' as const,
      bet,
    },
  }
  try {
    const reviewed = check()
    assert.equal(reviewed.exitCode, 0)
    const approved: string[] = reviewed.snapshot.intent.cases.map(
      (scenario: { fingerprint: string }) => scenario.fingerprint,
    )
    configure({ ...intent, mode: 'enforce', approved, commitments: trial })
    const experimental = check()
    assert.equal(experimental.exitCode, 0)
    assert.equal(experimental.decision.capacity.temporaryAllowance, 100)

    configure({
      ...intent,
      mode: 'enforce',
      approved,
      commitments: {
        ...trial,
        'legacy-pickup': {
          ...trial['legacy-pickup'],
          state: 'established',
          bet: { ...bet, evidence: { status: 'supported', source: 'Reviewed pickup pilot' } },
        },
      },
    })
    const source = readFileSync(join(root, 'orders.py'), 'utf8')
    write(
      root,
      'orders.py',
      source.replace('return {"status": value}', 'reply = {"status": value}\n    return reply'),
    )
    const stabilized = check()
    assert.equal(stabilized.exitCode, 0)
    assert.equal(stabilized.decision.capacity.temporaryAllowance, 0)
    assert.equal(stabilized.decision.ceiling, experimental.decision.ceiling)
    assert.equal(stabilized.snapshot.evidence.checks.length, 2)

    configure({ ...intent, mode: 'enforce', approved })
    const impact = invoke(['impact', 'legacy-pickup', '--root', root])
    assert.equal(impact.exitCode, 0)
    assert.equal(impact.remainingCeiling, 1000)
    assert.deepEqual(impact.components.withoutAncestry, ['orders.py#pickup_receipt'])
    assert.ok(impact.components.shared.includes('orders.py#status'))

    const staging = {
      ...intent,
      mode: 'enforce' as const,
      approved,
      transition: [approved[1]!],
      commitments: {
        ...intent.commitments,
        'legacy-pickup': { ...legacy, obligation: undefined },
      },
    }
    configure(staging)
    assert.equal(check().exitCode, 0)
    history(root)
    const feature = readFileSync(join(root, 'orders.feature'), 'utf8')
    const receipt = feature.indexOf('  Scenario: Print')
    const ordering = feature.indexOf('  @intent:ordering')
    write(root, 'orders.feature', feature.slice(0, receipt) + feature.slice(ordering))
    const unsupported = check('--intent-base', 'HEAD')
    assert.equal(unsupported.decision.status, 'reject')
    assert.deepEqual(unsupported.snapshot.unrooted, impact.components.withoutAncestry)
    assert.equal(unsupported.snapshot.evidence.checks[0].status, 'passed')

    const current = readFileSync(join(root, 'orders.py'), 'utf8')
    const start = current.indexOf('def pickup_receipt')
    const end = current.indexOf('def place_order')
    write(root, 'orders.py', current.slice(0, start) + current.slice(end))
    write(
      root,
      'bindings.py',
      'from orders import place_order\nactions = {"place-order": place_order}\n',
    )
    const withdrawn = check('--intent-base', 'HEAD')
    assert.equal(withdrawn.exitCode, 0)
    assert.equal(withdrawn.decision.ceiling, impact.remainingCeiling)
    assert.deepEqual(withdrawn.snapshot.unrooted, [])
    assert.equal(withdrawn.snapshot.evidence.checks.length, 1)

    history(root)
    configure({
      ...staging,
      approved: staging.transition,
      transition: undefined,
      commitments: {
        ...staging.commitments,
        'legacy-pickup': { ...staging.commitments['legacy-pickup'], state: 'retired' },
      },
    })
    assert.equal(check('--intent-base', 'HEAD', '--policy', join(root, 'bonsai.json')).exitCode, 0)
  } finally {
    project.dispose()
  }
})

test('human product review uses reviewed intent and keeps retirement guidance readable', () => {
  const { root, config, intent, dispose } = productReviewProject()
  try {
    const commitments = {
      ...intent.commitments,
      'early-pickup': {
        title: 'Offer an earlier pickup window',
        jobs: ['order'],
        state: 'experimental',
        bet: {
          hypothesis: 'An earlier window improves completion',
          review: 'Compare completed pickups',
        },
      },
    }
    write(root, 'bonsai.json', JSON.stringify({ ...config, intent: { ...intent, commitments } }))
    history(root)
    write(
      root,
      'bonsai.json',
      JSON.stringify({ ...config, intent: { ...intent, commitments: {} } }),
    )

    const args = ['check', '--root', root, '--intent-base', 'HEAD', '--limit', '2', '--no-report']
    const human = runCli([...args, '--output', 'human', '--verbose'], {
      env: cliEnvironment({
        COLUMNS: '46',
        TERM: 'xterm-256color',
        NO_COLOR: '',
        BONSAI_NO_COLOR: '',
        FORCE_COLOR: '1',
      }),
    })
    assert.equal(human.status, 0, human.stderr)
    const plain = stripVTControlCharacters(human.stdout)
    const unfolded = plain.replace(/\s+/g, ' ')
    assert.match(unfolded, /Assessed as of \d{4}-\d{2}-\d{2} UTC/)
    assert.match(unfolded, /alternate-pickup · Review whether to revise or withdraw/)
    assert.match(unfolded, /Experiment review due 2020-06-30/)
    assert.match(unfolded, /Evidence contradicts the hypothesis · Pickup pilot decision record/)
    assert.match(unfolded, /legacy-pickup · Review the retirement plan/)
    assert.match(unfolded, /Migration plan · Confirm the last pickup client has moved/)
    assert.match(plain, /^ {4}Next → bonsai impact legacy-pickup .+ --intent-base HEAD$/m)
    assert.match(unfolded, /1 more review entry/)
    assert.doesNotMatch(plain, /early-pickup/)

    const start = plain.indexOf('Active obligation ·')
    const end = plain.indexOf('Migration plan ·')
    assert.ok(start >= 0 && end > start, plain)
    const alert = plain.slice(start, end).trimEnd()
    assert.match(alert, /\n/)
    assert.match(
      alert.replace(/\s+/g, ' '),
      /Keep pickup receipts available until legacy clients migrate/,
    )
    assert.ok(
      characters(human.stdout)
        .slice(start, start + alert.length)
        .filter(({ value }) => /[a-z]/i.test(value))
        .every(({ color }) => color === 33),
      alert,
    )

    const machine = invoke(args)
    assert.equal(machine.exitCode, human.status)
    assert.equal(machine.decision.ceiling, 1100)
    assert.equal(machine.decision.surface, 2)
    assert.deepEqual(
      machine.snapshot.evidence.checks.map((check: { status: string }) => check.status),
      ['passed', 'passed'],
    )
    assert.equal(machine.snapshot.intent.review['early-pickup'][0].status, 'pending')
  } finally {
    dispose()
  }
})

test('objective metadata validates optional definitions and references', () => {
  assert.doesNotThrow(() => validateIntent(review))
  const objectives = { completion: { outcome: 'More pickups completed', metric: 'metrics.md' } }
  assert.doesNotThrow(() => validateIntent({ ...review, objectives }))
  assert.throws(() => validateIntent({ ...review, objectives: [] }), /intent\.objectives/)
  assert.throws(
    () => validateIntent({ ...review, objectives: { 'bad id': objectives.completion } }),
    /objective.*bad id/,
  )
  assert.throws(
    () =>
      validateIntent({
        ...review,
        objectives: { completion: { outcome: 'More pickups', metric: ' ' } },
      }),
    /metric reference/,
  )
  assert.throws(
    () =>
      validateIntent({
        ...review,
        commitments: { checkout: { ...review.commitments.checkout, objective: 4 } },
      }),
    /intent\.commitments\.checkout\.objective/,
  )
})

test('objective grouping uses reviewed guardrails and preserves approved verification', () => {
  const { root, config, intent, dispose } = objectiveReviewProject()
  try {
    const args = ['check', '--root', root, '--no-report']
    const baseline = invoke(args)
    assert.equal(baseline.exitCode, 0)
    const approved = baseline.snapshot.intent.cases.map(
      (entry: { fingerprint: string }) => entry.fingerprint,
    )
    const enforced = { ...intent, mode: 'enforce', approved }
    const trial = intent.commitments['alternate-pickup']!
    const guardrail = {
      status: 'breached' as const,
      summary: 'The cost per completed pickup exceeded the pilot limit',
      source: 'decisions/pickup-window-cost.md',
    }
    const reviewed = {
      ...enforced,
      commitments: {
        ...intent.commitments,
        'alternate-pickup': {
          ...trial,
          bet: { ...trial.bet!, guardrail },
        },
        'archived-pickup': {
          ...trial,
          state: 'established',
          objective: undefined,
          bet: { ...trial.bet!, guardrail: { ...guardrail, source: 'decisions/archive.md' } },
        },
      },
    }
    write(root, 'bonsai.json', JSON.stringify({ ...config, intent: reviewed }))
    history(root)
    write(
      root,
      'bonsai.json',
      JSON.stringify({ ...config, intent: { ...enforced, objectives: {} } }),
    )

    const reviewedArgs = [...args, '--intent-base', 'HEAD']
    const human = runCli([...reviewedArgs, '--output', 'human', '--limit', '4'], {
      env: cliEnvironment({
        COLUMNS: '60',
        TERM: 'xterm-256color',
        NO_COLOR: '',
        BONSAI_NO_COLOR: '',
        FORCE_COLOR: '1',
      }),
    })
    assert.equal(human.status, 0, human.stderr)
    const plain = stripVTControlCharacters(human.stdout)
    const unfolded = plain.replace(/\s+/g, ' ')
    assert.match(unfolded, /Objective pickup-completion · Fewer missed pickups/)
    assert.match(unfolded, /Metric definition · https:\/\/example\.invalid\/pickup/)
    assert.match(unfolded, /pickup-reminder · Review what evidence is still needed/)
    assert.match(unfolded, /Evidence inconclusive · Pickup reminder decision record/)
    assert.match(unfolded, /Evidence limits · Too few customers received the reminder/)
    assert.match(
      unfolded,
      /alternate-pickup · Review the operational guardrail before deciding Evidence supports the hypothesis · Pickup window decision record/,
    )
    assert.doesNotMatch(unfolded, /Review whether to establish the commitment/)
    const start = plain.indexOf('Operational guardrail breached')
    const end = plain.indexOf('decisions/pickup-window-cost.md', start)
    assert.ok(start >= 0 && end > start, plain)
    const alert = plain.slice(start, end + 'decisions/pickup-window-cost.md'.length)
    assert.match(alert, /\n/)
    assert.ok(
      characters(human.stdout)
        .slice(start, start + alert.length)
        .filter(({ value }) => /[a-z]/i.test(value))
        .every(({ color }) => color === 33),
      alert,
    )
    const archived = plain.indexOf('archived-pickup · Experiment history')
    const archivedBreach = plain.indexOf('Operational guardrail breached', archived)
    const archivedEnd = plain.indexOf('decisions/archive.md', archivedBreach)
    assert.ok(archived > plain.indexOf('pickup-reminder ·') && archivedBreach > archived, plain)
    assert.ok(archivedEnd > archivedBreach, plain)
    assert.match(plain.slice(archivedBreach, archivedEnd), /\n/)
    assert.ok(
      characters(human.stdout)
        .slice(archivedBreach, archivedEnd)
        .filter(({ value }) => /[a-z]/i.test(value))
        .every(({ dim, color }) => dim && color !== 33),
    )

    const limited = runCli([...reviewedArgs, '--output', 'human', '--limit', '2'])
    assert.equal(limited.status, 0, limited.stderr)
    assert.match(limited.stdout, /legacy-pickup · Review the retirement plan/)
    assert.match(
      limited.stdout,
      /Next → bonsai explain objective pickup-completion --root .* --intent-base HEAD/,
    )
    assert.doesNotMatch(limited.stdout, /pickup-reminder/)
    assert.match(limited.stdout, /2 more review entries/)

    const ungrouped = runCli([...args, '--output', 'human'])
    assert.equal(ungrouped.status, 0, ungrouped.stderr)
    assert.match(ungrouped.stdout, /Unknown objective · pickup-completion/)
    assert.doesNotMatch(ungrouped.stdout, /Objective pickup-completion/)
    assert.match(ungrouped.stdout, /Review whether to establish the commitment/)
    assert.doesNotMatch(ungrouped.stdout, /Operational guardrail breached/)
    assert.match(ungrouped.stdout, /Required checks: 2 \/ 2 passed/)
    const grouped = invoke(reviewedArgs)
    assert.equal(grouped.exitCode, 0)
    assert.equal(grouped.decision.surface, baseline.decision.surface)
    assert.equal(grouped.decision.ceiling, baseline.decision.ceiling)
    assert.equal(grouped.snapshot.evidence.checks.length, 2)
    assert.ok(
      grouped.snapshot.evidence.checks.every(
        (check: { status: string }) => check.status === 'passed',
      ),
    )
    assert.equal(grouped.productReview.mode, 'enforce')
    const pickup = grouped.productReview.entries.find(
      ({ id }: { id: string }) => id === 'alternate-pickup',
    )
    assert.equal(pickup.objective.id, 'pickup-completion')
    assert.equal(pickup.evidence.status, 'supported')
    assert.deepEqual(pickup.guardrail, reviewed.commitments['alternate-pickup'].bet.guardrail)
    assert.deepEqual(grouped.productReview.problems, [])
  } finally {
    dispose()
  }
})

test('objective history uses the selected findings and limits only the human view', () => {
  const { root, config, intent, dispose } = objectiveHistoryProject()
  try {
    const window = intent.commitments['pickup-window']!
    const metric = 'decisions/metrics.md#completed\tpickups'
    const guardrail = {
      status: 'breached' as const,
      summary: 'Cost per completed pickup exceeded the agreed operating limit',
      source: 'decisions/window-cost.md',
    }
    const reviewed: IntentConfig = {
      ...intent,
      objectives: {
        ...intent.objectives,
        'pickup-completion': { ...intent.objectives!['pickup-completion']!, metric },
      },
      commitments: {
        ...intent.commitments,
        'pickup-window': { ...window, bet: { ...window.bet!, evidence: undefined, guardrail } },
        'ordinary-pickup': { ...window, bet: undefined },
      },
    }
    write(root, 'bonsai.json', JSON.stringify({ ...config, intent: reviewed }))
    history(root)
    write(root, 'bonsai.json', JSON.stringify({ ...config, intent }))

    const query = ['explain', 'objective', 'pickup-completion', '--root', root]
    const args = [...query, '--intent-base', 'HEAD', '--limit', '1']
    const report = invoke(args)
    assert.equal(report.exitCode, 0)
    assert.equal(report.objective.metric, metric)
    assert.deepEqual(
      report.experiments.map(({ id }: { id: string }) => id),
      ['pickup-reminder', 'pickup-window'],
    )
    assert.equal(report.experiments[1].evidence, undefined)
    assert.equal(report.experiments[0].guardrail, undefined)
    assert.deepEqual(report.experiments[1].guardrail, guardrail)
    const current = invoke(query).experiments[1]
    assert.equal(current.evidence.status, 'supported')
    assert.equal(current.guardrail, undefined)

    const tabular = runCli([...args, '--plain'])
    assert.equal(tabular.status, 0, tabular.stderr)
    assert.equal(tabular.stderr, '')
    const records = tabular.stdout.replace(/\n$/, '').split('\n')
    assert.equal(records.length, 3)
    const [objective, retired, established] = records
    assert.equal(
      objective,
      'objective\tpickup-completion\tFewer missed pickups\tdecisions/metrics.md#completed\\tpickups',
    )
    assert.deepEqual(retired?.split('\t').slice(0, 3), ['experiment', 'pickup-reminder', 'retired'])
    assert.deepEqual(established?.split('\t'), [
      'experiment',
      'pickup-window',
      'established',
      window.title,
      window.bet!.hypothesis,
      window.bet!.review,
    ])

    const limited = runCli([...args, '--output', 'human'])
    assert.equal(limited.status, 0, limited.stderr)
    assert.match(limited.stdout, /pickup-reminder · retired/)
    assert.match(limited.stdout, /Evidence inconclusive · decisions\/pickup-reminder.md/)
    assert.match(limited.stdout, /Evidence limits · Too few customers received the reminder/)
    assert.match(limited.stdout, /Showing 1 of 2/)
    assert.doesNotMatch(limited.stdout, /pickup-window/)
    const all = runCli([...args, '--output', 'human', '--limit', '0'], {
      env: cliEnvironment({
        COLUMNS: '60',
        TERM: 'xterm-256color',
        NO_COLOR: '',
        BONSAI_NO_COLOR: '',
        FORCE_COLOR: '1',
      }),
    })
    assert.equal(all.status, 0, all.stderr)
    const plain = stripVTControlCharacters(all.stdout)
    assert.match(plain, /pickup-window · established/)
    assert.match(plain, /No product finding recorded/)
    const start = plain.indexOf('Operational guardrail breached')
    const end = plain.indexOf(guardrail.source, start) + guardrail.source.length
    const alert = plain.slice(start, end)
    assert.match(alert, /\n/)
    assert.equal(
      alert.replace(/\s+/g, ' '),
      `Operational guardrail breached · ${guardrail.summary} · ${guardrail.source}`,
    )
    assert.ok(
      characters(all.stdout)
        .slice(start, end)
        .filter(({ value }) => /[a-z]/i.test(value))
        .every(({ color }) => color === 33),
      alert,
    )
  } finally {
    dispose()
  }
})

test('objective history distinguishes a known empty objective from a missing one', () => {
  const { root, config, intent, dispose } = objectiveHistoryProject()
  try {
    const empty = { outcome: 'Fewer late orders', metric: 'decisions/metrics.md#late' }
    write(
      root,
      'bonsai.json',
      JSON.stringify({
        ...config,
        intent: { ...intent, objectives: { ...intent.objectives, 'late-orders': empty } },
      }),
    )
    const args = ['explain', 'objective']
    const emptyReport = invoke([...args, 'late-orders', '--root', root])
    assert.deepEqual(emptyReport, {
      exitCode: 0,
      objective: { id: 'late-orders', ...empty },
      experiments: [],
    })
    const missing = [
      ...args,
      'an-objective-with-no-decision-record-in-this-project',
      '--root',
      root,
    ]
    const machine = runCli([...missing, '--json'])
    assert.equal(machine.status, 4)
    assert.equal(machine.stdout, '')
    const error = JSON.parse(machine.stderr)
    assert.equal(error.code, 'NOT_FOUND')
    assert.match(error.run, /^bonsai config show --json --root /)
    const human = runCli(missing, {
      env: cliEnvironment({
        COLUMNS: '36',
        TERM: 'xterm-256color',
        NO_COLOR: '',
        FORCE_COLOR: '1',
      }),
    })
    assert.equal(human.status, 4)
    assert.equal(human.stdout, '')
    const plain = stripVTControlCharacters(human.stderr)
    const alert = plain.slice(0, plain.indexOf('  Next')).trimEnd()
    assert.match(alert, /^✗ Objective not found ·\n/)
    assert.ok(
      characters(human.stderr)
        .slice(0, alert.length)
        .filter(({ value }) => /[a-z]/i.test(value))
        .every(({ color }) => color === 31),
      alert,
    )
  } finally {
    dispose()
  }
})

test('withdrawal lists direct dependents and shared flag declarations from the effective policy', () => {
  const { root, config, intent, dispose } = productReviewProject()
  try {
    const pilot = intent.commitments['alternate-pickup']!
    const legacy = intent.commitments['legacy-pickup']!
    const flag = legacy.bet!.flag!
    const sharedPilot = { ...pilot, bet: { ...pilot.bet!, flag } }
    const commitments: IntentConfig['commitments'] = {
      'weekend-pickup': { ...sharedPilot, state: 'established' },
      ...intent.commitments,
      'archived-pickup': { ...sharedPilot, state: 'retired' },
      'regional-pickup': {
        ...pilot,
        bet: { ...pilot.bet!, dependsOn: ['alternate-pickup'] },
      },
    }
    write(root, 'bonsai.json', JSON.stringify({ ...config, intent: { ...intent, commitments } }))
    history(root)
    const workingFlag = `${flag}-working-copy`
    write(
      root,
      'bonsai.json',
      JSON.stringify({
        ...config,
        intent: {
          ...intent,
          commitments: {
            ...intent.commitments,
            'legacy-pickup': { ...legacy, bet: { ...legacy.bet!, flag: workingFlag } },
          },
        },
      }),
    )

    const args = [
      'impact',
      'legacy-pickup',
      '--root',
      root,
      '--intent-base',
      'HEAD',
      '--limit',
      '1',
    ]
    const machine = invoke(args)
    assert.equal(machine.exitCode, 0)
    assert.deepEqual(machine.dependentCommitments, [
      { id: 'alternate-pickup', state: 'experimental' },
      { id: 'weekend-pickup', state: 'established' },
    ])
    assert.deepEqual(machine.rolloutFlag, {
      reference: flag,
      otherCommitments: [
        { id: 'email-receipts', state: 'established' },
        { id: 'weekend-pickup', state: 'established' },
      ],
    })
    const working = invoke(['impact', 'legacy-pickup', '--root', root])
    assert.equal(working.exitCode, 0)
    assert.deepEqual(working.rolloutFlag, { reference: workingFlag, otherCommitments: [] })
    assert.equal(machine.remainingCeiling, working.remainingCeiling)
    assert.deepEqual(machine.components, working.components)

    const human = runCli([...args, '--output', 'human'], {
      env: cliEnvironment({
        COLUMNS: '40',
        TERM: 'xterm-256color',
        NO_COLOR: '',
        FORCE_COLOR: '1',
      }),
    })
    assert.equal(human.status, 0, human.stderr)
    const plain = stripVTControlCharacters(human.stdout)
    assert.match(
      plain,
      /Declared dependent commitments\n  alternate-pickup · experimental\n  Showing 1 of 2\./,
    )
    assert.match(
      plain,
      /Other commitments declaring this flag\n  email-receipts · established\n  Showing 1 of 2\./,
    )
    assert.doesNotMatch(plain, /weekend-pickup|archived-pickup|regional-pickup/)
    const start = plain.indexOf('△ Shared rollout flag declaration')
    const end = plain.indexOf('Global allowance', start)
    assert.ok(start >= 0 && end > start, plain)
    const alert = plain.slice(start, end).trimEnd()
    assert.ok(alert.includes('\n'), alert)
    assert.ok(alert.includes(flag), alert)
    assert.ok(
      characters(human.stdout)
        .slice(start, start + alert.length)
        .filter(({ value }) => /[a-z]/i.test(value))
        .every(({ color }) => color === 33),
      alert,
    )

    const tabular = runCli([...args, '--plain'])
    assert.equal(tabular.status, 0, tabular.stderr)
    assert.deepEqual(
      tabular.stdout.split('\n').filter((row) => row.startsWith('dependent-commitment\t')),
      [
        'dependent-commitment\talternate-pickup\texperimental',
        'dependent-commitment\tweekend-pickup\testablished',
      ],
    )
    assert.deepEqual(
      tabular.stdout.split('\n').filter((row) => row.startsWith('rollout-flag')),
      [
        `rollout-flag\t${flag}`,
        'rollout-flag-commitment\temail-receipts\testablished',
        'rollout-flag-commitment\tweekend-pickup\testablished',
      ],
    )
  } finally {
    dispose()
  }
})

test('withdrawal shows a wrapped amber obligation, a migration plan, and a clean missing-target error', () => {
  const project = pickupProject()
  try {
    const args = ['impact', 'legacy-pickup', '--root', project.root]
    const human = runCli([...args, '--output', 'human'], {
      env: cliEnvironment({
        COLUMNS: '40',
        TERM: 'xterm-256color',
        NO_COLOR: '',
        BONSAI_NO_COLOR: '',
        FORCE_COLOR: '1',
      }),
    })
    assert.equal(human.status, 0, human.stderr)
    const plain = stripVTControlCharacters(human.stdout)
    const start = plain.indexOf('Active obligation:')
    const end = plain.indexOf('Migration plan ·')
    assert.ok(start >= 0 && end > start, plain)
    const alert = plain.slice(start, end).trimEnd()
    assert.ok(alert.includes('\n'), alert)
    assert.ok(
      characters(human.stdout)
        .slice(start, start + alert.length)
        .filter(({ value }) => /[a-z]/i.test(value))
        .every(({ color }) => color === 33),
      alert,
    )
    assert.match(
      plain.replace(/\s+/g, ' '),
      /Migration plan · Confirm the last pickup client has moved Global allowance/,
    )
    assert.match(
      plain.replace(/\s+/g, ' '),
      /orders\.feature:5 · pickup-receipt \/ status · expected "printed"/,
    )
    const tabular = runCli([...args, '--plain'])
    assert.equal(tabular.status, 0, tabular.stderr)
    assert.match(
      tabular.stdout,
      /observation\torders\.feature:5 · pickup-receipt \/ status · expected "printed"/,
    )

    const missing = runCli(['impact', 'missing', '--root', project.root, '--json'])
    assert.equal(missing.status, 4)
    assert.equal(missing.stdout, '')
    assert.equal(JSON.parse(missing.stderr).code, 'NOT_FOUND')

    write(
      project.root,
      'bindings.py',
      'from orders import place_order\nactions = {"place-order": place_order}\n',
    )
    const unbound = runCli([...args, '--json'])
    assert.equal(unbound.status, 2)
    assert.equal(unbound.stdout, '')
    assert.equal(JSON.parse(unbound.stderr).code, 'IMPACT_INCOMPLETE')
    assert.match(JSON.parse(unbound.stderr).error, /Unbound action: pickup-receipt/)
  } finally {
    project.dispose()
  }
})

test('withdrawal can use the same protected ordered plan as a serial check', () => {
  const project = pickupProject()
  const { root } = project
  try {
    const reviewed = invoke(['check', '--root', root])
    assert.equal(reviewed.exitCode, 0)
    const approved: string[] = reviewed.snapshot.intent.cases.map(
      (scenario: { fingerprint: string }) => scenario.fingerprint,
    )
    write(
      root,
      'bonsai.json',
      JSON.stringify({
        ...project.config,
        intent: { ...project.intent, mode: 'enforce', approved },
      }),
    )
    history(root)
    const feature = readFileSync(join(root, 'orders.feature'), 'utf8')
    const receipt = feature.indexOf('  Scenario: Print')
    const ordering = feature.indexOf('  @intent:ordering')
    write(
      root,
      'orders.feature',
      feature.slice(0, receipt) + feature.slice(ordering) + feature.slice(receipt, ordering),
    )
    const args = ['impact', 'legacy-pickup', '--root', root, '--intent-base', 'HEAD', '--json']
    const independent = runCli(args)
    assert.equal(independent.status, 0, independent.stderr)
    assert.equal(JSON.parse(independent.stdout).verificationProfile, 'isolated-scenarios-v1')
    const ordered = runCli([...args, '--serial'])
    assert.equal(ordered.status, 2, ordered.stderr)
    assert.equal(ordered.stdout, '')
    assert.match(JSON.parse(ordered.stderr).error, /execution order differs/)
  } finally {
    project.dispose()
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
