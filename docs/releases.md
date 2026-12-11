# npm releases

The **Publish Bonsai to npm** workflow follows a successful **CI** push on
`main`. CI builds the archive with npm and installs that exact file with Bun.
The publisher checks that the CI attempt still qualifies, verifies the archive
digest, and publishes a new package version to `latest`. Each official GitHub
release records the source commit, npm's first-publication time in UTC, the
archive digest, and the CI run.

New official releases also carry the advisory `bonsai-checkpoint.json` asset
from the root check on the same source commit, CI run, and run attempt as the
tested archive. Release notes record the attempt and checkpoint SHA-256.

Publication and record-only recovery check the checkpoint against the full
report's verdict status, contract surface, raw retained tokens, allowance
ceiling, and required reduction. They also compare the allowance unit and
weighted totals when recorded and the retained measurement's schema, model,
and totals. To qualify this comparison in a disposable repository, keep the
full report and checkpoint status intact while changing or removing each of
the other recorded fields individually. Each mismatch must block both paths.

## Set up the publisher once

1. In [GitHub Actions settings](https://github.com/jiggy/bonsai/settings/actions),
   enable **Allow GitHub Actions to create and approve pull requests** so the
   built-in token can maintain the release PR. An organization policy may
   require an administrator to enable it.
2. In GitHub, create the `npm` environment and restrict its deployment branches
   to `main`.
3. In the npm settings for `@jigging/bonsai`, add a GitHub Actions trusted
   publisher with owner `jiggy`, repository `bonsai`, workflow
   `npm-publish.yml`, and environment `npm`. Allow direct publication.

The publisher uses a short-lived GitHub OIDC identity. See
[npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/).

## Add a release note

Run `bun run changeset` and commit the note with the change. Choose a semver bump
and describe the effect for users. Changes to `src/`, `skills/`, `examples/`, and
install-facing package metadata require a new release note. Test-only and
maintainer-doc changes can merge without one. Generated skill references ship
with the package, so changes to them also require a note.

## Release a version

**Release versions** creates or updates **Release Bonsai (alpha)** when `main`
has pending notes. Changesets generates the package version and changelog.
CI checks the generated change against its base. Review the release PR, approve
workflows if GitHub prompts for it, and merge once required checks pass.
Use **Release versions** on current `main` to retry generation after a setup
failure or refresh an out-of-date release PR.

An already published version is skipped. A newer main push takes precedence
over an older queued release. A run that only validated a later formatting
commit needs CI on that exact pushed commit before publication.

CI retains `bonsai-self-check.json` and `bonsai-checkpoint.json` together for
seven days as `bonsai-release-checkpoint-<sha>-r<ci-run>-a<ci-attempt>`. The
tested archive is `bonsai.tgz` in `bonsai-npm-<sha>-r<ci-run>-a<ci-attempt>`.
Both artifacts come from the same successful main push attempt. Before the
publish job can request npm OIDC, qualification checks one `bonsai-history-v2`
document with `authority: "advisory"` and exactly one checkpoint.

Each publisher download selects one artifact by ID and extracts its files
directly into the destination directory. Record-only recovery uses the same
layout for the original publication inputs, archive, and checkpoint.

| Checkpoint field | Expected value |
| --- | --- |
| `revision`, `sourceTree` | The pushed commit and that commit's Git tree SHA, matching the saved root report |
| `policyReference` | `{ "revision": "<source SHA>", "path": "bonsai.json" }`, matching the saved root report |
| `observedAt` | The saved report's UTC observation time with millisecond precision, such as `2026-12-11T09:30:00.000Z` |
| `reportDigest` | SHA-256 of the exact `bonsai-self-check.json` bytes |
| `fingerprint`, `inventory.policy` | The full report's snapshot fingerprint and retained inventory policy digest |
| `analysisComplete`, `evidence` | Complete analysis and evidence with equal `passed` and `required` observation counts |
| `actual.status` | The full report's measured `pass` or `reject` verdict |

The `history --revision` option supplies the checkpoint revision. Save the
commit, tree, policy reference and observation time with the original root
report, then preserve them in the checkpoint.

The publish job saves `publication.json` as
`bonsai-npm-publication-r<publish-run>-a<publish-attempt>` for seven days before
invoking npm. Its schema is `bonsai-npm-publication-v1`. It records the original
`publishRun` and `publishAttempt`, `ciRun`, `ciAttempt`, `sourceSha`, immutable
`archiveId` and `checkpointId`, package `version`, archive `integrity`
(`sha512-` followed by base64), and `checkpointDigest` (hex SHA-256).

After npm confirms the archive digest and its first-publication time, the record
job checks the qualified checkpoint bytes again and attaches them to the GitHub
draft. GitHub must report the matching uploaded asset digest before the draft
becomes public. The release asset preserves the measured root verdict for
history. Keep the full report separately when needed for investigation.

After publication, check `npm view @jigging/bonsai dist-tags` and run
`bonsai version` in a fresh installation. The published package includes the
tested lockfile and licensing records.

If authentication fails before npm accepts the archive, fix the trusted
publisher settings and rerun the failed job while that source is current.
If the archive expired, rerun CI for the current main commit.
The GitHub record job allows a few minutes for npm to expose the publication
metadata. If it fails after npm accepts the archive, rerun the failed record
job. It resumes only a draft with the exact source tag, publication metadata,
and CI attempt. An identical uploaded checkpoint is reused. A matching public
release completes the retry without another write. For an ambiguous npm
upload result, check the exact version on npm first. If npm accepted it before
the publish job recorded success, open **Publish Bonsai to npm** and choose
**Run workflow** on `main`. Supply the original publisher workflow run ID and
its attempt number. The workflow loads the publication inputs retained in that
attempt, revalidates the original successful CI attempt and its exact artifact
bytes, and requires npm's first-publication time to fall within the original
upload step. The record-only dispatch can finish an older source's record after
`main` advances. It uses no npm publishing credentials.

A conflicting record or asset needs maintainer review. Preserve all earlier
releases. The record-only workflow requires the original retained publication
inputs, archive and checkpoint. If any expired or were never saved, the workflow
leaves the release unrecorded.

The workflow publishes prerelease versions to `latest` so the default install
sees them. GitHub labels those versions as prereleases.

## Qualify publication and recovery

Use a disposable repository before enabling this path on real versions. For
normal publication, verify that a wrong revision, tree or policy reference, a
mismatched report digest or observation time, incomplete observations, missing
same-attempt artifacts, and an advanced main each prevent upload.

For record-only recovery, let npm accept the exact archive from a qualifying
attempt and interrupt the publisher before it reports success. Dispatch with
that publisher run ID and attempt number after `main` advances. Confirm that
the publish job is skipped and the record uses the original source commit,
CI attempt, npm integrity, first-publication timestamp and checkpoint bytes.
A later CI rerun must leave the recovered record bound to the original attempt.

Verify that each of these inputs prevents a GitHub record write:

- A publisher run or attempt that differs from the saved inputs, a manual
  record-only run used as the original, or an unfinished original job. The
  original qualification requires one completed automatic main publisher
  attempt, a successful **Retain the
  original publication inputs** step, and an executed **Publish the verified
  archive** step. A skipped upload blocks recovery even when the inputs exist.
- Missing or expired original inputs, archive or checkpoint, different CI
  artifact IDs, a different package version, or changed archive, report or
  checkpoint bytes. Recovery must use the original successful CI attempt and
  recheck both artifact digests.
- A missing npm version, a package name or integrity mismatch, or npm's
  first-publication time one second before the recorded upload step starts or
  one second after it ends. The time check uses UTC epoch seconds and includes
  both boundary seconds. The completed publish job's end time applies when the
  upload step has no completion time. The resulting window must be at most ten
  minutes.

Interrupt record delivery before asset upload, after upload, and after making
the release public. Retry with the original inputs and confirm one release ID,
one asset, and the same source, digest, and original npm publication time. A
matching public release completes without a write. Check that a conflicting
tag, draft record, or asset is preserved and blocks recovery. Verify that an
official release created before checkpoint attachment retains its record and
assets byte for byte.
