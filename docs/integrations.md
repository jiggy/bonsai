# TypeScript integrations

Bonsai can connect publisher-facing Gherkin to its existing action and
observation model, connect actions to literal HTTP and One page routes, and follow
a literal Jig binding into the selected local TypeScript Flow.

Use the normal [installation and initialization](../README.md#in-your-project)
steps and run `bonsai check` with the project's maintained scope and policy. The
[BDD guide](bdd.md) explains how to review product rules and observations for allowance.

## Keep domain language and individual obligations

Suppose a publisher needs both a sample and its practice materials:

```gherkin
Feature: Commission a useful pilot
  Scenario: Prepare a pilot for a chosen reader problem
    Given a publisher has chosen "daily practice"
    When they commission a pilot
    Then they receive a sample and its practice materials
```

In the TypeScript module selected by `bindings` in `bonsai.json`, keep the
ordinary action registry and add a literal exported `steps` array:

```ts
import { invokePilot } from './handler.ts'

export const actions = { pilot: invokePilot }

export const steps = [
  {
    given: 'a publisher has chosen {problem:string}',
    input: { problem: { parameter: 'problem' } },
  },
  { when: 'they commission a pilot', action: 'pilot' },
  {
    then: 'they receive a sample and its practice materials',
    observations: [
      { selector: 'sample.available', equals: true },
      { selector: 'materials.available', equals: true },
    ],
  },
]
```

The `Given` constructs `{ problem: 'daily practice' }`. The `When` invokes
the registered `pilot` application handler with that input. The `Then` requires
two independent response observations. A response missing either result fails
its corresponding obligation; a single scenario-passed boolean does not replace
them.

Run the same commands used for the technical invocation/response vocabulary:

```sh
bonsai check --json
bonsai explain handler.ts --json
```

The feature remains the requirement's source location. Each compiled check also
records contributing registry locations in `definitionRefs`, so a reviewer can
trace the feature's context, action, and observation to their definitions.
Used definitions receive source ancestry through that connection. Defining a
phrase does not independently create product surface or justify unrelated code.

### Parameters and scenario context

Patterns match the entire step text and use these named captures:

| Capture | Feature text | Value supplied to the template |
| --- | --- | --- |
| `{problem:string}` | `"daily practice"` | A JSON-decoded string |
| `{count:int}` | `3` | An exact safe integer |
| `{request:json}` | `{"audience":"new readers"}` | A JSON value |

Substitute a capture with a sole-key `{ parameter: 'name' }` object anywhere in
an input or expected-value template. Every capture must contribute to an input
field or observation. A JSON capture must end its pattern; adjacent captures
need literal separating text. Strings use JSON quoting and escapes, and JSON
numbers must be finite.

Keep case-specific expectations visible in the feature. For example, a separate
definition can bind `the sample status is "ready"` to its actual expected value:

```ts
{
  then: 'the sample status is {status:string}',
  observations: [
    { selector: 'sample.status', equals: { parameter: 'status' } },
  ],
}
```

A literal `equals: true` is appropriate when it expresses the fixed meaning of
the phrase, as in receiving both deliverables. Definitions should not conceal
different expected outcomes behind a fixture name or compute an expected result.

Each `Given` adds a nonempty object of named input fields before the first
action. A domain `When` uses this accumulated context; its optional literal
`input` object adds fields. Duplicate top-level keys fail, even when their values
are equal. The technical `When I invoke ... with ...` vocabulary also preserves
context, so its input must be an object when context is present. This is a
shallow merge, not a mutable scenario world.

Context starts fresh for every scenario and every Scenario Outline row.
Gherkin Background steps expand normally, and `And` inherits its preceding
step's role. `Given` cannot perform setup side effects, call an action, run after
the first action, or provide hooks. Put necessary application behavior in the
real registered action and make its required consequences observable.

### Supported metadata and accounting limits

`steps` must be one directly exported `const` literal array in the configured
TypeScript bindings module. Literal JSON data and TypeScript type wrappers such
as `as const` and `satisfies` are accepted. Calls, callbacks, aliases, re-exports,
spreads, computed properties, custom regexes, hooks, and general Cucumber step
definitions are outside this adapter. Patterns are single-line text, at most
4,096 characters, with at most 32 uniquely named captures. Template nesting is
bounded to 32 levels.

Unknown, ambiguous, and wrong-role steps make contract compilation incomplete.
This includes a domain pattern overlapping the built-in technical vocabulary.
DocStrings, DataTables, and skip tags remain unsupported. A pattern's action
must identify an entry in the ordinary `actions` registry; the phrase is not a
new action alias for accounting.

Every authored observation remains required, including repeated observations
and all concrete example rows. The allowance counter still deduplicates the
canonical action name paired with its normalized response selector. Two phrases
that select the same `pilot`/`sample.available` observation do not buy two units
of surface. Eligibility remains a human product review obligation; the compiler
does not decide whether a phrase describes meaningful product behavior.

An optional Cucumber supporting runner can contribute its configured supporting
evidence. It does not replace these individual product obligations or establish
their action/source ancestry. See [supporting verification](verification.md).

## Connect a literal file-based HTTP route

When a TypeScript framework registers handlers by filename, add `httpRoutes`
to the effective `bonsai.json` to declare the exact method and path the examples
exercise.

```json
{
  "httpRoutes": {
    "root": "src/routes",
    "suffix": "+api.ts",
    "actions": ["POST /orders"]
  }
}
```

This maps `POST /orders` to the named `POST` export of
`src/routes/orders+api.ts`. The file can declare the method directly or use a
named re-export, such as `export { createOrder as POST } from '../orders.ts'`.
Keep the route file and its handler in maintained production source.

In a maintained production module, import the method by name from the exact
route file using a relative path with its extension. Build the request and
context your handler expects, await the call in a direct `const` assignment in
the action function body, and return the observable response fields.

```ts
import { POST as postOrders } from './routes/orders+api.ts'

export async function callOrderRoute(input: unknown) {
  const request = new Request('http://localhost/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  const context = { params: {} }
  const response = await postOrders(request, context)
  return { status: response.status, body: await response.json() }
}
```

Register `callOrderRoute` as `'POST /orders'` in the ordinary `actions` registry.
In the feature, invoke `"POST /orders"` and assert the status and relevant JSON
fields independently. An absent route file, absent or ambiguous method export,
or a bridge that bypasses the selected export makes the check incomplete.

Use one project-relative root and a `.ts` suffix. Each action has an uppercase
method and a non-root literal path with letters, digits, underscores, or hyphens
in its segments. Index routes, parameterized paths, groups, wildcards, computed
registrations, and wildcard-only method exports are outside this adapter's scope.
Bonsai checks the file-to-method connection and verifies the response fields
from the maintained bridge's direct handler call. Exercise deployment routing,
middleware, and framework-supplied context through the deployed request path.
Use the project's browser suite for rendered behavior. [Supporting verification](verification.md)

## Connect a literal One page

Select an action that exercises the rendered page. Build the candidate with One
and include its generated `dist/buildInfo.json`, owning standalone TypeScript
configuration, route module, and local dependencies in the maintained inventory.
Rebuild the manifest for each candidate and run browser verification against that
build. [One build](https://onestack.dev/docs/one-build)

For the supported TSX slice, use one maintained standalone `tsconfig.json` with
`react-jsx`, ESNext target and module, Bundler resolution,
`allowImportingTsExtensions`, and `~/*` mapped to `./*`. Keep the TypeScript action
registry separate from the TSX files. Bonsai checks its explicit maintained
script roots with the resolved compiler options. Keep any `bunfig.toml` in that
inventory and limit it to `env = false`. JSX inside functions supports named and
member tags and follows the values in spread attributes. A top-level
destructuring declaration or contiguous function overload family is one retained
component, with all source charged. Compiler or runtime
setting conflicts leave source analysis incomplete.

Type-only package augmentations in the maintained TSX program can receive
structural ancestry from JSX attributes that depend on them to type-check.
Bonsai verifies those links in native compiler overlays without writing project
files. Every augmentation stays charged, including declarations with no links.

The collector can measure an unused ambient asset declaration of the form
`declare module "*.extension"` or `declare module "*?query"` in a declaration
script when it exports one typed string constant. The declaration remains
charged and unrooted. A matching module specifier in the compiler program,
including an external declaration, leaves source analysis incomplete.

The bounded TSX collector can trace a copied Bun `file:` dependency to maintained
TypeScript source. The directory owning the standalone compiler configuration
also owns `package.json`, `bun.lock`, and the copied installation. Keep the
dependency declaration and selected package sources in inventory. The package needs
TypeScript ESM exports selected by the default Bun profile. An exact subpath or
one matching wildcard can supply the entry. A separate React Native condition
can coexist with the default entry. Relative imports must resolve to matching
TypeScript files in the authored package and its copy. External dependencies,
including the JSX runtime, are resolved from the installed package's context.
Package ancestry requires a measured path through the owned files. Bonsai
binds verified resolutions and authored-package bytes to evidence. A missing
or divergent copy leaves the check incomplete. All maintained code retains its ordinary cost.
Historical analysis uses the selected archive's own package locations.
Independent packages outside the maintained boundary keep external resolution.

```json
{
  "onePages": {
    "buildInfo": "app/dist/buildInfo.json",
    "actions": { "open-preview": "/preview" }
  }
}
```

For a router rooted at `routes`, the build must describe a unique literal SPA at
`/preview` and map it to `./preview.tsx` in both the page manifest and the path
table. Keep a named default function export in `app/routes/preview.tsx` and in any
listed literal ancestor layouts. Register the browser action from a maintained
test file. Bonsai roots production at the verified page and layout exports and
associates the test action as verification support. Missing or conflicting
build facts make the check incomplete. The string form covers non-index literal
SPA routes.

The manifest and route source are part of the checked fingerprint and inventory.
Verify browser navigation and rendered observations using the project's action
implementation or supporting runner. The static route connection establishes
source ancestry. The browser verifies the actual interaction.

### Verify an SSG-to-SPA journey

Use the ordered pair for an existing reviewed browser action with product observations.

```json
{
  "onePages": {
    "buildInfo": "app/dist/buildInfo.json",
    "actions": { "open-preview": ["/start", "/preview"] }
  }
}
```

Both literal URLs must resolve uniquely in the same manifest and path table, in
SSG then SPA mode. Match `./path.tsx` or `./path+ssg.tsx` and `./path+spa.tsx`
for the respective modes. For `/`, use `./index` as the stem. Both routes use
maintained named default function and literal `_layout.tsx` exports. The adapter
uses the start module's `routeToBuildInfo` `htmlPath` relative to `dist/client`
with a leading slash. It uses the destination module's `clientJsPath` under
`dist/client` relative to the owning One app. Keep those outputs present as
regular files without symlinks.

The maintained test action receives its usual input and a second argument,
`journey`, with `nonce`, `action`, `start`, `destination`, `fingerprint`,
`profile`, and `verifier` (the checker digest). In one fresh browser page,
open `journey.start` on the candidate build and wait for its rendered control.
Record the successful document response and the rendered control's same-origin
absolute `href`. Activate that control in the browser, wait for the expected
destination URL and rendered destination content, and keep the response bytes
of the manifest-selected client chunk from that page. A preload in that page
can supply the chunk response. Calculate `manifestDigest` from the exact
manifest bytes, `documentDigest` from the received start document, and
`chunkDigest` from the received client chunk. Use lowercase SHA-256 hex strings.
Return the product observations alongside the reserved response value.

```ts
{
  'one-page-journey': {
    journey, opened, activatedHref, arrivedUrl,
    manifestDigest, documentDigest, chunkDigest,
  },
}
```

Set `opened` and `arrivedUrl` to the absolute observed start and arrival URLs.
All three URLs must share an HTTP(S) origin. The activated and arrived URLs
must also agree on pathname and query. Bonsai compares the selected bytes before
and after verification and requires a matching receipt for each occurrence in
both profiles. An absent, stale or mismatched receipt leaves the check incomplete.
The receipt travels
through the cooperative action-result transport. The browser action is
responsible for reporting actual activation and rendered arrival.

The maintained manifest and any other maintained files retain their normal
fingerprint and full inventory charge. Generated HTML and JS outside that
inventory are bound as separate byte digests in the journey evidence. Both
route exports and their listed layouts inherit the existing observation's
ancestry. The receipt field is outside the product selector grammar and adds
no action–observation pairs.

## Follow a literal local Jig binding

An application can select its Flow through Jig's named command route. For the
supported slice, keep the project declaration literal:

```ts
// jig.ts
import { defineJig, discover } from '@jigging/jig'

export default defineJig({
  flows: discover('./flows'),
  bindings: discover('./bindings'),
})
```

```ts
// bindings/pilot.ts
import { defineBinding } from '@jigging/jig'

export default defineBinding({ package: 'flows/pilot' })
```

```ts
// flows/pilot/FLOW.ts
import { handle } from '@jigging/flow'
import { execute } from './method.ts'

await handle(execute)
```

The actual Flow package must satisfy Jig's contract, metadata, dependency-lock,
and host requirements. Its method can call local child methods through normal
supported imports. Those application dependencies receive the same contract
ancestry as the selected entry point. Unused exports and unrelated flows remain
subject to the usual unrooted-code decision.

Use an explicit project working directory in the application wrapper. This
example lives at the project root:

```ts
// handler.ts
import { spawnSync } from 'node:child_process'

export function invokePilot(input: unknown) {
  const child = spawnSync(
    'jig',
    ['run', 'binding:pilot', '--input', JSON.stringify(input), '--json'],
    { cwd: new URL('./', import.meta.url), encoding: 'utf8', timeout: 25000 },
  )
  if (child.error) throw child.error
  if (child.status !== 0) throw new Error(child.stderr || child.stdout)
  const result = JSON.parse(child.stdout)
  if (result.status !== 'succeeded' || result.outcome !== 'done' || result.cleanup !== undefined)
    throw new Error(JSON.stringify(result))
  return result.output
}
```

The `actions.pilot` binding points to this wrapper. Jig's successful CLI response
is an envelope; the wrapper returns its `output` so observations address actual
application fields, such as `sample.available`, rather than the command envelope.
The expected Flow outcome is part of this application's wrapper contract.

### Maintained inputs and route syntax

Include the feature, Bonsai bindings module, wrapper, `jig.ts`, discovered
binding declarations, and selected Flow package in maintained scope. Keep the
**entire selected package** measured, including `FLOW.meta.json`,
`FLOW.contract.json`, `package.json`, lockfiles, and other package data. Nested
`node_modules` are excluded from Jig's package digest; installed dependencies
remain subject to the existing toolchain and runtime limits. A partial package
cannot establish that the current maintained source matches approved execution.

The route adapter supports these explicit forms:

- Named imports, including import aliases, of `spawn`, `spawnSync`, `execFile`,
  or `execFileSync` from `node:child_process`, called with the literal executable
  `'jig'`, a literal argument array, and a literal options object.
- Arguments beginning with `'run'` and a literal `'binding:<id>'`. The only
  additional flags are `--input` with a value and `--json`, each at most once. The input value
  can be computed from the action's input; the route itself must be literal.
- A `cwd` expressed directly as `new URL(relativePath, import.meta.url)`, or that
  expression wrapped by a named `fileURLToPath` import from `node:url`, resolving
  to the analyzed project root. The other supported options are literal
  `encoding`, `timeout`, `maxBuffer`, `stdio`, `windowsHide`, `killSignal`, and
  `shell: false`.
- A direct default `defineJig` export containing only `flows` and `bindings`.
  Each uses `discover` with a literal local directory or an array of distinct
  local directories. Discovery is shallow: binding filenames define route IDs,
  and selected Flow packages are immediate subdirectories of a flow root.
- A direct default `defineBinding` export with a literal local `package`,
  optional literal JSON `settings`, and optional empty `slots` or `attachments`.
  The selected package has exactly one implementation, `FLOW.ts`.

Computed routes or discovery, shell command strings, launch environment
overrides, inherited working directories, external packages, other Flow
languages, symlinks, ambiguous bindings, unmaintained route inputs, providers,
nonempty child-route slots, attachments, grants, limits, and approved execution
overrides are outside this
slice. Recognized unsupported named launches produce incomplete source analysis;
an arbitrary external command cannot acquire ancestry by naming a source file.

### Static explanation and current approved execution

```sh
bonsai explain flows/pilot/method.ts --json
```

`explain` follows the literal source declarations without importing the project,
running a handler, executing Jig, or requiring a reviewed Jig project. It reports
the selected method's structural contract path, and follows supported child
method references. It does not need the Jig executable; ordinary TypeScript type
resolution still applies. It does not establish that the application executed, that
Jig accepted the package, or that the requirement covers every behavior.

```sh
jig review --yes
bonsai check --json
```

`check` requires an installed compatible Jig command on `PATH`, a qualified Jig
host, and approval of the current package through Jig's normal review workflow.
Review is a separate owner action. Bonsai never approves or repairs the project
on the owner's behalf.

Jig executes an immutable approved snapshot. Therefore the currently edited
method and a successful result from an older approved snapshot cannot be joined
as evidence. Before application execution, Bonsai uses read-only
`jig inspect binding:pilot --json` to compare the approved package digest with
the current selected package's bytes and verify the binding's package and settings.
The approved binding must be ready in a matching execution environment, without
unsupported child-route, attachment, artifact, or execution-override state. Bonsai
checks the retained revision and approval again after observations and supporting
runners finish. Both inspections consume the check's existing feedback deadline.
Missing approval, changed source, changed selection, or unstable approval leaves
the check incomplete. A stale approval is detected before the wrapper is loaded.
The editable `jig.lock` file alone is not proof of an approved package. The
installed Jig executable remains part of the trusted execution environment;
recognizing its command name does not authenticate its binary.

After deliberately changing a method, review that change through Jig before
requesting a new behavioral verdict. Once the current changed package is
approved, Bonsai still evaluates each application observation normally: a valid
Jig run returning the wrong application result rejects the contract. Exit `0`
means Bonsai's whole gate passed; exit `1` is rejection; exit `2` is incomplete
verification or analysis. Structural ancestry, successful Jig execution, and a
passing observation are separate facts.

### Runtime qualification scope

The installed-package smoke in `test/jig-real.test.ts` passed with
`@jigging/jig` **0.1.0-alpha.42**, `@jigging/flow`
**0.1.0-alpha.15**, and **Bun 1.4.3** on a qualified **Ubuntu 24.04 x64** host
on 2026-11-03. The [recorded CI job](https://github.com/jiggy/bonsai/actions/runs/41626088946/job/125883866738)
also passed the official host preflight and residue checks. This qualification
covers those exact package versions and host setup; other releases and hosts
need their own validation.

`bun run test:jig` explicitly enables this real-package smoke and requires
registry access and a qualified host. Ordinary tests stay network-free. Static
fixtures use type declarations only and do not qualify a Jig runtime.

The real-package checks carry publisher-facing Given/When/Then requirements
through named CLI execution. They verify the chosen problem in returned practice
materials and a separate sample status, trace both obligations into the selected
method and its child, and explain that ancestry without application execution.
They also refuse stale approved source before loading the wrapper. After the
changed method is explicitly reviewed, its wrong sample status fails its own
observation while the materials observation still passes. These selected
controls and faults do not establish general framework support, complete runtime
coverage, hostile-code isolation, or independently authenticated admission.
