# Before and after: Express agent files

This measured example compares scans of a disposable copy of the same pinned Express commit before and after adding reviewed agent files. No upstream fork, push, or pull request was made.

## Test setup

- Repository: `expressjs/express`
- Commit: `1c6f1b0fe4000977b9a7b4f34097e4d527dd9824`
- readyrepo: `0.1.0`
- harness-score: `1.8.3`
- Target code, tests, and package scripts were not run. The scan output was written outside the disposable target.

## Results

| Measure              |         Before |          After |
| -------------------- | -------------: | -------------: |
| harness-score points | 39 / 105 (37%) | 46 / 105 (44%) |
| harness-score level  | L0 Unharnessed |  L1 Documented |
| Critical             |              0 |              0 |
| High                 |              0 |              0 |
| Medium               |              6 |              4 |
| Low                  |              8 |              8 |

The two changed scanner checks were `CTX-01` (agent context file present) and `CTX-02` (context file substantive). Both failed before and passed after, adding 7 earned points. The remaining findings are leads for human review.

## What changed

The generated `AGENTS.md` draft was expanded with repository-specific runtime, layout, test, lint, and change-workflow guidance. The package manifest supplied the Node.js engine range and exact npm scripts. `CLAUDE.md` imports the shared instructions with `@AGENTS.md`.

The after-scan working tree was dirty because these two files were intentionally left uncommitted in the disposable copy. Both scans reported the same HEAD commit listed above.

## Reproduce locally

1. Check out the pinned Express commit and make a disposable copy that retains its `.git` directory.
2. Run the baseline scan before adding files:

   ```sh
   readyrepo scan "$TARGET" --format json,md,verification --out "$OUT/before"
   ```

3. Generate a local starting draft, then edit it to match the repository's actual commands and conventions:

   ```sh
   readyrepo agents "$TARGET" --no-llm --out "$OUT/drafts"
   ```

4. Copy the reviewed `AGENTS.md` and `CLAUDE.md` into the disposable target and scan again:

   ```sh
   readyrepo scan "$TARGET" --format json,md,verification --out "$OUT/after"
   ```

Compare `raw/harness-score.json`, `findings.json`, and `summary.md` from the two output directories. Keep both output directories outside the target.

## Limitation

Adding files that the scanner checks for raises the score by construction. This comparison shows that the detected documentation gaps closed; it does not show that coding agents produce better changes on real tasks.
