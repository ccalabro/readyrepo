# Tag-driven npm and GitHub release workflow

**Status:** Draft for approval. No workflow implementation or publish will run until approved.

## Intent

After a maintainer pushes a version tag, a manual GitHub Actions dispatch validates that exact tag, publishes the matching package version to npm, and creates a GitHub Release with the packed tarball attached.

## Goals

- Require a deliberate `workflow_dispatch` on an already-pushed `vX.Y.Z` tag.
- Confirm the selected tag matches `package.json` before any publish step.
- Run the existing full CI checks on the selected tag before publishing.
- Publish the package version to npm and create the corresponding GitHub Release.
- Keep credentials in GitHub Actions secrets and limit write permissions to the release job.
- Update the release checklist with the tag, secret setup, and dispatch steps.

## Approaches

1. **Dispatch on an existing tag (selected):** the maintainer bumps the package version, commits, pushes `vX.Y.Z`, then manually dispatches the workflow using that tag. This keeps tag creation under maintainer control and ties both releases to the tagged commit.
2. **Dispatch from `main` with a version input:** the workflow checks out `main`, then creates the version tag and release itself. This saves a manual tag push but gives the workflow responsibility for changing Git history and choosing the release commit.

The first approach is selected. The current CI already runs the full Node 20/22 cross-platform matrix. Make it callable with `workflow_call`, then have the release workflow wait for that same CI workflow to pass on the selected tag, avoiding a second copy of the checks.

## Proposed workflow

1. `workflow_dispatch` is available from the default branch; the maintainer selects the pushed version tag in the dispatch UI.
2. Validate that the ref is a stable `vMAJOR.MINOR.PATCH` tag and that its version exactly matches `package.json`.
3. Call the existing CI workflow on that ref and wait for its full matrix to pass.
4. Build the package and create the npm tarball from the checked-out tag.
5. Publish the package with `npm publish`, authenticating through a repository `NPM_TOKEN` secret.
6. Create a GitHub Release for the verified existing tag with generated notes and attach the npm tarball. Use `GITHUB_TOKEN` with `contents: write` only in the release job; use `gh release create --verify-tag` so the command cannot create a tag implicitly.

The npm publish and GitHub Release are separate external operations. If npm publishing succeeds and GitHub Release creation fails, the package remains published; the maintainer can create the release from the existing tag and saved tarball or rerun the release step without republishing. The workflow must surface this state clearly in its logs.

## Security and scope

- Require manual dispatch; ordinary pushes and pull requests never publish.
- Reject branch refs, malformed tags, and package/tag version mismatches before requesting credentials.
- Do not create tags, change repository visibility, or file issues from the workflow.
- Do not run the workflow, publish a package, or create a GitHub Release during implementation.
- No new third-party release action is needed; use the GitHub CLI available on hosted runners.

## Prerequisites and open setup

- The public repository must exist at `ccalabro/readyrepo` and contain this workflow on its default branch.
- Add an npm publish token as the repository secret `NPM_TOKEN` before the first release dispatch.
- The package name `readyrepo` returned 404 from the npm registry during design, so it was not registered at that check; verify again before the first publish.

## Files expected to change

- `.github/workflows/ci.yml`: add the reusable `workflow_call` trigger.
- `.github/workflows/release.yml`: add tag validation, CI dependency, package publish, and GitHub Release creation.
- `docs/release-checklist.md`: document version bump, pushed tag, `NPM_TOKEN`, and manual workflow dispatch.
- `README.md` and release docs: use the confirmed GitHub owner `ccalabro` and describe the measured before/after result and pending live provider run accurately.

## Validation after approval

- Lint and validate both workflow YAML files.
- Run the existing local CI checks and tests.
- Inspect the rendered GitHub Actions workflow for ref validation, permissions, and secret exposure.
- Do not execute `workflow_dispatch` or any publish/release command.
