import { join } from 'node:path'
import { history } from './ancestry.ts'
import { invoke } from './cli.ts'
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

export function checkIntent(input: { change?: 'weakened' | 'obligation' | 'replay' | 'trial' }) {
  const protectedOrder = input.change !== undefined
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
    if (replay) {
      write(fixture.root, 'bonsai.json', JSON.stringify({ ...fixture.config, intent: enforce }))
      history(fixture.root)
      write(fixture.root, 'orders.feature', feature + acceptedOrder + rejectedOrder)
    }
    write(
      fixture.root,
      'bonsai.json',
      JSON.stringify({ ...fixture.config, intent: { ...intent, mode: 'review' } }),
    )
    if (!replay)
      write(fixture.root, reviewed, JSON.stringify({ ...fixture.config, intent: enforce }))
    return invoke([
      'check',
      '--serial',
      '--root',
      fixture.root,
      ...(replay ? ['--intent-base', 'HEAD'] : ['--policy', join(fixture.root, reviewed)]),
    ])
  } finally {
    fixture.dispose()
  }
}
