# Purpose

Implement Bonsai’s CLI and contract-rooted budget gate. See the
[design boundaries](../docs/design.md#internal-boundaries) and [usage reference](../docs/usage.md).

## Ownership

- `cli.ts` owns invocation, deadlines and delivery. Keep `cli-interface.ts` and `cli-completion.ts`
  independent of project analysis. `check-diagnostics.ts` and `check-report.ts` explain blockers and
  recovery from recorded facts.
- `project.ts` joins contracts, source, retention and evidence. `policy.ts` evaluates them.
  `inventory.ts` owns scope and fingerprints without loading the compiler and `source.ts` reexports
  its existing API. Keep application loading and verification evidence separate as described in the
  [design](../docs/design.md#application-and-verifier-boundary).
- `collector.ts`, `tsrs-worker.ts` and `tsrs-adapter.ts` own native semantic collection and
  validation. `native-install.ts` owns backend selection and repairs. `native-session.ts` owns
  invocation-scoped lexical worker reuse and cleanup. The unpublished reference compiler and
  analyzer live in [test/](../test/AGENTS.md).
- `intent.ts`, `intent-lifecycle.ts`, `historical-contracts.ts` and `product-review.ts` own intent
  navigation, authorization, history and advisory review. See
  [product scope and lifecycle](../docs/adoption.md#authorize-product-scope).
- `retained-cost.ts` owns inventory facts and per-file charges. `retained-font.ts` validates embedded
  font proofs. `history.ts` owns checkpoint extraction and replay. See the
  [retained cost reference](../docs/usage.md#review-retained-cost)
  and [replay guide](../docs/retained-history.md).
- `report/` owns the offline report. See the child guide below.

## Local Contracts

### CLI and policy inputs

- Preserve published JSON and plain records, exit codes, stream routing, command/feedback timing
  endpoints, and help/version without project execution. Explain and config inspection are
  read-only. Bound human detail and preserve complete machine records. Keep partial and skipped
  timings explicit, including nested source and native worker phases. Preserve the first failure
  status through output errors and include startup, blocked I/O and cleanup in deadlines. See
  [read a check result](../docs/usage.md#read-a-check-result) and
  [timing](../docs/usage.md#measure-check-duration).
- Use stream-specific capabilities and carry semantic colors through wrapping, including red
  critical alerts, amber incomplete/provisional states, primary values, muted structure and cyan
  complete commands. Quiet keeps errors and repairs. Redirected help and generated references remain
  unstyled. Preserve report destination validation before cleanup, atomic delivery, and the previous
  artifact on failure. See [report delivery](report/AGENTS.md).
- Compare canonical Git roots while retaining caller root spelling and invocation-relative policy
  paths. Missing inventory stays incomplete. Recovery names the effective local, explicit, piped or
  historical policy source and quotes the original options. A historical problem must identify the
  revision and its repair.
- Init discovers applicable ignore rules, standard exclusions, links and nested projects. Keep
  required starters and directory inventory entries. Preserve existing files, draft starters and no
  candidate execution. Runtime inventory uses saved effective exclusions, independently of candidate
  ignore files and project markers.
- Standard JSON config parsing stays compiler-free. Preserve the reference parser and diagnostics
  for JSONC, malformed, non-object and special-key inputs. Keep compiler and Gherkin loading lazy in
  the CLI parent. Settle contract-parser load failures in the contracts phase, compile requirements
  after source integrity checks, and use fallback measurement only on interrupted collection.

### Source, inventory and ancestry

- Resolve each inventory root once per walk, validate each maintained path, and hash fresh selected
  bytes. Zero file cost applies only to a declarative registry. Even outside inventory the registry
  stays in analysis and fingerprints, and its local dependencies require inventory membership. Reuse
  `binding-registry.ts` for current and historical declarations.
- Preserve individual Gherkin observations and locations across outline rows, moves and duplicate or
  split files. Share one file-local ID sequence between Gherkin’s public builder and pickle
  compiler. Normalize pairs through the shared surface code.
- Keep structural ancestry distinct from runtime eligibility. Preserve all runtime/production
  traversal states, orders and individual obligations when reusing graph work within one snapshot.
  Test-subject discovery may follow helper references to already supported subjects. Inherited
  support stays inside test scope and cannot attach unrelated callers. Keep explanations' shortest
  static paths and direct subjects distinct from inherited support.
- Literal registry keys, launch paths, dynamic imports, startup effects, and resource boundaries are
  documented in [usage](../docs/usage.md#limits-and-next-steps) and
  [design](../docs/design.md#self-verification). Use native symbol identity for aliases and
  shadows. Follow class definition-time effects and runtime module loads without connecting dormant
  exports, erased loads, unrelated test registrations or all registry handlers. Keep the scope of
  default Bun elision explicit and block ambiguous import modes. Block recognized unresolved or
  unmaintained inputs. Charge full files independently of their ancestry.
- The internal computed-binding loader recognizes only the known worker import of the validated
  target built from its effective project, config, fingerprint and optional package receipt. Match both installed module
  contents and native symbol linkage and require the matching binding receipt. Preserve provenance
  without broad registry ancestry. Keep JSON data modules measured and fingerprinted and other
  computed imports unsupported. For literal UTF-8 resources require canonical regular, symlink-free
  maintained text, and keep file-data and executable ancestry distinct.
- Keep `control-depth-v1` lexical, versioned and opt-in for enforcement. Separate module and
  function regions. A required metric needs a nonempty supported scope and complete facts.
  Unsupported executable languages or unknown required facts block measurement. An established
  excess rejects, without changing file charges. See the
  [metric reference](../docs/usage.md#optional-control-flow-nesting-limit).
- `runtime-scope.ts` determines optional maintained-production coverage scope independently of
  reports. Preserve default Bun emission/elision semantics and the distinction between unknown and
  nonexecutable. Guard macros before transforms and block unknown configuration or transform
  contexts without changing legacy aggregate coverage or file charges. See
  [file-set assurance](../docs/verification.md#require-maintained-production-file-scope).

### Maintained TSX and One pages

- Follow the [supported configuration](../docs/integrations.md#connect-a-literal-one-page).
  Require the single measured standalone configuration and regular optional Bun configuration.
  Use the pinned compiler with explicit maintained roots and full diagnostics. Resolve aliases,
  JSX tags, spread attributes, shorthand bindings and overloads natively. Preserve erased type
  edges and full file charge. Unsupported compiler context leaves analysis incomplete, and emitted
  TSX coverage remains unknown.
- The [JSX type adapter](jsx-augmentation.ts) proves exact type-only augmentation dependencies
  against a native snapshot with one masked declaration. Keep the candidate's original bytes.
  Charge unused augmentations and ambient wildcard declarations without ancestry. Only admit
  the bounded unused wildcard shape after checking loaded external references.
- [Copied package ownership](file-packages.ts) requires measured authored inputs and matching
  installation bytes, ESM metadata, lock destination and native/Bun resolutions. Measure the
  author's files and resolve external imports from the installed context. Block opaque module
  re-exports and alternate native or Bun access to the owned files. Use the archive's own
  dependency context for historical analysis.
- [Package receipts](file-package-receipt.ts) bind original bytes, resolved endpoints and configuration
  ownership to the effective fingerprint. Check them in a fresh runtime after analysis, before
  registry import and after verification. Never install dependencies during a check.
- [One page selection](one-pages.ts) binds named default production functions and literal ancestor
  layouts to the exact maintained build manifest and path table. The registered browser callable
  inherits test ancestry. A reviewed SSG-to-SPA pair selects two independent roots atomically.
  Require its document and client chunk bytes and validate a fresh browser receipt per action
  occurrence in both profiles. Keep receipts outside the product surface and candidate source
  inventory rules. Missing or contradictory routes or receipts leave the check incomplete.

### Native collection and tool identity

- Use pinned tsrs for production TypeScript semantics with exact diagnostics, locations, ambient
  discovery and binding receipts, including on the base. Keep the reference compiler out of runtime.
  Lexical parsing and scanning remain allowed. Query exact identifier positions and required whole
  expressions, including direct binding-loader initializers and possible aliases, globals and shadows.
  Group dynamic module export lookups per resolved module within the fresh analysis.
  Require exactly one result per requested location. Keep cache reuse within fresh analyses, full
  source equality, and full-walk fallback for unknown ranges or missing spans. Preserve the full
  preprocessor check for case-insensitive `no-default-lib` directives. See
  [native analysis](../docs/native-prototype.md#analysis-and-verification) and
  [collector regressions](../test/tsrs-collector.test.ts).
- Keep `--engine rust` as a compatibility spelling. Tool selection and repairs distinguish checkout
  and package lockfiles, supported missing packages and unpublished targets. Select static musl if
  the GNU loader is absent. Only `BONSAI_NATIVE_BINARY` explicitly overrides the server. Clear
  `TSRS_BINARY` in workers. Never install, download or build a backend during a check. Keep
  help/version server-free. See [native installation](../docs/native-prototype.md#install-and-run).
- `identity.ts` captures relocation-safe checker, runtime and toolchain identities, with fresh
  framed digests and regular-file/symlink guards. Capture and validate before and after collection,
  and recapture the full context before final integrity. Completed analysis may carry its compiler
  receipt into pre-verification checks of application identity. Direct evidence calls capture the
  full context. Bind regular lockfile presence and bytes even when excluded. See
  [versioned facts](../docs/verification.md#versioned-facts).
- The [native broker](../docs/native-prototype.md#invocation-scoped-worker-reuse) binds loaded
  checker, SDK and lexical code, binary override and environment, with only private or cosmetic
  exceptions. Validate the matching context at lazy request time. Share lexical initialization only.
  Start a fresh analysis and compiler per request, and use the fresh path when busy or mismatched.
  Failed matching sessions report failure. Bound frames and diagnostics, validate before
  acknowledgment, and retire on invalid or unaccepted results, disconnect or death. The private
  owner closes its scope. Owner death must abort active work even before EOF and reap the compiler.
  Keep waiting and cleanup within existing deadlines.

### Runtime evidence

- `worker.ts` runs application steps and returns selected values. `action-process.ts` owns
  authentication, deadlines and process groups. `evidence.ts` owns assertions and the evidence
  record. Preserve the
  [application/verifier boundary](../docs/design.md#application-and-verifier-boundary), including
  trusted bootstrap, separate candidate heap and private port, authenticated bounded results after
  successful process exit, and no verifier channel or signing key in candidate reach.
- Preserve profile, fingerprint, checker identity, binding receipts and exact planned observations
  when validating versioned shards. Legacy structural snapshots may omit identity. Acceptance always
  needs matching identity. Enforce every observation even after assertion failure. Stop queued work
  and cancel peers on infrastructure failure. Bound graceful cancellation to 250 ms, reap promptly
  after confirmed close and kill remaining process-group descendants.
- Use the [invocation profiles](../docs/usage.md#concurrent-and-serial-verification). Isolated
  lanes have independent non-inherited brokers. Bound lanes by available CPU and scenario count.
  Fill lanes across feature groups and prefer idle groups. Once the remaining groups fit the lane
  pool, prefer shorter eligible queues and keep rotation for ties. Prioritize action count with
  authored ties within each group. Preserve original report order and the full plan. Ordered serial
  checks share fresh application state. Neither scheduling nor workers belong to saved configuration.
- Keep failed-response previews bounded and safe and cache once per action occurrence. Preserve the
  distinction between returned application values and thrown errors. Never run getters, proxies or
  custom inspection for previews. Validate optional previews across shards and keep reading legacy
  records. Exact limits are exercised by
  [preview regressions](../test/observation-diagnostics.test.ts).
- `runners.ts` owns concrete report readers and command lifecycle. Keep supporting results separate
  from product observations, ancestry and allowance. Use fresh bounded regular in-project files with
  no symlinked path components and the existing feedback deadline. Reject malformed, skipped, empty,
  stale or below-floor results. Normalize required production paths, reject aliases or foreign files
  and recompute the required counts. Never install a runner. See
  [supporting verification](../docs/verification.md).
- Keep integrations within the [documented syntax and evidence limits](../docs/integrations.md).
  Domain metadata is static, with scenario-local context, bounded captures and per-observation
  obligations. HTTP requires the exact maintained route file/export and resolved awaited bridge. Jig
  matches selected maintained package startup and explicit project context. Require stable approval,
  selected package, settings and official digest before and after verification under the existing
  deadline. Never run review or use editable lock metadata as approval. Type-only and support
  ancestry cannot require a route receipt.

### Native language adapters

- `python.ts` and `python-program.ts` own the bounded CPython adapter and charged embedded driver.
  Preserve static AST/tokenize facts, resolved builtin and stdlib allowlists, initializer order,
  eager annotation ancestry and stable body scope. Reject unsupported dynamic binding, metadata
  escapes, file/OS/subprocess access, executable mixed scope, and production imports of test
  helpers. Keep independent test classification and explicit test references. See
  [Python scope](../docs/usage.md#native-python-projects) and
  [language regressions](../test/python-language.test.ts).
- Python resolves the installed interpreter and captures its isolated startup context, including
  mapped libpython and preloaded standard modules. Match analyzed digests and freeze maintained
  UTF-8 module bytes before any initializer. Bypass bytecode, reject alternate encodings and keep
  validated standard-library package paths. Bind Python lockfile presence and bytes. Use the common
  verifier, profiles, selectors and deadlines. Close bootstrap before candidate import and allow
  only bounded completed results after successful exit. Keep trusted codec/file operations captured
  in advance. Reject unsafe selected integers recursively without invalidating unrelated fields.
  Startup or analysis failure retains inventory and partial timing without fabricated facts.
- `standalone-rust.ts` and `rust-process.ts` own pinned inline-crate analysis and a compile-once
  private harness. Keep unsupported Rust measured and incomplete. Bind analyzer options, toolchain
  and source identity, reuse the validated post-analysis context only for the same invocation, and
  recapture at final integrity. Keep the analyzer at two threads with cache priming disabled and at
  most 64 definition requests in flight. Preserve the total request bound, source order and
  cancellation. Reuse exact lexical item charges, keep full file and harness cost, and keep
  conservative literal-byte charges on interruption. See
  [standalone Rust](../docs/standalone-rust.md).
- Rust explain never compiles or imports candidates. Keep tools outside the candidate, bootstrap
  fully consumed before execution and stdout/stderr non-authoritative. Preserve `std::fs`
  /`std::thread` restrictions, including aliases. Accept the exclusive completed-result file only
  after successful native exit, keep its artifacts under verifier cleanup, and leave the
  authenticated outer result and assertions in Bun. Reject unsafe selected numbers recursively. The
  runtime boundaries preserve ordinary process privileges.

### Intent, charges and replay

- Preserve concrete scenario fingerprints, multiplicities and step order in both profiles, plus
  scenario order in serial. The protected reviewed base chooses effective scope and replacement
  prevents old-plan replay. Keep current source and all authored observations measured and executed
  even when unauthorized. Historical compilation uses saved exclusions and never installs
  dependencies or runs archived code. `--scope-plan` is read-only and requires the explicit base and
  matching profile. See [scope authorization](../docs/adoption.md#authorize-product-scope).
- Keep intent ancestry structural and independently verified. Product review and objective lookup
  project effective intent, complete machine facts and recorded findings without inferring
  readiness. Preserve open decisions before lower-priority human detail, shared objectives, UTC
  dates, experimental guardrails, history and source limitations. Objective lookup precedes source
  collection and preserves exit 4 for unknown objectives. See
  [lifecycle review](../docs/adoption.md#review-experiments-and-retire-commitments).
- Withdrawal uses effective roots and scope, keeps observations with another live commitment, and
  distinguishes direct declared dependents and shared flags from graph ancestry. Preserve recorded
  migration and obligations. Report current retained cost and projected global allowance only.
  Enduring allowance is computed over the eligible union of pairs and temporary allowance is the
  difference to the same capped full surface. Unresolved analysis, scope or bindings block the
  projection.
- Record raw tokens, roles, reasons, weight, exact thousandths and each direct copy's verified
  canonical digest. Sum before rounding once for the single ceiling. V2 uses disjoint exact
  Markdown declarations for governing and passive content. V3 also recognizes eligible governing
  names automatically. Other undeclared files carry full weight. V3 instruction charges record
  `instructionScope` for recognized and custom names and preserve the legacy instruction list and
  scopes. Custom governing names require versioned passive Markdown facts. Protect executable and
  known verification inputs, including
  proof files, before granting roles. Use explicit executability where classified by scope.
- Keep code-owned resources at full weight except for exact v3 content declarations with a valid
  embedded-font proof. Verify canonical base64, a single CFF OpenType WOFF2 font, container and
  table bounds, supported table structure and full Brotli consumption. Exclude collections,
  arbitrary tables, metadata and private payloads. Decode only on Bun 1.4.4 or newer for the Brotli
  fix. Inventory records the original `woff2Digest` only for a canonical regular file allowed by
  protected source and verification roles. Keep its file and graph facts and apply content weight
  without Markdown copy treatment.
- Bind `retained-roles-v2` and `retained-roles-v3` and their format facts to their respective
  fingerprints. V3 binds font canonical status and executable mode. Missing role proofs leave the
  gate incomplete and the row at full weight. V3 replay requires captured v3 inventory eligibility.
  Preserve aggregate-only v1 and per-file v2 replay. See [retained cost](../docs/usage.md#review-retained-cost).
- Preserve observed verdicts independently of advisory replay and report explicit scope, inventory,
  metric, classifier, policy and verification changes. Full-config replay matches saved non-budget
  context. Budget-only replay prices each record's own evidence. Keep actual UTC observation time,
  exact report digest and pinned configuration provenance where known. With Git replacement
  disabled, reject conflicting revisions. Version lexical rules and roles independently and retain
  earlier readers. Compact checkpoints are advisory. See
  [checkpoint guidance](../docs/retained-history.md).

## Work Guidance

Follow the root [BDD guidance](../docs/bdd.md) and repository CLI skills for relevant changes. Use
[test guidance](../test/AGENTS.md) for technical coverage.

## Verification

`bun run check`, `bun run test`, and `bun run demo`

## Child DOX Index

- [report/AGENTS.md](report/AGENTS.md) owns offline dashboard projection, browser interaction,
  embedded assets and artifact delivery.
