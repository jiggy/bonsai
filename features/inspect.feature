Feature: Understand the gate without running the application
  A maintainer investigating a budget or ancestry decision needs to inspect the effective policy
  and the selected component's requirements without triggering application side effects.

  Scenario: A maintainer can inspect the project's saved bootstrap allowance
    The order application has a saved bootstrap allowance of 1000.
    Loading its application module and placing an order each record a separate side effect.
    When I invoke "config-show" with {}
    Then response "exitCode" equals 0
    And response "config.policy.bootstrap" equals 1000
    And response "applicationLoaded" equals false
    And response "handlerExecuted" equals false

  @intent:withdrawal-impact
  Scenario: Inspect what retiring a pickup commitment would leave unsupported
    A maintainer is planning to withdraw legacy pickup receipts after clients
    migrate. The old client still needs receipts, and both clients need regular
    ordering. Both handlers use the same status formatter. The alternate pickup
    experiment declares legacy receipts as a prerequisite and has no shared
    contracts with them. Email receipts declare the same rollout flag as the
    legacy receipt trial and are still offered. The maintainer needs that
    declaration before changing the flag. The preview should also surface the
    dependent experiment, the migration obligation, the receipt handler that
    would lose ancestry, and the ordering behavior, formatter, and module
    startup to keep. If the receipt binding is removed while its scenario
    remains required, the missing connection prevents a withdrawal analysis.
    When I invoke "impact" with {"commitment": "legacy-pickup"}
    Then response "commitment.obligation" equals "Keep pickup receipts available until legacy clients migrate"
    And response "dependentCommitments" equals [{"id":"alternate-pickup","state":"experimental"}]
    And response "rolloutFlag" equals {"reference":"checkout-production/pickup-receipts","otherCommitments":[{"id":"email-receipts","state":"established"}]}
    And response "withdrawnActions" equals ["pickup-receipt"]
    And response "sharedActions" equals ["place-order"]
    And response "components.withoutAncestry" equals ["orders.py#pickup_receipt"]
    And response "components.shared" equals ["orders.py#<module>", "orders.py#place_order", "orders.py#status"]

    When I invoke "impact" with {"commitment": "legacy-pickup", "unbound": true}
    Then response "exitCode" equals 2

  Scenario: Read-only explanations trace current checkout obligations, review, and broken links
    The placeOrder handler has saved requirements for quantity 1 to be accepted and quantity 0 rejected.
    Loading its application module and placing an order each record a separate side effect.
    The pickup-order product helps neighborhood grocers accept accurate customer orders for pickup.
    Customers need to submit the quantities they want. The team is testing whether rejecting zero
    prevents empty orders. They agreed to review rejected orders and customer feedback by June 30, 2020,
    and the date has passed without recorded evidence. Both examples inherit the checkout commitment.
    The zero-quantity example also carries a stale legacy-checkout link. Both obligations remain visible.
    Automation distinguishes a missing target from an explanation of the handler.
    When I invoke "explain" with {"target":"orders.ts#placeOrder","intentTag":"checkout","staleIntent":true,"bet":{"hypothesis":"Rejecting zero quantities prevents empty pickup orders","review":"Review rejected orders and customer feedback","reviewBy":"2020-06-30"}}
    Then response "exitCode" equals 0
    And response "components.length" equals 1
    And response "components[0].id" equals "orders.ts#placeOrder"
    And response "requirements" equals [{"action":"place-order","selector":"status","expected":"accepted"},{"action":"place-order","selector":"status","expected":"rejected"}]
    And response "applicationLoaded" equals false
    And response "handlerExecuted" equals false
    And response "components[0].intent[0].status" equals "linked"
    And response "components[0].intent[0].commitment.id" equals "checkout"
    And response "components[0].intent[0].jobs[0].id" equals "order"
    And response "components[0].intent[0].purpose" equals "Help neighborhood grocers accept accurate customer orders for pickup"
    And response "components[0].intent[0].commitment.state" equals "experimental"
    And response "components[0].intent[0].review[0].status" equals "due"
    And response "components[0].intent[0].commitment.bet.review" equals "Review rejected orders and customer feedback"
    And response "components[0].intent[1].status" equals "unknown"

    When I invoke "explain" with {"target": "missing.ts"}
    Then response "exitCode" equals 4
    And response "applicationLoaded" equals false
    And response "handlerExecuted" equals false
