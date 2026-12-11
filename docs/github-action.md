# GitHub Action

Use Bonsai as a required check to block pull requests whose combined merge
candidate exceeds the project's retained-token allowance. Growth within the
allowance can pass. A reduction that still leaves the project over budget fails.

The action also fails on failed behavior, unrooted production code, incomplete
analysis, missing or mismatched evidence, invalid configuration, and execution
errors. Only a complete Bonsai pass succeeds. There is no allowance override in
the action.

## Licensing

The adapter files `action.yml` and `.github/action/run.ts` use the
[MIT license](../LICENSE-ACTION). The Bonsai checker they invoke, including
shared source imported from `src/`, is separately licensed under
[Bread License 1.0](../LICENSE.md). Downloading the Action does not buy a Bonsai
company license or extend the adapter's MIT grant to the checker.

Personal non-business use, genuine evaluation, and qualifying business use below
US$1 million in consolidated Group annual revenue are free. Ordinary development
and CI at or above that threshold need paid or existing permission; see
[Bonsai's price schedule](../PRICING.md). Generic runner-infrastructure charges
do not themselves buy that permission.

For ordinary purchased coverage, pin the reviewed full source commit identified
by a covered official release. Later uncovered releases need applicable
permission even when a moving tag selects them automatically. Raw development
snapshots remain available under applicable free permissions or a separate grant.
The earlier `v0` release retains its previous terms; a new official release
containing the adoption must be published before its company-purchase coverage
can be used. The [component notices](../LICENSES.md) explain distribution and
source obligations.

## Add it to a repository

First initialize Bonsai, connect the real application handlers, and commit the
reviewed `bonsai.json`, bindings, and executable contracts to the base branch.
A base without configuration fails; the action does not silently fall back to
the PR's proposed rules.

Replace `<reviewed-release-commit-sha>` with the chosen release's full source
commit, then save this as `.github/workflows/bonsai.yml`:

```yaml
name: Bonsai
on:
  pull_request:
  merge_group:
permissions:
  contents: read
jobs:
  allowance:
    name: Bonsai allowance
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 # v2
        with:
          bun-version: 1.4.4
      - run: bun install --frozen-lockfile --ignore-scripts
      - name: Check Bonsai allowance
        id: bonsai
        uses: jiggy/bonsai@<reviewed-release-commit-sha> # Replace with a covered release's full SHA.
      - name: Save Bonsai report
        if: always() && steps.bonsai.outputs.report-path != ''
        uses: actions/upload-artifact@v4
        with:
          name: bonsai-report
          path: ${{ steps.bonsai.outputs.report-path }}
          retention-days: 14
```

A protected gate requires a workflow definition controlled outside the candidate
PR. Configure an organization or enterprise ruleset with **Require workflows to
pass before merging**, select the maintained source repository, protected ref,
and workflow path, target the destination branch, and set enforcement to
**Active**. Keep the source workflow and its Action SHA pin under trusted
maintainer control, and do not grant contributors a ruleset bypass. The example
above can serve as that required source workflow. GitHub documents
[required workflows](https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-workflows-to-pass-before-merging)
and their [event and source-repository requirements](https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/troubleshooting-rules#troubleshooting-ruleset-workflows).

Requiring only the **Bonsai allowance** status-check name is insufficient:
a PR can keep that name and replace its candidate-controlled workflow with a
successful no-op. A full Action SHA pin and read-only token do not prevent the
workflow from omitting the Action altogether. An independently required source
workflow must still run and pass even if a PR removes or replaces its local
workflow.

Before relying on the gate, open a disposable PR with a known Bonsai rejection
and replace its local workflow with a successful no-op using the same job name.
Confirm that the independently required source workflow still runs Bonsai,
reports the rejection, and blocks merging. A green same-name job must not satisfy
that requirement. If this probe can merge, repair the ruleset before treating the
check as a protected gate.

Require an up-to-date branch or use a merge queue. A failing action alone does
not configure GitHub's merge permissions. Run the required workflow for every PR;
avoid path filters, job conditions, and `continue-on-error` on the allowance check.

The default PR checkout is GitHub's test merge commit; do not replace it with
the PR head. `merge_group` checks the queued merge candidate. Full history makes
the exact base revision available, including for fork PRs.

The dependency step prepares the consuming application. The action separately
installs its checker dependencies from its own frozen lockfile, disables install
scripts, and invokes its own CLI directly. It does not run the candidate's
`bonsai` package script or depend on a published npm release. If the consuming
application needs generated assets, prepare those explicitly in the same
read-only job.

### Protect the reviewed policy

Delegate ownership of `bonsai.json` and the ownership file to trusted maintainers
with repository write access. For example, put these entries in the base
branch's `.github/CODEOWNERS`, substituting your visible team and actual paths. Put
them after any patterns that would otherwise match the same files.

```text
/bonsai.json         @your-org/bonsai-policy-maintainers
/.github/CODEOWNERS  @your-org/bonsai-policy-maintainers
```

On the protected destination branch, require pull requests and code-owner
approval, dismiss stale approvals, and require approval of the most recent
reviewable push from someone other than the pusher. Keep bypass and review
dismissal privileges under trusted administration. Apply this protection even
when an independently required workflow runs the check. The workflow evaluates
the old policy on a policy-change PR. A merged policy becomes the authority
for subsequent checks. Before relying on the protection, verify that a disposable
policy-only PR stays blocked without its code owner's approval and that an
edited policy needs fresh approval. [Required reviews](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-a-pull-request-before-merging) · [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners#codeowners-and-branch-protection)

Where required-workflow rules are unavailable, also assign a trusted code owner
to the consuming workflow files. That setup relies on owner review to prevent
workflow substitution. Repository administrators configure these protections
in GitHub. Use the job as feedback until the protections are configured and exercised.

## Inputs and outputs

| Input | Default | Purpose |
| --- | --- | --- |
| `working-directory` | `.` | Git repository root containing `bonsai.json`; relative to the workspace or absolute |
| `base` | PR base SHA or merge-group base SHA | Exact reviewed revision supplying policy, maintained inventory, and the historical contract plan for enforced intent |
| `serial` | `false` | Set to `true` for ordered scenarios sharing application state |

For push or manual workflows, pass `base` explicitly. A missing or unavailable
base fails with repair guidance. Subprojects inside a larger Git repository are
not supported by the CLI's base comparison; check a repository root.

| Output | Meaning |
| --- | --- |
| `status` | `pass`, `reject`, `incomplete`, or `error` |
| `exit-code` | Original CLI exit code, when the CLI ran |
| `retained-tokens` | Candidate's raw retained token count |
| `retained-cost` | Weighted retained cost when the reviewed policy selects it |
| `retained-model` | Measured model, when available |
| `allowance-unit` | `tokens` or `cost-units` for the allowance and required reduction |
| `allowance` | Global ceiling under the base policy |
| `required-reduction` | Cost to reclaim in the stated allowance unit |
| `report-path` | Absolute path to the raw JSON report, suitable for artifact upload |

The job summary shows the verdict, measured tokens, allowance, required
reduction, reviewed base commit, and blocking findings. Incomplete measurements are labeled
provisional. A malformed report or disagreement between report and CLI exit code
fails with `status: error`; it cannot produce a passing verdict. Outputs and
reports remain available after an ordinary rejected or incomplete check.
When the base enforces product intent, a pass also requires a successful
enforce-mode assessment and evidence for the action's selected execution profile.
The summary identifies the active weighted model and shows advisory product
review findings separately from blockers. The saved JSON includes the
evaluator's per-file retained measurement when available and the full
`productReview` projection when effective intent is configured.
Dependency installation failures fail the action before a CLI report exists.

## Policy and execution boundaries

The action resolves the base to an exact commit and reads its `bonsai.json`
with Git. It preserves the original configuration bytes, including JSON comments,
and runs the real candidate `check` with that reviewed configuration as
`--policy`. The CLI supplies configuration validation, inventory, token accounting,
and acceptance. No base handlers execute and no base dependencies are installed.

The exact base supplies policy and inventory. Candidate edits to limits,
maintained paths, or saved exclusions cannot relax that run. The wrapper clears
ambient `BONSAI_POLICY`, `BONSAI_BASE`, and `BONSAI_ROOT` overrides. Intentional
policy or inventory changes need their own review and take effect when adopted
into the trusted base.

If the base sets `intent.mode` to `enforce`, the action also supplies its exact
SHA as `--intent-base`. This compiles the historical scenario plan under the
explicit `--policy` and uses it to select the applicable ordered approval.
The default isolated workflow matches the scenario fingerprints and their
multiplicity regardless of file order. Set the protected `serial` input for
workflows that rely on reviewed across-scenario order.
Use the CLI's `--base` when you also need historical retained-cost and allowance
comparisons. Review mode and configurations without intent keep the
candidate-only check.

To replace a plan, get fresh code-owner approval for the `bonsai.json` change
that adds the exact `intent.transition` fingerprints while keeping the current
contracts. Land the approved policy change, then review and land the replacement
as a subsequent change. Once the protected base contains the replacement, the
gate rejects the old plan. Reconcile `intent.approved` and remove
`intent.transition` in another reviewed policy change. For each policy PR in
this sequence, also check the candidate with `--policy PATH` pointing to the
proposed configuration and `--intent-base REVISION` pointing to the reviewed base.
[Scope approval walkthrough](adoption.md#authorize-product-scope)

Pin Bonsai to a reviewed full commit SHA containing `action.yml`, identified
by an official release covered by your applicable permission. Publishing source
or changing a branch does not itself publish that release; no `v1` is implied.
Protect the consuming workflow and review contract changes: the action cannot
judge whether newly added observations describe warranted product behavior.

Candidate handlers still execute with the runner's privileges. Use an ephemeral
GitHub-hosted runner, a read-only token, no persisted checkout credentials, and
no secrets. Do not execute PR code under `pull_request_target` or in jobs with
write permissions. Process separation is not a hostile-code sandbox or an
independently published trusted admission service. The current TypeScript and
native-platform limits still apply; the example targets supported Linux x64.

Bonsai's own CI exercises this action against passing, rejected, and incomplete
consumers and publishes the real root verdict. During stabilization its
documented root overage remains a non-blocking development measurement. That
repository workflow exception does not change this action's strict result or
the recommended required-check workflow above.

Candidate handlers execute in a separate worker heap inside each application
subprocess. No verifier IPC descriptor is inherited. Bootstrap input is closed
before candidate startup; a private native message port carries selected values.
The subprocess main runtime keeps a fresh authentication key outside the candidate
heap, terminates that runtime, then writes an authenticated result file. The
verifier checks it after successful process exit. Assertions and
evidence serialization stay in the verifier. There is no signing key in the
candidate heap, and public parent-port posts are ignored. The private port is
started and its native operations captured before binding import, so replacement
of port methods during initialization cannot acquire it. This protects the
JavaScript evidence path from transport replacement, prototype setters, and heap
key recovery. It does not sandbox runner privileges, files, or native debuggers;
the permissions and isolation limits above still apply.

