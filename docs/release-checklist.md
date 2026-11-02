# Release checklist

Every action below belongs to Cristian. The coding agent prepares the repository but does not publish, change repository visibility, push tags, file issues, or create listings.

## Final review

- [ ] Review the source diff and the generated reports; resolve remaining `[PLACEHOLDER]` items.
- [ ] Confirm no real API keys or other secrets are present:

  ```sh
  git status --short
  git diff --check
  corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build
  npm pack --dry-run
  ```

- [ ] Confirm the public examples are pinned and reproducible:

  ```sh
  node scripts/verify-examples.mjs
  ```

## Version and package

- [ ] Choose the release version and update `package.json` without creating an automatic Git tag:

  ```sh
  npm version <new-version> --no-git-tag-version
  corepack pnpm install --lockfile-only
  ```

- [ ] Rebuild, rerun the checks above, inspect the package contents, then publish the unscoped package:

  ```sh
  corepack pnpm build
  npm pack --dry-run
  npm publish
  ```

## Repository release

- [ ] After the final public-repository review, change repository visibility:

  ```sh
  gh repo edit <github-username>/readyrepo --visibility public --accept-visibility-change-consequences
  ```

- [ ] Create and push the release tag after publishing the matching package version:

  ```sh
  git tag v<new-version>
  git push origin v<new-version>
  ```

- [ ] Draft the harness-score README-casing issue in [`upstream-issues.md`](upstream-issues.md), review it, then file it yourself:

  ```sh
  gh issue create --repo paladini/harness-score --title "Detect root README files without requiring uppercase README.md" --body-file /path/to/reviewed-issue.md
  ```

## Later GitHub Action idea

- [ ] Revisit a GitHub Action after the package is published. The proposed action should write a job summary, support `--fail-on`, and optionally maintain a sticky pull-request comment. No action is part of this release.

  ```sh
  gh issue create --repo <github-username>/readyrepo --title "Plan a GitHub Action for readyrepo" --body-file /path/to/action-proposal.md
  ```
