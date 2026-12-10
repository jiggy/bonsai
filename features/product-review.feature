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

  Scenario: Review an operational breach even when the trial helped customers
    The later pickup window improved pickup completion in the pilot.
    The recorded cost per pickup exceeded the agreed limit.
    The maintainer needs to review the guardrail before deciding what to keep.
    The result supporting the hypothesis and the source of the cost finding must
    both be visible, and the executable promises still pass.
    When I invoke "check" with {"fixture": "product-review", "limit": 1, "withGuardrail": true, "commitment": "alternate-pickup"}
    Then response "exitCode" equals 0
    And response "reviewEntry" equals "alternate-pickup · Review the operational guardrail before deciding Evidence supports the hypothesis · decisions/window.md · Compare completed pickups Operational guardrail breached · Cost per pickup exceeded the limit · decisions/window-cost.md"

  Scenario: Find what earlier trials taught after pruning a variant
    The pickup team is considering another trial to improve pickup completion.
    A reminder trial was retired after too few customers received the reminder.
    Its code, contracts, and flag are gone. The team kept its decision record.
    The team established a later pickup window after a trial supported it.
    An open trial aimed at the same outcome still awaits a decision.
    When I invoke "explain" with {"fixture": "objective-history", "objective": "pickup-completion"}
    Then response "exitCode" equals 0
    And response "experiments" equals [{"id":"pickup-reminder","title":"Send a pickup reminder","state":"retired","hypothesis":"Reminders improve pickup completion","review":"Compare completed pickups","evidence":{"status":"inconclusive","source":"decisions/pickup-reminder.md","limitations":"Too few customers received the reminder"}},{"id":"pickup-window","title":"Offer a later pickup window","state":"established","hypothesis":"A later window improves pickup completion","review":"Compare pickup windows","evidence":{"status":"supported","source":"decisions/pickup-window.md"}}]
