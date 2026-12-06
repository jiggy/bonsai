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

export function checkIntent(input: { change?: 'weakened' }) {
  const protectedOrder = input.change === 'weakened'
  const feature = `${protectedOrder ? '@intent:checkout\n' : ''}Feature: Place orders\n`
  const fixture = project(
    {
      'bindings.py': 'from orders import place_order\nactions = {"place-order": place_order}\n',
      'orders.py':
        'def place_order(request):\n    return {"status": "accepted" if request["quantity"] > 0 else "rejected"}\n',
      'orders.feature': feature + acceptedOrder + rejectedOrder,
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
    const approved: string[] = []
    if (protectedOrder) {
      const original = invoke(['explain', 'orders.py', '--root', fixture.root])
      if (original.exitCode !== 0 || !Array.isArray(original.intent?.cases))
        throw new Error('Review fixture must expose the original order plan')
      for (const entry of original.intent.cases) approved.push(entry.fingerprint)
      write(fixture.root, 'orders.feature', feature + acceptedOrder)
    }
    write(
      fixture.root,
      reviewed,
      JSON.stringify({ ...fixture.config, intent: { ...intent, mode: 'enforce', approved } }),
    )
    return invoke(['check', '--root', fixture.root, '--policy', join(fixture.root, reviewed)])
  } finally {
    fixture.dispose()
  }
}
