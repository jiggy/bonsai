# npm releases

The **Publish Bonsai to npm** workflow follows a successful **CI** push on
`main`. CI builds the archive with npm and installs that exact file with Bun.
The publisher checks that the CI attempt still qualifies, verifies the archive
digest, and publishes a new package version to `latest`. Each official GitHub
release records the source commit, npm's first-publication time in UTC, the
archive digest, and the CI run.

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

After publication, check `npm view @jigging/bonsai dist-tags` and run
`bonsai version` in a fresh installation. The published package includes the
tested lockfile and licensing records.

If authentication fails before npm accepts the archive, fix the trusted
publisher settings and rerun the failed job while that source is current.
If the archive expired, rerun CI for the current main commit.
The GitHub record job allows a few minutes for npm to expose the publication
metadata. If it fails after npm accepts the archive, rerun the failed record
job. For an ambiguous upload result, check the exact version on npm
first. If it exists, recover its GitHub record with the verified CI source
commit, registry publication time, and matching archive digest.

The workflow publishes prerelease versions to `latest` so the default install
sees them. GitHub labels those versions as prereleases.
