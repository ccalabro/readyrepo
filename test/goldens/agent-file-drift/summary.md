# Partly ready

The scan found 2 High-priority issues that could make agent changes hard to verify.

## Three decisions to make
- Decide whether to address **Test files actually exist** now (AIR-H1). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- Decide whether to address **CI runs the test suite** now (AIR-H2). No CI configuration to inspect.
- Decide whether to address **Agent context file is substantive** now (AIR-M1). AGENTS.md: 5 non-empty lines, 2 headings (needs ≥20 lines and ≥2 headings).

## Top findings
- **Test files actually exist** (AIR-H1, High; 2–5 engineer-days). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)
- **CI runs the test suite** (AIR-H2, High; 2–5 engineer-days). No CI configuration to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/|\.circleci/|\.buildkite/))$'` → (no output)
- **Agent context file is substantive** (AIR-M1, Medium; 0.5–1 engineer-days). AGENTS.md: 5 non-empty lines, 2 headings (needs ≥20 lines and ≥2 headings).
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 7
- **A complete verification sequence is not discoverable** (AIR-M10, Medium; 0.5–2 engineer-days). A test, lint, and type-check command could not all be found in the project manifests.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → package.json
- **Linter configured** (AIR-M2, Medium; 0.5–2 engineer-days). No linter configuration detected.
  - Evidence: `rg -n -i --no-heading '(?:ruff|eslint|biome|flake8|pylint)' -- 'package.json'` → (no output)

## What's in good shape
- **Agent context file present (AGENTS.md)**
  - Evidence: `AGENTS.md:1` — # Project commands
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **Test runner configured**
  - Evidence: `package.json:2` —   "name": "agent-file-drift-fixture",
- **No unprotected .env files in the tree**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)\.env(?:\.[^/]+)?$)$' | rg -v '(^|/)\.env\.(?:example|sample)$'` → (no output)
- **MCP configuration free of credentials**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.mcp\.json|mcp\.json)$)$'` → (no output)

## 30/60/90 days
- **Days 1–30:** address Critical and High findings: `AIR-H1` (2–5 engineer-days), `AIR-H2` (2–5 engineer-days).
- **Days 31–60:** address Medium findings: `AIR-M1` (0.5–1 engineer-days), `AIR-M2` (0.5–2 engineer-days), `AIR-M3` (0.5–2 engineer-days), `AIR-M4` (0.5–2 engineer-days), `AIR-M5` (0.5–2 engineer-days), `AIR-M6` (0.5–1 engineer-days), `AIR-M7` (0.5–1 engineer-days), `AIR-M8` (0.5–2 engineer-days), `AIR-M9` (0.5–2 engineer-days), `AIR-M10` (0.5–2 engineer-days).
- **Days 61–90:** address Low findings and keep agent instructions current: `AIR-L1` (0–0.5 engineer-days), `AIR-L2` (0–0.5 engineer-days), `AIR-L3` (0–0.5 engineer-days), `AIR-L4` (0–0.5 engineer-days), `AIR-L5` (0–0.5 engineer-days), `AIR-L6` (0–0.5 engineer-days), `AIR-L7` (0–0.5 engineer-days), `AIR-L8` (0–0.5 engineer-days), `AIR-L9` (0–0.5 engineer-days), `AIR-L10` (0–1 engineer-days), `AIR-L11` (0–0.5 engineer-days), `AIR-L12` (0–0.5 engineer-days), `AIR-L13` (0–0.5 engineer-days).

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `17a0e644b7889b3bc4de1e402bd09285fe6f962f`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 1.

Scanner results are leads; re-run the commands in findings.json to check them.
