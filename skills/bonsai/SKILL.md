---
name: bonsai
description: "Act on a fix, replacement, or proposal in a Bonsai project, starting from the request or trial results even with no diff. Also use to adopt Bonsai, write behavior contracts, set up verification or CI, and resolve blocked checks."
---

# Bonsai

For an ordinary request or a trial follow-up, run the request workflow using your tools in the consuming project. Start from the request even if Git is clean. Carry an authorized fix through the actual edit and a fresh project check. For an uncertain proposal, record the intended outcome, how to observe it, and what result would change the decision. Run the bounded comparison or prepare it to resume from that record when the missing observation arrives. [Request workflow](./reference/workflow.md#1-establish-product-intent)

Shape consequential changes to what a person understands, decides, or sees after acting before choosing a slice or executable examples. [Shape the user experience](./reference/workflow.md#shape-the-user-experience)

## Select the workflow

Read the linked guide or section for the current task; load other references when that task needs them.

- **Adopt Bonsai:** read [project setup](./reference/adoption.md). Establish the supported scope, real bindings, a passing baseline, and rejection/recovery probes.
- **Release or review an experiment:** follow [the experiment workflow](./reference/workflow.md#release-and-review-a-product-experiment). Use the saved rule to plan exposure, review the outcome, and carry the decision through cleanup.
- **Write or review behavior contracts:** read [BDD](./reference/bdd.md). Distinguish stakeholder rules from technical regressions, preserve moved assertions, and review what earns allowance.
- **Authorize scope** using [adoption and approval](./reference/adoption.md#authorize-product-scope). Read the effective policy before changing an approved contract or running a migration.
- **Resolve a failed check:** read [verdict recovery](./reference/workflow.md#5-resolve-the-verdict) and [report interpretation](./reference/usage.md#read-a-check-result). Fix incomplete analysis before treating provisional findings as a verified reduction target.
- **Select an adapter or repair setup:** check [supported scope](./reference/usage.md#limits-and-next-steps), [Python scope](./reference/usage.md#native-python-projects), and [native installation](./reference/native-prototype.md#install-and-run).
- **Add required tests or quality floors:** read [supporting verification](./reference/verification.md) for concrete runner formats, fresh reports, and coverage or mutation requirements.
- **Set up CI enforcement:** read the [GitHub Action guide](./reference/github-action.md). A passing development command and an independently protected merge gate provide different guarantees.
- **Check exact commands:** use the [CLI reference](./reference/cli.md) and the installed version's `bonsai --help`.

## Keep the gate authoritative

Find the project's instructions and existing gate command before making changes.
Preserve its root, base, policy, inventory, required observations, and supporting checks.
Run it before and after the change. Use the project's configured checker or an
installed Bonsai release. If the CLI is missing, follow the
[npm setup](./reference/adoption.md#2-establish-a-reproducible-checker).
Without a project wrapper, start with:

```sh
bonsai check --json
```

Use `bonsai explain` with an actual reported file or component to investigate ancestry.
It performs static analysis; rerun `check` to establish acceptance.

Keep one global allowance. More examples, aliases, files, wrappers, or unit tests do not establish more product capability.
Ancestry does not prove necessity or complete behavior coverage, and splitting code does not itself reduce retained cost.
Choose the smallest meaningful components at the application's abstraction level when the split has a beneficiary.

For each change, report the actual verdict, retained size versus ceiling, measured savings, required checks, and unresolved scope.
Report surface or allowance changes separately from code savings.
Only a fresh complete pass supports claiming acceptance; keep rejected and incomplete results visible.
