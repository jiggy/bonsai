import { join } from 'node:path'
import type { IntentConfig } from '../../src/intent.ts'
import { history } from './ancestry.ts'
import { invoke, runCli } from './cli.ts'
import { project, write } from './project.ts'

const acceptedOrder = `Scenario: Accept an order with a positive quantity
  When I invoke "place-order" with {"quantity": 1}
  Then response "status" equals "accepted"
`

const rejectedOrder = `Scenario: Reject an order with a quantity of zero
  When I invoke "place-order" with {"quantity": 0}
  Then response "status" equals "rejected"
`

const pilotOrder = `@intent:processing
Scenario: Show processing for a pilot order
  When I invoke "place-order" with {"quantity": 2}
  Then response "status" equals "accepted"
  And response "processing" equals "queued"
`

// Approval recorded for the complete, tagged order feature before any withdrawal.
const approvedOrders = [
  'd45814d246c10156a27d86f069e2921d939a761e0d6e8de9bb71cd6c686b131e',
  '0782dbe6bf267a183756a2f8985c1a1e46156afcffbb26913b7b3bf471a53207',
]

export function pickupProject() {
  const fixture = project(
    {
      'bindings.py':
        'from orders import pickup_receipt, place_order\nactions = {"pickup-receipt": pickup_receipt, "place-order": place_order}\n',
      'orders.py':
        'def status(value):\n    return {"status": value}\n\ndef pickup_receipt(request):\n    return status("printed")\n\ndef place_order(request):\n    return status("accepted")\n',
      'orders.feature': `@intent:legacy-pickup
Feature: Customer orders
  Scenario: Print a receipt for the legacy pickup client
    When I invoke "pickup-receipt" with {}
    Then response "status" equals "printed"

  @intent:ordering
  Scenario: Place an order for either client
    When I invoke "place-order" with {}
    Then response "status" equals "accepted"
`,
    },
    { bootstrap: 1000, perDoubling: 100, hardLimit: 2000 },
    { bindings: 'bindings.py' },
  )
  const intent = {
    mode: 'review',
    purpose: 'Let customers place accurate orders',
    jobs: { order: 'Place an order without contacting support' },
    commitments: {
      'legacy-pickup': {
        title: 'Print receipts for the legacy pickup client',
        jobs: ['order'],
        state: 'retiring',
        obligation: 'Keep pickup receipts available until legacy clients migrate',
        retirement: 'Confirm the last pickup client has moved',
      },
      ordering: {
        title: 'Accept orders from both clients',
        jobs: ['order'],
        state: 'established',
      },
    },
  } satisfies IntentConfig
  write(fixture.root, 'bonsai.json', JSON.stringify({ ...fixture.config, intent }))
  return { ...fixture, intent }
}

export function inspectImpact({ commitment, unbound }: { commitment: string; unbound?: boolean }) {
  const fixture = productReviewProject()
  try {
    if (unbound)
      write(
        fixture.root,
        'bindings.py',
        'from orders import place_order\nactions = {"place-order": place_order}\n',
      )
    return invoke(['impact', commitment, '--root', fixture.root])
  } finally {
    fixture.dispose()
  }
}

export function productReviewProject() {
  const fixture = pickupProject()
  const flag = 'checkout-production/pickup-receipts'
  const intent: IntentConfig = {
    ...fixture.intent,
    commitments: {
      ...fixture.intent.commitments,
      'legacy-pickup': {
        ...fixture.intent.commitments['legacy-pickup']!,
        bet: {
          hypothesis: 'Printed receipts help legacy clients collect orders',
          review: 'Compare completed pickups during the legacy receipt trial',
          flag,
        },
      },
      'email-receipts': {
        title: 'Send pickup receipts by email',
        jobs: ['order'],
        state: 'established',
        bet: {
          hypothesis: 'Email receipts help customers collect orders',
          review: 'Compare completed pickups during the email receipt trial',
          flag,
        },
      },
      'alternate-pickup': {
        title: 'Offer a later pickup window',
        jobs: ['order'],
        state: 'experimental',
        bet: {
          hypothesis: 'A later window improves pickup completion',
          review: 'Compare completed pickups against the usual window',
          reviewBy: '2020-06-30',
          dependsOn: ['legacy-pickup'],
          evidence: { status: 'contradicted', source: 'Pickup pilot decision record' },
        },
      },
    },
  }
  write(fixture.root, 'bonsai.json', JSON.stringify({ ...fixture.config, intent }))
  return { ...fixture, intent }
}

