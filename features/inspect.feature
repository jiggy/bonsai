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

  Scenario: Read-only explanations distinguish a contracted handler from a missing component
    The placeOrder handler has saved requirements for quantity 1 to be accepted and quantity 0 rejected.
    Loading its application module and placing an order each record a separate side effect.
    The maintainer inspects that handler and a missing.ts file outside an independent copy
    of the order application. Automation must distinguish the missing target from a successful explanation.
    When I invoke "explain" with {"target": "orders.ts#placeOrder"}
    Then response "exitCode" equals 0
    And response "components.length" equals 1
    And response "components[0].id" equals "orders.ts#placeOrder"
    And response "requirements" equals [{"action":"place-order","selector":"status","expected":"accepted"},{"action":"place-order","selector":"status","expected":"rejected"}]
    And response "applicationLoaded" equals false
    And response "handlerExecuted" equals false

    When I invoke "explain" with {"target": "missing.ts"}
    Then response "exitCode" equals 4
    And response "applicationLoaded" equals false
    And response "handlerExecuted" equals false

  Scenario: Checkout intent connects an order handler to the reasons to keep it
    While reviewing a change to placeOrder, a maintainer needs to see which commitment it serves.
    The pickup-order product helps neighborhood grocers accept accurate customer orders for pickup.
    Customers need to place an order for the items and quantities they want. The team has reviewed
    the checkout commitment to accept orders only for positive quantities. The order examples
    inherit its @intent:checkout tag from their feature.
    When I invoke "explain" with {"target": "orders.ts#placeOrder", "intentTag": "checkout"}
    Then response "exitCode" equals 0
    And response "requirements" equals [{"action":"place-order","selector":"status","expected":"accepted"},{"action":"place-order","selector":"status","expected":"rejected"}]
    And response "applicationLoaded" equals false
    And response "handlerExecuted" equals false
    And response "components[0].intent[0].status" equals "linked"
    And response "components[0].intent[0].commitment.id" equals "checkout"
    And response "components[0].intent[0].jobs[0].id" equals "order"
    And response "components[0].intent[0].purpose" equals "Help neighborhood grocers accept accurate customer orders for pickup"

  Scenario: Checkout intent exposes a broken link while keeping obligations visible
    While considering retiring placeOrder, a maintainer finds the same order requirements
    under the @intent:legacy-checkout tag. The saved intent defines checkout, but legacy-checkout is unknown.
    When I invoke "explain" with {"target": "orders.ts#placeOrder", "intentTag": "legacy-checkout"}
    Then response "exitCode" equals 0
    And response "requirements" equals [{"action":"place-order","selector":"status","expected":"accepted"},{"action":"place-order","selector":"status","expected":"rejected"}]
    And response "components[0].intent[0].status" equals "unknown"

  Scenario: An overdue checkout experiment calls for review and keeps its order requirements
    A pickup-order maintainer reviewing placeOrder needs to decide whether to keep the positive-quantity rule.
    The team is testing whether that rule prevents empty pickup orders and plans to review rejected orders
    and customer feedback by June 30, 2020. The date has passed without recorded evidence.
    The examples tagged @intent:checkout still accept a positive quantity and reject a zero quantity.
    When I invoke "explain" with {"target":"orders.ts#placeOrder","intentTag":"checkout","bet":{"hypothesis":"Rejecting zero quantities prevents empty pickup orders","review":"Review rejected orders and customer feedback","reviewBy":"2020-06-30"}}
    Then response "exitCode" equals 0
    And response "requirements" equals [{"action":"place-order","selector":"status","expected":"accepted"},{"action":"place-order","selector":"status","expected":"rejected"}]
    And response "applicationLoaded" equals false
    And response "handlerExecuted" equals false
    And response "components[0].intent[0].commitment.state" equals "experimental"
    And response "components[0].intent[0].review[0].status" equals "due"
    And response "components[0].intent[0].commitment.bet.review" equals "Review rejected orders and customer feedback"
