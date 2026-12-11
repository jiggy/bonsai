# Purpose

Guide pull request review, synchronize skill references, automate formatting, verify proposed changes, and publish the landing page and npm package.

## Ownership

`pull_request_template.md`, `release.sh`, `release.test.sh`, `workflows/ci.yml`, `workflows/release-version.yml`, `workflows/npm-publish.yml`, `workflows/pages.yml`, `workflows/action.yml`, `workflows/standalone-rust.yml`, and the development-only `workflows/rust-backend.yml`.

`workflows/ci.yml` invokes the reference synchronizer owned by `test/` and publishes its generated patch with formatting changes.

The root `action.yml` delegates checker execution and GitHub summaries to `action/run.ts`.

The reusable action installs its own frozen checker dependencies with scripts disabled, validates the Git root and exact PR or merge-group base, and reads the pinned configuration blob with Git replacement disabled. Apply the CLI's strict UTF-8 decoding and preserve the original bytes for valid policies. For an invalid policy blob, retain the CLI diagnostic from the pinned revision and publish an Action error without budget measurements. A passing gate requires agreement between the checker exit code and the validated report. Candidate package scripts and ambient policy overrides cannot select the checker or loosen its policy. Outputs and summaries preserve measured rejection and incomplete verdicts, including the reviewed base commit.

When the reviewed configuration enforces product intent, the adapter passes the resolved SHA as `--intent-base`. The checker reads the reviewed plan from the trusted Git tree without running its application or installing its dependencies. Use that plan to select the applicable approval and block replay of an old plan after transition. Require a successful assessment and passing evidence for the selected execution profile. Show the reported enduring and temporary allowance under the single global ceiling. Render bounded, escaped lifecycle advisories from the checked report separately from blockers. Use the shared configuration parser and keep historical analysis out of checks whose reviewed policy does not opt in.

`workflows/action.yml` verifies the composite action against independent pass/reject/incomplete consumers, asserting actual step outcomes and outputs. Separate read-only ARM64 jobs run action/adversarial regressions and the complete self-host tests; the required action-and-root gate succeeds only if both jobs succeed. The self-host job archives its actual root report. Its root measurement records the strict action failure without blocking stabilization; this exception belongs to this development workflow, never to the reusable action. The complete verification job and focused root regressions use the fixed `ubuntu-24.04-arm` reference runner; x64 consumer checks and supporting-runner checks retain their own coverage. Root regression test steps set `RAYON_NUM_THREADS=1` so nested TypeScript parse pools do not oversubscribe the scenario lanes; this changes resource scheduling, not compiler diagnostics or configured work. Use the same saved feedback deadline, full inventory, and obligations when comparing timings across runners. External required-check examples must remain strict and require an independently protected workflow definition. A status-check name alone cannot prevent a candidate workflow from substituting a passing no-op. Document active required-workflow rules and the weaker trusted-owner-review alternative; do not claim automatic workflow protection from the Action pin or read-only token.

## Local Contracts

The reusable Action preserves raw retained tokens and reports weighted cost
and allowance units under the selected reviewed model. Validate the decision's
retained measurement against the snapshot inventory and reported totals.
Require that measurement on complete checks under either protected weighted model.
Keep per-file facts in the saved JSON and expose the model in `retained-model`.
Summaries and annotations use the active allowance unit. Summarize the shared,
advisory product review with bounded, escaped findings.

The PR template requires change classification before acceptance examples, distinguishing new or changed product rules, missing meaningful examples, and technical regressions. Refactors can preserve existing promises without adding BDD scenarios. Require explicit destinations for moved assertions, meaningful failure evidence, and separate contract-surface, ceiling, retained-size, and gate-verdict reporting. Link scope approval and protected policy reviews where applicable. Record the exact integrated candidate SHA, its check result, and the reviewed base SHA for protected checks. These prompts support human review.

Changes that expose or close an experiment link its existing record with the intended outcome, measure, and decision rule for release and closeout review.

