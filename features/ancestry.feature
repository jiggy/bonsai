Feature: Retain production code only through declared product behavior
  A maintainer needs code justified by reviewed product promises, rather than
  by unit-test activity or candidate changes to the admission rules.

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

  Scenario: Testing production code does not create contract ancestry
    The contract exercises app.ts#live successfully. The unit test exercises
    both live and dead, but dead.ts#dead has no product contract.
    When I invoke "check" with {"fixture": "ancestry", "case": "mixed-test"}
    Then response "exitCode" equals 1
    And response "decision.status" equals "reject"
    And response "handlerExecuted" equals true

  Scenario: Registration without a contract does not justify a production handler
    Both live and dead are registered actions, but only live has a contract.
    The declared behavior succeeds; merely registering dead cannot justify it.
    When I invoke "check" with {"fixture": "ancestry", "case": "uncontracted-registration"}
    Then response "exitCode" equals 1
    And response "decision.status" equals "reject"
    And response "handlerExecuted" equals true

  Scenario: An imported local dependency outside the maintained inventory blocks verification
    The declared handler imports dead.ts, but the policy does not measure that file.
    Its potentially successful result cannot justify running unmeasured code.
    When I invoke "check" with {"fixture": "ancestry", "case": "missing-inventory"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"
    And response "handlerExecuted" equals false

  Scenario: Raising candidate policy does not increase the reviewed allowance
    The reviewed base permits 400 tokens. The candidate raises its own limit to
    100000 and adds retained material without adding product behavior.
    The maintainer accesses the checkout through a symbolic directory alias.
    When I invoke "check" with {"fixture": "ancestry", "case": "trusted-budget"}
    Then response "exitCode" equals 1
    And response "decision.status" equals "reject"
    And response "decision.ceiling" equals 400
    And response "handlerExecuted" equals true
    When I invoke "config-show" with {"fixture": "ancestry", "case": "trusted-budget"}
    Then response "exitCode" equals 0
    And response "origin.policy" equals "base"
    And response "config.policy.bootstrap" equals 400
    And response "handlerExecuted" equals false

  Scenario: Candidate exclusions and nested project markers cannot hide reviewed source
    The base maintains all of src. The candidate narrows its maintained paths,
    edits exclusions and .gitignore, and adds a nested Bonsai project marker.
    Its two new uncontracted functions must still prevent acceptance.
    When I invoke "check" with {"fixture": "ancestry", "case": "trusted-scope"}
    Then response "exitCode" equals 1
    And response "decision.status" equals "reject"
    And response "snapshot.unrooted" equals ["src/dead.ts#dead", "src/nested/hidden.ts#hidden"]

  Scenario: An explicit policy deliberately selects different admission rules
    The reviewed base permits 400 tokens, while the explicitly selected policy
    permits 100000. The maintainer deliberately selects those rules for this check.
    When I invoke "check" with {"fixture": "ancestry", "case": "explicit-policy"}
    Then response "exitCode" equals 0
    And response "decision.status" equals "pass"
    And response "decision.ceiling" equals 100000

  Scenario: A type error prevents execution even when the declared result would match
    The handler would return the expected status, but its source assigns text to
    a numeric variable. A successful response cannot replace valid source analysis.
    When I invoke "check" with {"fixture": "ancestry", "case": "type-error"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"
    And response "handlerExecuted" equals false
