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

  Scenario: Review related experiments together by their shared outcome
    The pickup team measures missed pickups as a shared objective.
    A later pickup window has supporting evidence, while a reminder trial is inconclusive.
    The maintainer needs to see these commitments together to decide what to try next.
    The older receipt migration still needs its own review, and all current obligations pass.
    When I invoke "check" with {"fixture": "product-review", "limit": 3, "withObjective": true}
    Then response "exitCode" equals 0
    And response "reviewObjectives" equals [{"id":"pickup-completion","commitments":["alternate-pickup","pickup-reminder"]}]
