import { join } from 'node:path'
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

// Approval recorded for the complete, tagged order feature before any withdrawal.
const approvedOrders = [
  'd45814d246c10156a27d86f069e2921d939a761e0d6e8de9bb71cd6c686b131e',
  '0782dbe6bf267a183756a2f8985c1a1e46156afcffbb26913b7b3bf471a53207',
]

export function checkIntent(input: { change?: 'weakened' }) {
  const protectedOrder = input.change === 'weakened'
  const feature = `${protectedOrder ? '@intent:checkout\n' : ''}Feature: Place orders\n`
  const fixture = project(
    {
      'bindings.py': 'from orders import place_order\nactions = {"place-order": place_order}\n',
      'orders.py':
        'def place_order(request):\n    return {"status": "accepted" if request["quantity"] > 0 else "rejected"}\n',
      'orders.feature': feature + acceptedOrder + (protectedOrder ? '' : rejectedOrder),
    },
    {},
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
          }
        : {},
    }
    const reviewed = 'reviewed.json'
    write(
      fixture.root,
      'bonsai.json',
      JSON.stringify({ ...fixture.config, intent: { ...intent, mode: 'review' } }),
    )
    const approved = protectedOrder ? approvedOrders : []
    write(
      fixture.root,
      reviewed,
      JSON.stringify({ ...fixture.config, intent: { ...intent, mode: 'enforce', approved } }),
    )
    return invoke([
      'check',
      '--serial',
      '--root',
      fixture.root,
      '--policy',
      join(fixture.root, reviewed),
    ])
  } finally {
    fixture.dispose()
  }
}
