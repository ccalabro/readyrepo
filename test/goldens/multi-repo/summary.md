# Partly ready

The scan found 7 High-priority issues that could make agent changes hard to verify.

## Repositories

| Repo | Role | Commit | harness-score result | Critical | High | Medium | Low | Headline |
|---|---|---|---|---:|---:|---:|---:|---|
| api | api | `19e3a65a53f9` | L0 Unharnessed | 0 | 0 | 2 | 9 | Ready |
| web | web | `45aa5c3580d0` | L0 Unharnessed | 0 | 2 | 9 | 11 | Partly ready |
| shared | lib | `98dc3b215777` | L0 Unharnessed | 0 | 5 | 6 | 12 | Partly ready |
| broken | — | — | Not scanned | — | — | — | — | No .git directory found or repository is unreadable |

## Cross-repo findings
- **Agent instructions are missing from some repositories** (AIX-M1, Medium). Some repositories have root agent instructions while others do not. Evidence: api: `AGENTS.md:1`; web: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:AGENTS\.md|CLAUDE\.md)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:AGENTS\.md|CLAUDE\.md)$'` → (no output)
- **Verification setups differ across repositories** (AIX-M2, Medium). Repositories differ in their test, lint, type-check or CI test setup (SNS-01, SNS-02, SNS-03, CI-02). Evidence: api: `rg -n -i --no-heading '"test"\s*:|\[tool\.pytest\]|(?:^|\s)(?:pytest|vitest|jest)(?:\s|$)' 'pyproject.toml'` → (no output); web: `rg -n -i --no-heading '"test"\s*:|\[tool\.pytest\]|(?:^|\s)(?:pytest|vitest|jest)(?:\s|$)' 'package.json'` → package.json:5:    "test": "node --test"; shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); api: `rg -n -i --no-heading '"lint"\s*:|\[tool\.(?:ruff|flake8|pylint)\]|(?:^|\s)(?:ruff|eslint|biome)(?:\s|$)' 'pyproject.toml'` → pyproject.toml:6:[tool.ruff]; web: `rg -n -i --no-heading '"lint"\s*:|\[tool\.(?:ruff|flake8|pylint)\]|(?:^|\s)(?:ruff|eslint|biome)(?:\s|$)' 'package.json'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); api: `rg -n -i --no-heading '"typecheck"\s*:|"type-check"\s*:|\[tool\.(?:mypy|pyright)\]|(?:^|\s)(?:mypy|pyright|tsc)(?:\s|$)' 'pyproject.toml'` → pyproject.toml:9:[tool.mypy]; web: `rg -n -i --no-heading '"typecheck"\s*:|"type-check"\s*:|\[tool\.(?:mypy|pyright)\]|(?:^|\s)(?:mypy|pyright|tsc)(?:\s|$)' 'package.json'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); api: `rg -n -i --no-heading 'test|pytest|vitest|jest' '.github/workflows/ci.yml'` → .github/workflows/ci.yml:8:      - run: uv run pytest; web: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output)
- **A shared library is missing basic documentation** (AIX-M3, Medium). Shared or contract repositories lack a README or agent instructions: shared (README.md, AGENTS.md, CLAUDE.md). Evidence: shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:README\.md)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:AGENTS\.md)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:CLAUDE\.md)$'` → (no output)
- **No repository guide explains how these repositories fit together** (AIX-L1, Low). No README, agent instruction or docs page was found that names another repository in this set. Evidence: api: `rg -il '(?:^|[^a-z0-9._-])(?:web|shared)(?:$|[^a-z0-9._-])' 'AGENTS.md'` → (no output); web: `rg -il '(?:^|[^a-z0-9._-])(?:api|shared)(?:$|[^a-z0-9._-])' 'README.md'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:README[^/]*|AGENTS\.md|CLAUDE\.md|docs/.*)$'` → (no output)

## Three decisions for the company
- Decide whether to address **Agent instructions are missing from some repositories** for cross-repo now (cross-repo · AIX-M1).
- Decide whether to address **Agent context file is substantive** for api now (api · AIR-M1).
- Decide whether to address **Test files actually exist** for web now (web · AIR-H1).

## Top findings by repository
### api
- [Agent context file is substantive (AIR-M1)](api/summary.md) — `rg --count --no-messages '^' 'AGENTS.md'` → 14
- [.gitignore covers environment files (AIR-M2)](api/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.gitignore)$'` → (no output)
- [Scoped rules in use (AIR-L1)](api/summary.md) — `AGENTS.md:1`
### web
- [Test files actually exist (AIR-H1)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)
- [CI runs the test suite (AIR-H2)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/|\.circleci/|\.buildkite/))$'` → (no output)
- [Agent context file present (AGENTS.md) (AIR-M1)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
### shared
- [Test runner configured (AIR-H1)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- [Linter configured (AIR-H2)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- [Type checking in place (AIR-H3)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)

## 30/60/90 days
- **Days 1–30:** Critical and High: `AIR-H1` (2–5 days), `AIR-H2` (2–5 days), `AIR-H1` (2–5 days), `AIR-H2` (2–5 days), `AIR-H3` (2–5 days), `AIR-H4` (2–5 days), `AIR-H5` (2–5 days).
- **Days 31–60:** Medium: `AIR-M1` (0.5–1 days), `AIR-M2` (0.5–1 days), `AIR-M1` (0.5–1 days), `AIR-M2` (0.5–1 days), `AIR-M3` (0.5–2 days), `AIR-M4` (0.5–2 days), `AIR-M5` (0.5–2 days), `AIR-M6` (0.5–2 days), `AIR-M7` (0.5–1 days), `AIR-M8` (0.5–1 days), `AIR-M9` (0.5–2 days), `AIR-M1` (0.5–1 days), `AIR-M2` (0.5–1 days), `AIR-M3` (0.5–2 days), `AIR-M4` (0.5–2 days), `AIR-M5` (0.5–1 days), `AIR-M6` (0.5–2 days), `AIX-M1` (1–2 days), `AIX-M2` (1–2 days), `AIX-M3` (1–2 days).
- **Days 61–90:** Low findings and agent-file upkeep: `AIR-L1` (0–0.5 days), `AIR-L2` (0–0.5 days), `AIR-L3` (0–0.5 days), `AIR-L4` (0–0.5 days), `AIR-L5` (0–0.5 days), `AIR-L6` (0–0.5 days), `AIR-L7` (0–0.5 days), `AIR-L8` (0–0.5 days), `AIR-L9` (0–1 days), `AIR-L1` (0–0.5 days), `AIR-L2` (0–0.5 days), `AIR-L3` (0–0.5 days), `AIR-L4` (0–0.5 days), `AIR-L5` (0–0.5 days), `AIR-L6` (0–0.5 days), `AIR-L7` (0–0.5 days), `AIR-L8` (0–0.5 days), `AIR-L9` (0–1 days), `AIR-L10` (0–0.5 days), `AIR-L11` (0–0.5 days), `AIR-L1` (0–0.5 days), `AIR-L2` (0–0.5 days), `AIR-L3` (0–0.5 days), `AIR-L4` (0–0.5 days), `AIR-L5` (0–0.5 days), `AIR-L6` (0–0.5 days), `AIR-L7` (0–0.5 days), `AIR-L8` (0–0.5 days), `AIR-L9` (0–0.5 days), `AIR-L10` (0–1 days), `AIR-L11` (0–0.5 days), `AIR-L12` (0–0.5 days), `AIX-L1` (0–1 days).

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

## Targets not scanned
- broken: No .git directory found or repository is unreadable

readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 1.

Scanner results are leads; re-run the commands in findings.json to check them.
