@intent:product-review
Feature: See which commitments need a decision
  A maintainer needs to see unresolved product decisions even when the check passes.

  Scenario: A maintainer can see two commitments that need review in two entries
    The pickup team has a passing project and limits the human report to two entries.
    The alternate pickup pilot is overdue and its saved evidence contradicted the hypothesis.
    It declares legacy pickup receipts as a prerequisite.
    Legacy pickups are retiring, and existing clients still need their receipts until they migrate.
    The pilot's two findings must leave room for the retirement decision.
    When I invoke "check" with {"fixture": "product-review", "limit": 2}
    Then response "exitCode" equals 0
    And response "reviewCommitments" equals ["alternate-pickup", "legacy-pickup"]