Formatting and candidate validation have read-only tokens with no persisted credentials. Only isolated jobs apply patches, push branch updates, report check results, or deploy Pages. PR validation checks the merge result. Required verification includes Bonsai's executable feature contracts; a passing suite does not claim the root retained-code gate passes.

The read-only formatting job formats canonical sources, then runs `sync-skills` and exports both changes, including new and deleted references.
The isolated writer applies only patch data; verification checks reference freshness after incorporating that commit.
Fork contributors run `bun run sync-skills` locally; fork validation remains read-only and rejects stale references.
Biome leaves generated references to the synchronizer.

The website workflow runs `website:build` and `website:check` with read-only contents and Pages permissions. PRs never configure Pages, upload deployment artifacts, or deploy. Main-branch pushes and manual main-branch runs read existing Pages metadata and upload the checked `_site` output. Pages must already use GitHub Actions as its publishing source; the workflow does not enable or change repository settings.

The isolated deploy job has only `pages: write` and `id-token: write`, targets the `github-pages` environment, and deploys the uploaded artifact without a checkout or candidate commands. Other branches may be checked manually but cannot deploy.

Formatting covers Biome-managed files. Read-only validation installs the pinned native TypeScript checker through Bun and checks types, reference freshness, the complete test suite, the installed package, and the demo. Native differential comparison and session lifecycle coverage run in the ordinary test group without duplicate standalone invocations. Lifecycle coverage preserves compiler reaping when owner death occurs with stdin EOF withheld. There is no authored Cargo crate. Keep native analysis commands out of write-capable jobs.

`verify-tests` runs ordinary regressions, installed-package checks, and the demo. `self-host` runs `test/self-host.test.ts` in a dedicated ARM64 job, parallel to ordinary tests, and the required `verify` gate succeeds only when both jobs succeed. The dedicated root jobs first execute the real `test/tsrs-collector.test.ts` regressions on the same runner to qualify and warm the native backend; this adds coverage without altering the root evidence or deadline. Root tests are still attempted only once. Both checkout and archive tests remain mandatory, with unchanged source scope, observation obligations, runner, and feedback deadline. The ordinary file selection excludes `test/self-host.test.ts`, `test/python-language.test.ts`, and the six explicitly named technical files in `BONSAI_ARM_SECONDARY_TESTS`. The required `python-arm` job runs the latter seven files; every new `.test.ts` file defaults to the primary lane. Missing or duplicate assignments fail. Complete-root tests remain in a separate fresh process under the saved root feedback deadline. A failed ordinary regression still permits the root diagnostic step unless cancelled, but cannot make the job pass. Do not retry root checks, accept an incomplete result, or increase their deadline to obtain green CI.

`native-platforms` runs installation regressions on `macos-15-intel` (darwin-x64) and `macos-15` (darwin-arm64), asserting Bun's actual platform and architecture. Intel builds the immutable upstream tsrs revision matching the pinned SDK with its optimized `ci` profile without LTO; Apple Silicon uses its published package. Both require a real explicit-override check with passing evidence, and Intel also exercises the actual unsupported packaged target. There is no authored Cargo crate. These jobs validate the same merge result and formatting commit as Linux. Formatting check reporting includes native-platform failures. Use the ordinary suite's isolated Bun runner and 30-second test timeout for these targeted regressions, including the multi-command check/explain case.

`test:package` builds the release archive with npm and checks its lockfile and licensing records. Provision npm for packaging in the read-only validation job. The smoke downloads production dependencies into an isolated consumer and fresh Bun cache, disables install scripts, and runs `bunx` without Node, Cargo, or a native override on PATH. Run the package check after unit-test failures unless the job is cancelled so independent package failures remain visible. The ordinary test suite remains network-free.

`release.sh` checks new release notes against the PR base and regenerates version changes from that base for comparison with the tested tree. Both paths sort whole changelog entries within the new release to make generation independent of directory iteration order. `release-version.yml` prepares a Changesets patch with read-only permissions. Its writer rechecks current main and applies the exact patch from that run to one release PR using the built-in token. It installs no dependencies and runs no candidate scripts.

