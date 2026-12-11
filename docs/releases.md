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

CI retains the full root report and its compact history projection in a
run-and-attempt artifact for seven days. Before requesting npm OIDC, the
publisher checks the revision and Git tree, policy reference, observation
time, full-report SHA-256, and recorded observation completion. The publish
job retains the original CI attempt, immutable artifact IDs, archive
integrity, and checkpoint digest for seven days before invoking npm. After
npm confirms the archive digest and its first-publication time, the record job
checks the qualified checkpoint bytes again and attaches them to the GitHub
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

Before enabling this release path on real versions, qualify it in a disposable
repository. Confirm that wrong revisions, mismatched report digests, missing
same-attempt artifacts, and an advanced main block publication qualification.
Interrupt record delivery before asset upload, after upload, and after making
the release public. Retry with the original inputs and confirm one release ID,
one asset, and the same npm source, digest, and first-publication time. Alter
one asset's bytes in a disposable draft and confirm a retry leaves it intact
and reports the conflict. Check an existing official release created before
checkpoint attachment and preserve its record and assets byte for byte.
Exercise record-only recovery after npm accepts the archive but the publisher
fails to report success. Confirm recovery after main advances, and confirm
that a missing original receipt, altered artifact bytes, a different attempt,
or a registry timestamp outside the original step blocks the write.
