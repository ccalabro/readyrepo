# Partly ready

The scan found 2 High-priority issues that could make agent changes hard to verify.

## Three decisions to make
- Decide whether to address **Test files actually exist** now (AIR-H1). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- Decide whether to address **CI runs the test suite** now (AIR-H2). No CI configuration to inspect.
- Decide whether to address **Agent context file present (AGENTS.md)** now (AIR-M1). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.

## Top findings
- **Test files actually exist** (AIR-H1, High; 2–5 engineer-days). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)
- **CI runs the test suite** (AIR-H2, High; 2–5 engineer-days). No CI configuration to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/|\.circleci/|\.buildkite/))$'` → (no output)
- **Agent context file present (AGENTS.md)** (AIR-M1, Medium; 0.5–1 engineer-days). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Agent context file is substantive** (AIR-M2, Medium; 0.5–1 engineer-days). No agent context file to evaluate.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Linter configured** (AIR-M3, Medium; 0.5–2 engineer-days). No linter configuration detected.
  - Evidence: `rg -n -i --no-heading '(?:ruff|eslint|biome|flake8|pylint)' -- 'package.json'` → (no output)

## What's in good shape
- **README present**
  - Evidence: `README.md:1` — # Minimal JavaScript fixture
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **Test runner configured**
  - Evidence: `package.json:4` —   "scripts": {
- **No unprotected .env files in the tree**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)\.env(?:\.[^/]+)?$)$' | rg -v '(^|/)\.env\.(?:example|sample)$'` → (no output)
- **MCP configuration free of credentials**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.mcp\.json|mcp\.json)$)$'` → (no output)

## 30/60/90 days
- **Days 1–30:** address Critical and High findings: `AIR-H1` (2–5 engineer-days), `AIR-H2` (2–5 engineer-days).
- **Days 31–60:** address Medium findings: `AIR-M1` (0.5–1 engineer-days), `AIR-M2` (0.5–1 engineer-days), `AIR-M3` (0.5–2 engineer-days), `AIR-M4` (0.5–2 engineer-days), `AIR-M5` (0.5–2 engineer-days), `AIR-M6` (0.5–2 engineer-days), `AIR-M7` (0.5–1 engineer-days), `AIR-M8` (0.5–1 engineer-days), `AIR-M9` (0.5–2 engineer-days).
- **Days 61–90:** address Low findings and keep agent instructions current: `AIR-L1` (0–0.5 engineer-days), `AIR-L2` (0–0.5 engineer-days), `AIR-L3` (0–0.5 engineer-days), `AIR-L4` (0–0.5 engineer-days), `AIR-L5` (0–0.5 engineer-days), `AIR-L6` (0–0.5 engineer-days), `AIR-L7` (0–0.5 engineer-days), `AIR-L8` (0–0.5 engineer-days), `AIR-L9` (0–1 engineer-days), `AIR-L10` (0–0.5 engineer-days), `AIR-L11` (0–0.5 engineer-days).

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `45aa5c3580d015d4a157bbcf8fd5da07c686e68b`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 1.

Scanner results are leads; re-run the commands in findings.json to check them.
