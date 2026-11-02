# Scanner evaluation procedure

This is the reproducible procedure for the comparative scanner runs. It uses the two repositories pinned in the original evaluation and keeps each scanner/repository pair in a separate throwaway checkout. Do not run installs, builds, or tests in any scanned checkout. Store all reports under a separate output directory.

## Pinned target repositories

| Repository          | Commit                                     | License |
| ------------------- | ------------------------------------------ | ------- |
| `expressjs/express` | `1c6f1b0fe4000977b9a7b4f34097e4d527dd9824` | MIT     |
| `fastapi/fastapi`   | `79cab5bed28b24d92c185d236feb33f5783dfeb3` | MIT     |

Create one checkout per scanner and target. Replace `<scanner>` with one of `harness-score`, `agentrc`, `kodus`, `agentready`, or `charter` and `<repo>` with `express` or `fastapi`:

```sh
EVAL_ROOT="$(mktemp -d)"
mkdir -p "$EVAL_ROOT/<scanner>/<repo>"
git -C "$EVAL_ROOT/<scanner>/<repo>" init
git -C "$EVAL_ROOT/<scanner>/<repo>" remote add origin https://github.com/<owner>/<repo>.git
git -C "$EVAL_ROOT/<scanner>/<repo>" fetch --depth=1 origin <full-commit>
git -C "$EVAL_ROOT/<scanner>/<repo>" checkout --detach FETCH_HEAD
git -C "$EVAL_ROOT/<scanner>/<repo>" rev-parse HEAD
```

Confirm that `rev-parse HEAD` prints the full pin from the table. Confirm the license in the checkout before retaining any report. Keep all scanner output in `$EVAL_ROOT/results/`.

## Scanner commands used on 2026-11-02

Run each command against its own checkout. These commands only assess the target; do not invoke a scanner's init, fix, or generation commands.

```sh
# harness-score 1.8.3
npx --yes harness-score@1.8.3 "$TARGET" --json --quiet > "$RESULTS/harness-score.json"

# Microsoft AgentRC 2.1.0, source at commit 7003319eb0a6120b3e979b7235b8f10b100d200d
# Install/build the scanner in its own separate checkout, never in $TARGET.
node "$AGENTRC_CHECKOUT/dist/index.js" readiness "$TARGET" \
  --output "$RESULTS/agentrc.json" --json --quiet --force

# @kodus/agent-readiness 0.1.3; --no-web keeps the assessment terminal-only
npx --yes @kodus/agent-readiness@0.1.3 "$TARGET" \
  --format json --no-color --no-web > "$RESULTS/kodus.json"

# AgentReady 2.52.3, source at commit 3bbb30eb2e4a3652204ae9e8614bb6951cc55ab4
# Assess may call the GitHub API; outputs are written outside the target.
uv tool run --from git+https://github.com/ambient-code/agentready@3bbb30eb2e4a3652204ae9e8614bb6951cc55ab4 \
  agentready assess "$TARGET" --output-dir "$RESULTS/agentready"

# Charter 1.0.0; select the release binary for the host architecture.
charter doctor --path "$TARGET" --format json \
  --out "$RESULTS/charter.json" --threshold 0
```

Record tool version, target commit, headline score/level, findings count, and the command exit status. A score is not a correctness result. Compare individual facts only after writing down the fact and checking the referenced files manually.

## Limits

The 2026-10-30 draft listed nine manually checked facts and scanner error counts, but it did not preserve the nine fact statements, the per-scanner evidence, or the commands used. That error-count comparison cannot be repeated from the saved record. The current evaluation therefore reports each tool's own score without presenting the scores as comparable accuracy measures. A future accuracy comparison must first publish the fact set and a per-fact adjudication table.
