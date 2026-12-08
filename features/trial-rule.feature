Feature: Resume a comparison under its original decision rule
  When evidence arrives after a handoff, the maintainer needs a fresh session to
  apply the rule agreed before the results were known. The saved rule stays
  available independently of the editable note.

  Scenario: Recover the agreed rule after the working note changes
    The saved rule requires an improvement of 20 points. The editable note
    changes to 10 points after the team starts collecting results.
    When I invoke "trial-rule" with {"rule":"Require improvement of 20 points.","changedNote":"Require improvement of 10 points."}
    Then response "exitCode" equals 0
    And response "rule" equals "Require improvement of 20 points."

  Scenario: Saving a revised note preserves the previously saved rule
    An agent tries to save the edited 10-point rule over the 20-point rule that
    the handoff already refers to.
    When I invoke "trial-rule" with {"rule":"Require improvement of 20 points.","changedNote":"Require improvement of 10 points.","saveAgain":true}
    Then response "exitCode" equals 1
    And response "savedRule" equals "Require improvement of 20 points."

  Scenario Outline: An unverified copy cannot supply the decision rule
    A fresh session receives the checksum recorded before results were collected.
    Its local copy has either changed or gone missing.
    When I invoke "trial-rule" with {"rule":"Require improvement of 20 points.","savedCopy":"<copy>"}
    Then response "exitCode" equals 1
    And response "rule" equals ""
    Examples:
      | copy    |
      | changed |
      | missing |