`release.test.sh` exercises real Changesets generation and verification in a disposable Git repository. Keep coverage for multiple entries, multiline notes, and preserved release history. Check that each publisher download selects a single artifact ID and extracts directly into its destination. Exercise the workflow's checkpoint qualification against a matching report and independent provenance, evidence, and verdict mismatches.

`ci.yml` supplies the exact tested tarball and root checkpoint inputs for a main push. `npm-publish.yml` publishes only after successful CI on current main. Qualify the archive and checkpoint artifact IDs from the same CI attempt. Match the advisory checkpoint's revision, tree, policy reference, observation time, and full report digest before requesting npm OIDC. Persist those artifact IDs and qualified digests in the publisher attempt before invoking npm. Publish without a candidate checkout or lifecycle scripts. The record job confirms registry integrity and first-publication time and attaches the exact checkpoint before making the GitHub release public. The manual record-only path uses the original publisher attempt, qualified artifact bytes, and first-publication time within its npm step. Preserve existing tags, assets, and published notes. Keep registry publication and repository writes in separate jobs. [npm release setup](../docs/releases.md)

The read-only qualification job compares the checkpoint's recorded verdict and
retained measurement summary with the original full report. Use the same
projection for both inputs and preserve the recorded allowance unit, weighted
totals, and measurement model. Both publication and record-only recovery use
this comparison.

`runner-adapters` separately runs `test:runners` with Bun and Node 24 in a read-only job. Its disposable consumer installs pinned framework versions and verifies actual Vitest/Cucumber/Stryker reports, coverage, and skipped-work rejection. Preserve formatted-commit validation and include this job in the reported formatting-commit conclusion. The ordinary suite remains network-free.

`jig-adapter` qualifies the installed named-route integration on an ephemeral
`ubuntu-24.04` x64 runner with Bun 1.4.3, frozen dependencies, disabled install
scripts, a read-only token, and no persisted checkout credentials. Check out the
official Jig host provisioner at
`57c71520f9adf784c6ce85f904878013b7176806` in `.bonsai/jig-host`;
privilege is confined to that pinned host setup. Set `JIG_CI_BUN` to the canonical
absolute CI Bun executable. Run `test/jig-real.test.ts` through its
`run-acquisition-host` command so installed Jig acquires its own required
rootless scope and application execution stays unprivileged. The cleanup
assertion runs after success or failure whenever provisioning was attempted.
An unavailable host, failed installation, or incomplete opted-in smoke is a job
failure. Preserve formatted-commit validation and include this job in the
formatting-commit conclusion; this qualification does not relax product policy.

`report-browser` generates actual CLI reports and checks them in Chromium using `test/report-browser.test.ts`. Install Playwright 1.64.1 and its matching Chromium only in runner-temporary tooling directories; keep them outside the product dependency graph and package. The read-only job validates the formatting commit, blocks page HTTP(S) requests, exercises keyboard and explorer flows at desktop/mobile widths, and uploads screenshots, HTML, raw check JSON, and browser results for 14 days, including failures. Include its result in the formatting-commit conclusion. Browser assertions do not substitute for reviewing the screenshots; no pixel baseline or complete accessibility claim is implied.

The browser job enables `BONSAI_BROWSER_PREVIEWS=1` only for its fictional consuming fixture. It logs at most two viewport JPEG previews at quality 45 (desktop/mobile overview), with at most 200 kB of encoded log output total. Preserve full PNG artifacts; the bounded previews allow visual review through job logs when artifact downloads are unavailable. Never enable previews for private consuming-project data.

The native platform job also runs `test/cli-base-paths.test.ts` on both macOS architectures. Preserve coverage of physical and symlinked Git roots, worktrees, read-only inspection, invocation-relative policy paths, and rejection of actual subdirectories. Its real native checks use the same selected compiler override as installation regressions.