export function objectiveReviewProject() {
  const fixture = pickupProject()
  const intent: IntentConfig = {
    ...fixture.intent,
    objectives: {
      'pickup-completion': {
        outcome: 'Fewer missed pickups',
        metric: 'https://example.invalid/pickup',
      },
    },
    commitments: {
      ...fixture.intent.commitments,
      'alternate-pickup': {
        title: 'Offer a later pickup window',
        jobs: ['order'],
        state: 'experimental',
        objective: 'pickup-completion',
        bet: {
          hypothesis: 'A later window improves pickup completion',
          review: 'Compare completed pickups against the usual window',
          evidence: { status: 'supported', source: 'Pickup window decision record' },
        },
      },
      'pickup-reminder': {
        title: 'Send a pickup reminder',
        jobs: ['order'],
        state: 'experimental',
        objective: 'pickup-completion',
        bet: {
          hypothesis: 'A reminder helps customers complete their pickup',
          review: 'Compare completed pickups with and without a reminder',
          evidence: {
            status: 'inconclusive',
            source: 'Pickup reminder decision record',
            limitations: 'Too few customers received the reminder',
          },
        },
      },
    },
  }
  write(fixture.root, 'bonsai.json', JSON.stringify({ ...fixture.config, intent }))
  return { ...fixture, intent }
}

