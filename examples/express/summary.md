# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.

## Three decisions to make

- Decide whether to address **Agent context file present (AGENTS.md)** now (AIR-M1). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- Decide whether to address **Agent context file is substantive** now (AIR-M2). No agent context file to evaluate.
- Decide whether to address **Type checking in place** now (AIR-M3). No type-checker configuration for detected ecosystem(s): node.

## Top findings

- **Agent context file present (AGENTS.md)** (AIR-M1, Medium; 0.5–1 engineer-days). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Agent context file is substantive** (AIR-M2, Medium; 0.5–1 engineer-days). No agent context file to evaluate.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Type checking in place** (AIR-M3, Medium; 0.5–2 engineer-days). No type-checker configuration for detected ecosystem(s): node.
  - Evidence: `rg -n -i --no-heading '(?:mypy|pyright|tsc|typecheck)' -- 'package.json'` → (no output)
- **.gitignore covers environment files** (AIR-M4, Medium; 0.5–1 engineer-days). .gitignore has no .env pattern.
  - Evidence: `rg -n -i --no-heading '\.env' -- '.gitignore'` → (no output)
- **Dependency lockfile committed** (AIR-M5, Medium; 0.5–1 engineer-days). Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:lock|\.lock$))$'` → (no output)

## What's in good shape

- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **Test runner configured**
  - Evidence: `package.json:3` — "description": "Fast, unopinionated, minimalist web framework",
- **Linter configured**
  - Evidence: `.eslintrc.yml:2` — env:
- **Test files actually exist**
  - Evidence: `test/Route.js:17` — this.timeout(5000) // long-running test
- **CI pipeline configured**
  - Evidence: `.github/workflows/ci.yml:1` — name: ci

## 30/60/90 days

- **Days 1–30:** address Critical and High findings: None from this scan.
- **Days 31–60:** address Medium findings: `AIR-M1` (0.5–1 engineer-days), `AIR-M2` (0.5–1 engineer-days), `AIR-M3` (0.5–2 engineer-days), `AIR-M4` (0.5–1 engineer-days), `AIR-M5` (0.5–1 engineer-days), `AIR-M6` (0.5–2 engineer-days).
- **Days 61–90:** address Low findings and keep agent instructions current: `AIR-L1` (0–0.5 engineer-days), `AIR-L2` (0–0.5 engineer-days), `AIR-L3` (0–0.5 engineer-days), `AIR-L4` (0–0.5 engineer-days), `AIR-L5` (0–0.5 engineer-days), `AIR-L6` (0–0.5 engineer-days), `AIR-L7` (0–0.5 engineer-days), `AIR-L8` (0–1 engineer-days).

## What this scan can't see

- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `1c6f1b0fe4000977b9a7b4f34097e4d527dd9824`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 1.

Scanner results are leads; re-run the commands in findings.json to check them.