The dedicated full-root feedback step sets `BONSAI_SELF_CHECK_REPORT` to the runner's temporary directory. The native root regression saves its actual decision, snapshot, and command timings before assertions. Always upload that report as `bonsai-self-check` when available, retaining failures as well as successes for 14 days. This records existing verification, without another full check or changed deadline.
Project the compact checkpoint from the saved CLI report bytes. On an exact
main push, qualify the clean checkout, tracked inventory, effective policy and
fingerprint before adding the immutable revision, Git tree and Git policy
locator. Preserve the UTC observation time and digest the final archived
bytes. Keep the diagnostic artifact available on failed runs and use a
separate run-and-attempt artifact for the release inputs. These Git and digest
facts carry advisory authority in checkout CI.

Root regression jobs also summarize optional `BONSAI_SPEC_TRACE` nested-command timings, including unfinished commands, from the same measured run; diagnostic records carry no evidence authority. CI emits a compact actual root verdict, observation completion, ancestry count, and timing summary from the already-saved self-check report before archiving it. This is measured diagnostic output, not another verification run or a changed feedback deadline.

CI archives the root nested-command trace and the `BONSAI_SPEC_CASES` fixture labels separately from the actual self-check report. Correlate by worker PID and nearest preceding dispatch timestamp. Use the labels to investigate slow or unfinished fixtures without changing the saved deadline, execution profile, or required observations.

`workflows/standalone-rust.yml` separately installs the optional pinned Rust 1.86.0 analyzer/source components and verifies native Rust bindings, the authored Rust-team CLI example, and its wrong-behavior/restoration sensitivity in a read-only job. Its path trigger includes shared project, evidence, worker, identity, model and schema sources. Repository jobs that execute every authored contract explicitly install the same pinned components before the measured check; TypeScript/Python consuming checks do not install or start this backend.

`python-contract` is a read-only focused feedback job using pinned CPython 3.12, the genuine Python-team contract, and native Python technical regressions. It verifies the formatted merge candidate and contributes to the formatting-commit conclusion. The required `python-arm` job retains the same technical regressions on ARM64. The normal verify job also sets up that interpreter for Python-consuming CLI and feature fixtures. This CI setup does not install interpreters during product checks or require Python for TypeScript consumers.

`integration-contracts` gives read-only focused feedback on the publisher vocabulary, selected named routes, and literal HTTP connections through real CLI invocations on Linux x64 with Bun 1.4.3. It validates the formatting commit and contributes to its reported conclusion. Complete root verification and installed Jig qualification remain separate jobs.

`rust-backend.yml` is a separate read-only feasibility check. It installs the pinned optional Rust 1.86.0 rust-analyzer/rust-src components and runs a disposable Cargo/LSP probe. It does not expand supported Rust analysis or change the ordinary package's toolchain requirements; standalone binding compatibility uses the separate Rust 1.86.0 job. Keep candidate execution credential-free and bound the probe's requests, output, and process cleanup.

## Work Guidance

CI and the reusable action pin Bun 1.4.4, which fixes Linux cgroup resource-limit
handling and ARM64 startup issues. Keep the reference runner, saved feedback
policy, inventory and obligations fixed when validating runtime upgrades.
The separate Action development measurement also installs the pinned Rust
components and bounds the native compiler thread pool with `RAYON_NUM_THREADS=1`.

After a failed Action/root regression, a bounded diagnostic-only run may use a temporary 60-second policy outside maintained inventory to observe the complete workload. Preserve the failure under the saved deadline. Label and archive the diagnostic separately. Its verdict carries no acceptance authority, and the actual self-check report remains authoritative. No checked-in policy or inventory changes for this profile.

Never execute candidate scripts in write-capable jobs. Preserve checks on formatting commits. Keep website action versions pinned and preserve the separation between validation and deployment.

## Verification

Workflow lint and GitHub Actions. Website changes also require `bun run website:build` and `bun run website:check`.

## Child DOX Index

- [trusted-review/AGENTS.md](trusted-review/AGENTS.md) owns the opt-in observational workflow template and separate exact-tree publisher reference, including its durable attempt store.

The read-only verification job validates both portable skills using the catalog's commit-pinned generic validator after the local freshness check. The formatting patch covers both generated reference directories. Optional main-only `notify-skills.yml` calls the catalog notifier without checkout or repository-token authority; missing `SKILLS_DISPATCH_TOKEN` leaves hourly reconciliation available.
