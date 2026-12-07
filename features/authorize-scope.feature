Feature: Authorize product scope through reviewed promises
  A maintainer needs the gate to preserve the behavior reviewers approved and
  account for obligations and temporary trials.

  Scenario: Unapproved behavior uses no allowance and still executes every required example
    The maintainer's reviewed policy requires product authorization and approves no
    order-processing commitments. The candidate sets its local configuration to
    review mode and adds two executable order examples without authorization.
    The handler accepts a positive quantity and rejects zero. The maintainer must
    still see both results, and the change must earn no capacity from either example.
    When I invoke "check" with {"fixture": "intent"}
    Then response "decision.status" equals "reject"
    And response "decision.surface" equals 0
    And response "snapshot.evidence.checks[0].status" equals "passed"
    And response "snapshot.evidence.checks[1].status" equals "passed"

  Scenario: Keeping the same budget pair cannot withdraw an approved rejection
    The maintainer approved two scenarios for the checkout commitment. Both
    observe the status of placing an order, one for a positive quantity and one
    for zero. The candidate removes the required rejection for zero. The passing
    acceptance scenario keeps its contribution, while the missing promise still
    blocks admission.
    When I invoke "check" with {"fixture": "intent", "change": "weakened"}
    Then response "decision.status" equals "reject"
    And response "decision.surface" equals 1
    And response "snapshot.intent.missingApproved" equals 1
    And response "snapshot.evidence.checks[0].status" equals "passed"

  @intent:reviewed-admission
  Scenario: Moving independent checkout examples preserves their approval
    The maintainer approved separate examples that accept a positive quantity
    and reject zero. A contributor exchanges their feature files while keeping
    both examples intact. Each scenario exercises the handler in isolation.
    The revised arrangement should retain the same allowance and run both examples
    under the already reviewed plan.
    When I invoke "check" with {"fixture": "intent", "change": "move"}
    Then response "decision.status" equals "pass"
    And response "decision.surface" equals 1
    And response "snapshot.evidence.checks[0].status" equals "passed"
    And response "snapshot.evidence.checks[1].status" equals "passed"

  Scenario: An exact reviewed plan must still cover an ongoing obligation
    The team is retiring validation for an old pickup client. Its users are
    still owed the rejection of zero quantities until they switch. The reviewed
    plan now contains only the successfully placed order and the candidate
    matches it. The maintainer needs the gate to identify the obligation that
    the plan leaves uncovered.
    When I invoke "check" with {"fixture": "intent", "change": "obligation"}
    Then response "decision.status" equals "reject"
    And response "snapshot.intent.uncoveredObligations" equals ["legacy-checkout"]
    And response "snapshot.evidence.checks[0].status" equals "passed"

  Scenario: A formerly approved example needs fresh approval after withdrawal
    The team approved a replacement checkout plan that keeps the positive
    quantity result and withdraws the zero quantity example. The reviewed
    base already uses the replacement. A contributor restores the old example
    under the original approval. Both examples still pass, but the maintainer
    needs the gate to reject the restored example until it is approved again.
    When I invoke "check" with {"fixture": "intent", "change": "replay"}
    Then response "decision.status" equals "reject"
    And response "snapshot.intent.cases[1].authorized" equals false
    And response "snapshot.evidence.checks[1].status" equals "passed"

  Scenario: An approved trial adds capacity only for behavior beyond established promises
    Customers already receive an order status. The maintainer approves a trial
    showing processing progress as well. A second order status observation earns
    no further capacity. The configured ceiling leaves 100 tokens for the new
    processing observation above the 1000 tokens supported by the lasting promise.
    When I invoke "check" with {"fixture": "intent", "change": "trial"}
    Then response "decision.capacity" equals {"enduringSurface": 1, "enduringCeiling": 1000, "temporaryAllowance": 100}
    And response "decision.surface" equals 2
    And response "decision.ceiling" equals 1100
    And response "snapshot.evidence.checks[2].status" equals "passed"