export function checkProductReview({
  limit,
  withObjective,
  withGuardrail,
  commitment,
}: {
  limit: number
  withObjective?: boolean
  withGuardrail?: boolean
  commitment?: string
}) {
  const { root, config, intent, dispose } = withObjective
    ? objectiveReviewProject()
    : productReviewProject()
  try {
    if (withGuardrail) {
      const trial = intent.commitments['alternate-pickup']!
      trial.bet = {
        hypothesis: 'A later window improves pickup completion',
        review: 'Compare completed pickups',
        evidence: { status: 'supported', source: 'decisions/window.md' },
        guardrail: {
          status: 'breached',
          summary: 'Cost per pickup exceeded the limit',
          source: 'decisions/window-cost.md',
        },
      }
      write(root, 'bonsai.json', JSON.stringify({ ...config, intent }))
    }
    const result = runCli([
      'check',
      '--root',
      root,
      '--output',
      'human',
      '--limit',
      String(limit),
      '--no-report',
    ])
    const review = result.stdout.split('\nProduct review\n')[1]?.split('\n\n')[0] ?? ''
    const sections = review.split(/(?=^  \S)/m)
    return {
      exitCode: result.status,
      reviewEntry: commitment
        ? sections
            .find(
              (section) => /^  (?:△ |! )?([a-z][a-z0-9-]*) [·.] /.exec(section)?.[1] === commitment,
            )
            ?.trim()
            .replace(/^[△!] /, '')
            .replace(/\s+/g, ' ')
        : undefined,
      reviewCommitments: [
        ...review.matchAll(/^  (?:├─ |└─ |\|- |'- |△ |! )?([a-z][a-z0-9-]*) [·.] /gm),
      ].map(([, id]) => id),
      reviewObjectives: sections.flatMap((section) => {
        const heading = /^  Objective ([a-z][a-z0-9-]*) [·.] /.exec(section)
        if (!heading) return []
        const commitments = [...section.matchAll(/^    (?:△ |! )?([a-z][a-z0-9-]*) [·.] /gm)].map(
          ([, id]) => id,
        )
        return [{ id: heading[1], commitments }]
      }),
    }
  } finally {
    dispose()
  }
}

export function objectiveHistoryProject() {
  const fixture = project({
    'decisions/pickup-reminder.md':
      'The trial was inconclusive. Too few customers received the reminder. The team retired it when the pilot ended.\n',
    'decisions/pickup-window.md':
      'More orders were picked up with a later window. The team established the later window.\n',
  })
  const intent: IntentConfig = {
    mode: 'review',
    purpose: 'Help customers collect their orders',
    jobs: { order: 'Pick up an order' },
    objectives: {
      'pickup-completion': {
        outcome: 'Fewer missed pickups',
        metric: 'docs/metrics.md#missed-pickups',
      },
    },
    commitments: {
      'pickup-window': {
        title: 'Offer a later pickup window',
        jobs: ['order'],
        objective: 'pickup-completion',
        state: 'established',
        bet: {
          hypothesis: 'A later window improves pickup completion',
          review: 'Compare pickup windows',
          evidence: { status: 'supported', source: 'decisions/pickup-window.md' },
        },
      },
      'pickup-reminder': {
        title: 'Send a pickup reminder',
        jobs: ['order'],
        objective: 'pickup-completion',
        state: 'retired',
        bet: {
          hypothesis: 'Reminders improve pickup completion',
          review: 'Compare completed pickups',
          evidence: {
            status: 'inconclusive',
            source: 'decisions/pickup-reminder.md',
            limitations: 'Too few customers received the reminder',
          },
        },
      },
      'pickup-calendar': {
        title: 'Share pickup times on a calendar',
        jobs: ['order'],
        objective: 'pickup-completion',
        state: 'experimental',
        bet: {
          hypothesis: 'A calendar improves pickup completion',
          review: 'Compare missed pickups with the existing scheduling flow',
        },
      },
    },
  }
  write(fixture.root, 'bonsai.json', JSON.stringify({ ...fixture.config, intent }))
  return { ...fixture, intent }
}

export function explainObjective({ objective }: { objective: string }) {
  const { root, dispose } = objectiveHistoryProject()
  try {
    return invoke(['explain', 'objective', objective, '--root', root])
  } finally {
    dispose()
  }
}

export function checkIntent(input: {
  change?: 'weakened' | 'move' | 'obligation' | 'replay' | 'trial'
}) {
  const protectedOrder = input.change !== undefined
  const moved = input.change === 'move'
  const ongoing = input.change === 'obligation'
  const trial = input.change === 'trial'
  const feature =
    (protectedOrder && !trial ? '@intent:checkout\n' : '') +
    'Feature: Place orders\n' +
    (trial ? '@intent:checkout\n' : '')
  const fixture = project(
    {
      'bindings.py': 'from orders import place_order\nactions = {"place-order": place_order}\n',
      'orders.py':
        'def place_order(request):\n    return {"status": "accepted" if request["quantity"] > 0 else "rejected", "processing": "queued"}\n',
      'orders.feature':
        feature + acceptedOrder + (trial ? pilotOrder : protectedOrder ? '' : rejectedOrder),
      ...(moved && { 'second.feature': feature + rejectedOrder }),
    },
    trial ? { bootstrap: 1000, perDoubling: 400, hardLimit: 1100 } : {},
    { bindings: 'bindings.py' },
  )
  try {
    const intent = {
      purpose: 'Let customers order what they need',
      jobs: { order: 'Place an order without contacting support' },
      commitments: protectedOrder
        ? {
            checkout: {
              title: 'Accept only positive quantities',
              jobs: ['order'],
              state: 'established',
            },
            ...(ongoing && {
              'legacy-checkout': {
                title: 'Validate orders from the old pickup client',
                jobs: ['order'],
                state: 'retiring',
                obligation: 'Keep rejecting zero quantities until pickup clients migrate',
                retirement: 'Confirm the last pickup client has moved before withdrawal',
              },
            }),
            ...(trial && {
              processing: {
                title: 'Show processing progress',
                jobs: ['order'],
                state: 'experimental',
                bet: {
                  hypothesis: 'Showing progress reduces repeat orders',
                  review: 'Compare repeat submissions after showing progress to pilot users',
                },
              },
            }),
          }
        : {},
    }
    const reviewed = 'reviewed.json'
    const approved = trial
      ? [approvedOrders[0], '35569ad6fe6a76073019ce104b36b415d9810e6fd14dc112158b22bc528d795d']
      : ongoing
        ? approvedOrders.slice(0, 1)
        : protectedOrder
          ? approvedOrders
          : []
    const replay = input.change === 'replay'
    const enforce = {
      ...intent,
      mode: 'enforce',
      approved,
      ...(replay && { transition: approved.slice(0, 1) }),
    }
    if (replay || moved) {
      write(fixture.root, 'bonsai.json', JSON.stringify({ ...fixture.config, intent: enforce }))
      history(fixture.root)
      write(
        fixture.root,
        'orders.feature',
        feature + (moved ? rejectedOrder : acceptedOrder + rejectedOrder),
      )
      if (moved) write(fixture.root, 'second.feature', feature + acceptedOrder)
    }
    write(
      fixture.root,
      'bonsai.json',
      JSON.stringify({ ...fixture.config, intent: { ...intent, mode: 'review' } }),
    )
    if (!replay && !moved)
      write(fixture.root, reviewed, JSON.stringify({ ...fixture.config, intent: enforce }))
    return invoke([
      'check',
      ...(moved ? [] : ['--serial']),
      '--root',
      fixture.root,
      ...(replay || moved ? ['--intent-base', 'HEAD'] : ['--policy', join(fixture.root, reviewed)]),
    ])
  } finally {
    fixture.dispose()
  }
}
