# Work within a Bonsai budget

Help the user get an outcome, learn which behavior is worth keeping, and honor
the promises the project has made. Use the sections that resolve the current
question. The effective policy, approved scope, and required evidence govern
acceptance. The techniques below support that work.

## 1. Establish product intent

Start from the request or the trial result, even with no working-tree diff.
Identify the user's job, the promise or hypothesis at stake, the evidence
already available, and what the request or an earlier review authorizes.
Use the project's instructions, effective intent, contracts, and relevant
decision records. [Product intent](https://github.com/jiggy/bonsai/blob/main/docs/product.md)

Start with guidance available to the project. Load an approved installed skill
by name when it addresses the decision. If the project uses a skill dealer,
ask it for focused options when local guidance leaves a material gap. Follow
the project's approval process for any provider you adopt.

### Shape the user experience

Use the project's chosen experience-design guidance whenever a consequential
choice changes what someone understands, can do, or sees after acting. A choice
can emerge while planning a journey, building a component, refining an
interaction, or reviewing recovery. Resolve local choices within the authorized
change where their consequences become clear. A routine repair
with an established outcome can proceed directly.

When the project chooses `experience-design`, load its approved installed
skill by name. Apply it when the choice is consequential, even when the answer
looks obvious. The [upstream skill](https://github.com/jiggy/bonsai/blob/main/skills/experience-design/SKILL.md) helps
projects discover it. The project selects its providers. With no specialist guidance,
consider what the person knows on arrival, what they need to understand before
acting, and how they recognize the result or recover. An agreed observable
condition can become a contract. Treat predicted reactions as hypotheses.
[Worked rescheduling contract](bdd.md#show-what-a-reschedule-changes)

### Deliver behavior already owed

Carry an authorized fix or replacement through implementation and fresh
verification. Use `bonsai explain <file-or-component> --json` when the path to
the promise is unclear. In review mode, unresolved intent links are advisory
when other records establish the promise. In enforce mode, resolve blocking
links or plan changes with the [protected scope process](adoption.md#authorize-product-scope).
Ordinary engineering review suffices for work within the approved scope.
If a request combines an authorized fix with an uncertain proposal, finish the
fix independently when possible.

### Investigate a proposal or resume a trial

Resolve uncertainty in proportion to the decision. A credible prior finding,
a usability observation, a controlled rehearsal, and a live experiment answer
different questions. Consult project-approved discovery, measurement, or
evaluation guidance where the distinction matters. If an objective is present,
`bonsai explain objective <id>` recovers related findings from effective intent,
including current experimental and retiring records.

Identify what result would change the decision and what could bias the comparison.
Where hindsight matters, settle the decision criterion and credible comparison
before collecting fresh evidence. Keep enough provenance and limitations in an
existing record to interpret the result, resume the trial, or compare it later.
Label a rehearsal as such. When evidence requires an unavailable observation,
prepare the smallest way to obtain it and report what remains.

Record each materially different trial under a stable identity in the linked
decision record. Preserve earlier findings when revising a commitment's current
bet. Name what a dependency requires, such as a prior finding, a deployed
capability, an operational guarantee, or a scope decision. An upstream result can
support its hypothesis while its readiness remains open. [Trial records](adoption.md#review-experiments-and-retire-commitments)

### Decide whether to change a promise

Use applicable findings, their limits, and continuing obligations to propose
retaining, revising, or withdrawing a promise. Material scope changes need an
authorized decision covering the affected observations. Trials and checker
results inform that decision. Reuse an existing approval when it covers the change.

Use `bonsai impact <commitment> --json` under the effective policy to see which
observations and code may be affected by withdrawal. Preserve owed behavior and
checks through any migration, including while a commitment is retiring. Prune
obsolete code and exclusive support once their obligations are resolved. Report
actual retained savings separately from changes in allowance.
[Lifecycle and protected transition](adoption.md#review-experiments-and-retire-commitments)

### Choose the complete delivery slice

Choose the smallest change that serves the agreed outcome at the real application
boundary, including meaningful rejection and recovery. Let the risk and uncertainty
determine how much design or technical proof is useful. Review the assembled
result from the person's situation and revisit any consequential decision the
implementation uncovered. [Behavior-driven development](bdd.md)

### Release and review a product experiment

Use the project's measurement and release guidance when a decision requires
exposure. Establish enough observability to judge consequential behavior,
including outside experiments. When the differences matter, distinguish
assignment, actual exposure, user action, and authoritative outcome. Choose
exposure, spending, and recovery protections proportional to risk. A flag
reference documents a declared relationship. Release owners verify actual
dependencies, safe defaults, and recovery in their own systems.

Put the review condition and decision record reference in `bet.review`. At review,
record what happened, the source and uncertainty of the finding, and the decision
it informed. Keep the continuation threshold for investment distinct from what the
evidence establishes about the effect. Use `bet.evidence` for the product finding and
`bet.guardrail` for a relevant operational finding. The maintainer owns the scope
decision. The checker verifies the executable obligations independently.

When ending a trial, settle exposure and continuing obligations with the release
owner. Remove obsolete variants, flag configuration, and exclusive support as
they become unnecessary. Keep the record and verify the resulting candidate.
[Worked lifecycle example](adoption.md#example-review-a-pickup-receipt-pilot)

## 2. Establish the gate

Find the project's acceptance command, checker version, maintained inventory,
effective policy, and execution profile. Use `bonsai config show --json` with
the gate's root, base, and policy arguments when the effective config is unclear.
`check` executes application code in the project's approved environment.
[Set up a project](adoption.md) · [Supported boundaries](usage.md#limits-and-next-steps)

## 3. Measure the starting point

Use the project's gate. Without a wrapper, start from the project root with:

```sh
bonsai check --json
```

Preserve governing options such as `--root`, `--base`, `--intent-base`, and
`--policy`. Compare retained size and allowance under the same policy and
inventory rules. Normal reports contain `decision` and `snapshot`. Establish
which results are measured and which still lack evidence.
[Read a check result](usage.md#read-a-check-result)

## 4. Specify, implement, and prune

Use concrete examples to discover the promised rule, then verify it at a real
boundary. Follow [BDD](bdd.md) for discriminating examples, meaningful red/green
verification, sensitivity of retrospective coverage, and placement of technical
tests. For probabilistic behavior, verify stable obligations executably and
consult appropriate evaluation expertise for variable quality or live outcomes.

Reuse the canonical public action and observation for variants that fulfill the
same promise. Verify every required observation even when pairs are shared.
Technical telemetry, aliases, and repeated examples grant no allowance.
Supporting tests inherit ancestry through contracted production. Retained
wrappers, tests, and unrooted source still count in full.

Prefer changes that reduce the total burden of maintaining the promised behavior.
A split is useful when it improves a meaningful responsibility or makes a part
easier to replace. Judge the result including glue and tests. Retire obsolete
layers by preserving their meaningful obligations at the actual boundary.
[Scope approval](adoption.md#authorize-product-scope)

### Decide what to do about exceptional cost

Identify the smallest authorized change that delivers a valuable outcome.
Confirm what the active inventory and metric actually charge. Remove extra
scope and simplify the implementation. Recheck the obligations and measure
what the candidate saves. If the work still cannot fit, consider a smaller
promise or defer it. Use scope review to change a promise.

If the metric misstates the cost or the allowance is a poor fit for essential,
valuable work even when accurately measured, bring comparable reports and the
reason for the proposed change to separate policy approval. Keep the actual
verdict under the effective policy and report measured retained savings
separately from changes to the one global allowance.
[Retained cost and policy review](usage.md#review-retained-cost)

## 5. Resolve the verdict

Run the effective gate on the exact candidate and act on its result:

| Result | Next action |
| --- | --- |
| `reject` for size | [Find what drives the retained charge and gap](usage.md#diagnose-a-size-rejection). |
| `reject` for ancestry | Explain the reported components. Restore the real contract connection or remove unsupported scope. |
| `reject` for verification or timing | Repair behavior or verification while preserving the obligations, floors, and deadline. |
| `incomplete` | Resolve the named analysis, configuration, or evidence gap and run again. |
| `pass` | Complete the project's other required checks. |

`bonsai explain` performs static inspection. Fresh, complete `check` evidence
establishes acceptance. Keep required supporting runner reports fresh and complete.
[Supporting verification](verification.md) · [CLI reference](cli.md)

### Verify parallel work together

Close overlaps and verify the exact integrated candidate under one global
allowance. Independent results and cost estimates help coordinate the work.
Acceptance depends on the combined tree and its fresh evidence.

## 6. Report the result

Communicate the final verdict, consequential findings and limits, and any
remaining obligations. Include retained size versus ceiling and any measured
savings, distinguished from changes in scope or allowance. Keep unresolved
violations visible. Respect the project's deployment and review authority.
[Protected CI verification](github-action.md)
