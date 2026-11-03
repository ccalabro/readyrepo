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
- [CI runs the test suite (AIR-H2)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/|\.circleci/|\.buildkite/))$'` → (no output)
- [Test files actually exist (AIR-H1)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)
- [No root agent context file found (AIR-M1)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
### shared
- [CI runs the test suite (AIR-H5)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/|\.circleci/|\.buildkite/))$'` → (no output)
- [Test runner configured (AIR-H1)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- [Linter configured (AIR-H2)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)

## Suggested work order
- **Set up CI pipeline checks**
  - AIR-H5 (High; 0.5–2 engineer-days) (shared): No CI configuration to inspect.
  - AIR-M3 (Medium; 0.5–2 engineer-days) (shared): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
  - AIR-M4 (Medium; 0.5–2 engineer-days) (shared): No CI configuration to inspect.
  - These estimates overlap; do not add them together.
- **Set up CI pipeline checks**
  - AIR-H2 (High; 0.5–2 engineer-days) (web): No CI configuration to inspect.
  - AIR-M5 (Medium; 0.5–2 engineer-days) (web): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
  - AIR-M6 (Medium; 0.5–2 engineer-days) (web): No CI configuration to inspect.
  - These estimates overlap; do not add them together.
- **Test files actually exist**
  - AIR-H1 (High; 2–5 engineer-days) (web): No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **Test runner configured**
  - AIR-H1 (High; 2–5 engineer-days) (shared): No test runner configuration or test script detected.
- **Linter configured**
  - AIR-H2 (High; 2–5 engineer-days) (shared): No linter configuration detected.
- **Type checking in place**
  - AIR-H3 (High; 2–5 engineer-days) (shared): No language ecosystem detected, and no type-checker configuration found.
- **Test files actually exist**
  - AIR-H4 (High; 2–5 engineer-days) (shared): No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **Agent context file is substantive**
  - AIR-M1 (Medium; 0.5–1 engineer-days) (api): AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- **No root agent context file found**
  - AIR-M1 (Medium; 0.5–1 engineer-days) (web): No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **No root agent context file found**
  - AIR-M1 (Medium; 0.5–1 engineer-days) (shared): No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **.gitignore covers environment files**
  - AIR-M2 (Medium; 0.5–1 engineer-days) (api): No .gitignore to inspect.
- **Agent context file is substantive**
  - AIR-M2 (Medium; 0.5–1 engineer-days) (web): No agent context file to evaluate.
- **Agent context file is substantive**
  - AIR-M2 (Medium; 0.5–1 engineer-days) (shared): No agent context file to evaluate.
- **Linter configured**
  - AIR-M3 (Medium; 0.5–2 engineer-days) (web): No linter configuration detected.
- **Type checking in place**
  - AIR-M4 (Medium; 0.5–2 engineer-days) (web): No type-checker configuration for detected ecosystem(s): node.
- **.gitignore covers environment files**
  - AIR-M5 (Medium; 0.5–1 engineer-days) (shared): No .gitignore to inspect.
- **A complete verification sequence is not discoverable**
  - AIR-M6 (Medium; 0.5–2 engineer-days) (shared): A test, lint, and type-check command could not all be found in the project manifests.
- **.gitignore covers environment files**
  - AIR-M7 (Medium; 0.5–1 engineer-days) (web): No .gitignore to inspect.
- **Dependency lockfile committed**
  - AIR-M8 (Medium; 0.5–1 engineer-days) (web): Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
- **A complete verification sequence is not discoverable**
  - AIR-M9 (Medium; 0.5–2 engineer-days) (web): A test, lint, and type-check command could not all be found in the project manifests.
- **Agent instructions are missing from some repositories**
  - AIX-M1 (Medium; 1–2 engineer-days) (cross-repo): Some repositories have root agent instructions while others do not.
- **Verification setups differ across repositories**
  - AIX-M2 (Medium; 1–2 engineer-days) (cross-repo): Repositories differ in their test, lint, type-check or CI test setup (SNS-01, SNS-02, SNS-03, CI-02).
- **A shared library is missing basic documentation**
  - AIX-M3 (Medium; 1–2 engineer-days) (cross-repo): Shared or contract repositories lack a README or agent instructions: shared (README.md, AGENTS.md, CLAUDE.md).
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days) (api): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days) (web): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days) (shared): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **A single-test command is not discoverable**
  - AIR-L10 (Low; 0–0.5 engineer-days) (web): No test file and manifest combination showed how to run one test file.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L10 (Low; 0–1 engineer-days) (shared): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **A setup command is not documented**
  - AIR-L11 (Low; 0–0.5 engineer-days) (web): No common dependency-install or setup command was found in the README, agent instructions or project manifests.
