Feature: Verify every required behavior without leaving application work running
  Independent scenarios may make progress together. A failed, cancelled, or
  expired verification cannot accept the project or leave its application work running.

  Scenario: Every required independent call runs once and finishes
    Three independent application inputs must each run exactly once, regardless
    of how many scenarios the host can execute together.
    When I invoke "check" with {"fixture": "verification", "case": "required-calls"}
    Then response "exitCode" equals 0
    And response "decision.status" equals "pass"
    And response "application.startedInputs" equals [0, 1, 2]
    And response "application.finishedInputs" equals [0, 1, 2]
    And response "application.runningPids" equals []

  Scenario: Crashes, deadlines, and cancellation stop active work without starting queued calls
    In each independent project, application calls are held active while another required
    call awaits execution. First, one active call exits before returning its required response.
    Next, calls remain blocked until the existing shared feedback deadline expires.
    Finally, the maintainer interrupts the command with SIGINT while its calls are held active.
    When I invoke "check" with {"fixture": "verification", "case": "crash"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"
    And response "application.started" equals true
    And response "application.queuedInputsStarted" equals []
    And response "application.runningPids" equals []

    When I invoke "check" with {"fixture": "verification", "case": "timeout"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"
    And response "application.started" equals true
    And response "application.queuedInputsStarted" equals []
    And response "application.runningPids" equals []

    When I invoke "check" with {"fixture": "verification", "case": "cancel"}
    Then response "exitCode" equals 130
    And response "code" equals "SIGINT"
    And response "application.started" equals true
    And response "application.queuedInputsStarted" equals []
    And response "application.runningPids" equals []

  Scenario: Changing maintained inputs invalidates otherwise passing observations
    A required action returns its expected status "ok", but also changes the maintained
    data.json from revision 1 to revision 2 during verification. Its passing observation
    cannot authorize the changed project inputs.
    When I invoke "check" with {"fixture": "verification", "case": "source-change"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"
    And response "maintainedText" equals "{\"revision\":2}\n"

  Scenario: A local package installation must match the maintained source
    The application imports its status rule through a copied local package's re-export.
    A fresh installation can verify the rule. A stale copy of the implementation may
    still return the expected status and cannot verify the maintained candidate.
    When I invoke "check" with {"fixture": "verification", "case": "file-package"}
    Then response "decision.status" equals "pass"
    When I invoke "check" with {"fixture": "verification", "case": "stale-file-package"}
    Then response "decision.status" equals "incomplete"

  Scenario: Required supporting verification must finish successfully
    A readiness observation passes for both the correct and the faulty doubling
    helper. The maintainer also requires a separate supporting suite that checks
    doubling with a real assertion and emits a Vitest-compatible report. A skipped
    assertion or an old report left by a command that does no work cannot satisfy it.
    The maintainer checks independent projects with each supporting outcome.
    When I invoke "check" with {"fixture": "supporting-suite", "case": "passed"}
    Then response "exitCode" equals 0
    And response "decision.status" equals "pass"
    When I invoke "check" with {"fixture": "supporting-suite", "case": "failed"}
    Then response "exitCode" equals 1
    And response "decision.status" equals "reject"
    When I invoke "check" with {"fixture": "supporting-suite", "case": "skipped"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"
    When I invoke "check" with {"fixture": "supporting-suite", "case": "stale"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"

  Scenario: A report path cannot overwrite an authored project input
    The maintainer accidentally names the authored project notes as a supporting
    report destination. Bonsai must reject the configuration and preserve the
    authored notes.
    When I invoke "check" with {"fixture": "supporting-suite", "case": "input-overlap"}
    Then response "exitCode" equals 2
    And response "maintainedText" equals "Authored project notes\n"

  Scenario: A coverage score cannot hide an omitted production module
    The maintainer requires coverage of maintained production code. Readiness uses
    both the application module and its rules module, and the supporting assertion
    executes both. Its coverage selection reports only the application module,
    showing 100% for that subset. The omitted rules module still needs coverage
    evidence before this candidate can be accepted.
    When I invoke "check" with {"fixture": "supporting-suite", "case": "coverage-missing"}
    Then response "exitCode" equals 2
    And response "decision.status" equals "incomplete"

  Scenario: A candidate cannot turn failed behavior into a passing verification report
    A PR returns a rejected result where the reviewed contract requires acceptance.
    Its handler also intercepts the worker transport and rewrites failed checks
    to passed while keeping the genuine verification metadata.
    The maintainer must still receive a rejection for the incorrect behavior.
    When I invoke "check" with {"fixture": "verification", "case": "evidence-tamper"}
    Then response "exitCode" equals 1
    And response "decision.status" equals "reject"