- **A single-test command is not discoverable**
  - AIR-L11 (Low; 0–0.5 engineer-days) (shared): No test file and manifest combination showed how to run one test file.
- **A setup command is not documented**
  - AIR-L12 (Low; 0–0.5 engineer-days) (shared): No common dependency-install or setup command was found in the README, agent instructions or project manifests.
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days) (api): No rules found to validate.
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days) (web): No rules found to validate.
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days) (shared): No rules found to validate.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days) (api): No rules found.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days) (web): No rules found.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days) (shared): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days) (api): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days) (web): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days) (shared): No rules found.
- **README present**
  - AIR-L5 (Low; 0–0.5 engineer-days) (api): No README.md at repository root.
- **Formatter configured**
  - AIR-L5 (Low; 0–0.5 engineer-days) (web): No formatter configuration detected.
- **README present**
  - AIR-L5 (Low; 0–0.5 engineer-days) (shared): No README.md at repository root.
- **Pre-commit checks installed**
  - AIR-L6 (Low; 0–0.5 engineer-days) (api): No pre-commit hook tooling detected.
- **Pre-commit checks installed**
  - AIR-L6 (Low; 0–0.5 engineer-days) (web): No pre-commit hook tooling detected.
- **Formatter configured**
  - AIR-L6 (Low; 0–0.5 engineer-days) (shared): No formatter configuration detected.
- **.gitignore present**
  - AIR-L7 (Low; 0–0.5 engineer-days) (api): No .gitignore at repository root.
- **.gitignore present**
  - AIR-L7 (Low; 0–0.5 engineer-days) (web): No .gitignore at repository root.
- **Pre-commit checks installed**
  - AIR-L7 (Low; 0–0.5 engineer-days) (shared): No pre-commit hook tooling detected.
- **License present**
  - AIR-L8 (Low; 0–0.5 engineer-days) (api): No LICENSE file at repository root.
- **License present**
  - AIR-L8 (Low; 0–0.5 engineer-days) (web): No LICENSE file at repository root.
- **.gitignore present**
  - AIR-L8 (Low; 0–0.5 engineer-days) (shared): No .gitignore at repository root.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L9 (Low; 0–1 engineer-days) (api): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L9 (Low; 0–1 engineer-days) (web): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **License present**
  - AIR-L9 (Low; 0–0.5 engineer-days) (shared): No LICENSE file at repository root.
- **No repository guide explains how these repositories fit together**
  - AIX-L1 (Low; 0–1 engineer-days) (cross-repo): No README, agent instruction or docs page was found that names another repository in this set.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use (api)
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use (web)
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use (shared)
- AIR-L10 (0–0.5 engineer-days): A single-test command is not discoverable (web)
- AIR-L11 (0–0.5 engineer-days): A setup command is not documented (web)
- AIR-L11 (0–0.5 engineer-days): A single-test command is not discoverable (shared)
- AIR-L12 (0–0.5 engineer-days): A setup command is not documented (shared)
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter (api)
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter (web)
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter (shared)
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on (api)
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on (web)
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on (shared)
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each) (api)
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each) (web)
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each) (shared)
- AIR-L5 (0–0.5 engineer-days): README present (api)
- AIR-L5 (0–0.5 engineer-days): Formatter configured (web)
- AIR-L5 (0–0.5 engineer-days): README present (shared)
- AIR-L6 (0–0.5 engineer-days): Pre-commit checks installed (api)
- AIR-L6 (0–0.5 engineer-days): Pre-commit checks installed (web)
- AIR-L6 (0–0.5 engineer-days): Formatter configured (shared)
- AIR-L7 (0–0.5 engineer-days): .gitignore present (api)
- AIR-L7 (0–0.5 engineer-days): .gitignore present (web)
- AIR-L7 (0–0.5 engineer-days): Pre-commit checks installed (shared)
- AIR-L8 (0–0.5 engineer-days): License present (api)
- AIR-L8 (0–0.5 engineer-days): License present (web)
- AIR-L8 (0–0.5 engineer-days): .gitignore present (shared)
- AIR-L9 (0–0.5 engineer-days): License present (shared)

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

## Targets not scanned
- broken: No .git directory found or repository is unreadable

readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
