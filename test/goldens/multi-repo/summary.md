# Partly ready

The scan found 7 High-priority issues that could make agent changes hard to verify.

## Repositories

| Repo | Role | Commit | harness-score result | Critical | High | Medium | Low | Rejected | Headline |
|---|---|---|---|---:|---:|---:|---:|---:|---|
| api | api | `19e3a65a53f9` | L0 Unharnessed | 0 | 0 | 2 | 7 | 3 | Ready |
| web | web | `45aa5c3580d0` | L0 Unharnessed | 0 | 2 | 9 | 8 | 3 | Partly ready |
| shared | lib | `98dc3b215777` | L0 Unharnessed | 0 | 5 | 6 | 9 | 3 | Partly ready |
| broken | — | — | Not scanned | — | — | — | — | — | No .git directory found or repository is unreadable |

Rejected findings: 9

## Reviewed / dismissed findings
- py-strong: **Scoped rule frontmatter is invalid or missing** (AIR-L2; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- py-strong: **Scoped rules are always-on** (AIR-L3; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- py-strong: **Scoped rule files exceed the size limit** (AIR-L4; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- js-minimal: **Scoped rule frontmatter is invalid or missing** (AIR-L2; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- js-minimal: **Scoped rules are always-on** (AIR-L3; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- js-minimal: **Scoped rule files exceed the size limit** (AIR-L4; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- shared: **Scoped rule frontmatter is invalid or missing** (AIR-L2; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- shared: **Scoped rules are always-on** (AIR-L3; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
- shared: **Scoped rule files exceed the size limit** (AIR-L4; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.

## Cross-repo findings
- **Agent instructions are missing from some repositories** (AIX-M1, Medium). Some repositories have root agent instructions while others do not. Evidence: api: `AGENTS.md:1`; web: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:AGENTS\.md|CLAUDE\.md)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:AGENTS\.md|CLAUDE\.md)$'` → (no output)
- **Verification setups differ across repositories** (AIX-M2, Medium). Repositories differ in their test, lint, type-check or CI test setup (SNS-01, SNS-02, SNS-03, CI-02). Evidence: api: `rg -n -i --no-heading '"test"\s*:|\[tool\.pytest\]|(?:^|\s)(?:pytest|vitest|jest)(?:\s|$)' 'pyproject.toml'` → (no output); web: `rg -n -i --no-heading '"test"\s*:|\[tool\.pytest\]|(?:^|\s)(?:pytest|vitest|jest)(?:\s|$)' 'package.json'` → package.json:5:    "test": "node --test"; shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); api: `rg -n -i --no-heading '"lint"\s*:|\[tool\.(?:ruff|flake8|pylint)\]|(?:^|\s)(?:ruff|eslint|biome)(?:\s|$)' 'pyproject.toml'` → pyproject.toml:6:[tool.ruff]; web: `rg -n -i --no-heading '"lint"\s*:|\[tool\.(?:ruff|flake8|pylint)\]|(?:^|\s)(?:ruff|eslint|biome)(?:\s|$)' 'package.json'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); api: `rg -n -i --no-heading '"typecheck"\s*:|"type-check"\s*:|\[tool\.(?:mypy|pyright)\]|(?:^|\s)(?:mypy|pyright|tsc)(?:\s|$)' 'pyproject.toml'` → pyproject.toml:9:[tool.mypy]; web: `rg -n -i --no-heading '"typecheck"\s*:|"type-check"\s*:|\[tool\.(?:mypy|pyright)\]|(?:^|\s)(?:mypy|pyright|tsc)(?:\s|$)' 'package.json'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); api: `rg -n -i --no-heading 'test|pytest|vitest|jest' '.github/workflows/ci.yml'` → .github/workflows/ci.yml:8:      - run: uv run pytest; web: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\.json|pyproject\.toml|Makefile|justfile)$'` → (no output)
- **A shared library is missing basic documentation** (AIX-M3, Medium). Shared or contract repositories lack a README or agent instructions: shared (README.md, AGENTS.md, CLAUDE.md). Evidence: shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:README\.md)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:AGENTS\.md)$'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:CLAUDE\.md)$'` → (no output)
- **No repository guide explains how these repositories fit together** (AIX-L1, Low). No README, agent instruction or docs page was found that names another repository in this set. Evidence: api: `rg -il '(?:^|[^a-z0-9._-])(?:web|shared)(?:$|[^a-z0-9._-])' 'AGENTS.md'` → (no output); web: `rg -il '(?:^|[^a-z0-9._-])(?:api|shared)(?:$|[^a-z0-9._-])' 'README.md'` → (no output); shared: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:README[^/]*|AGENTS\.md|CLAUDE\.md|docs/.*)$'` → (no output)

## Three decisions for the company
- Review evidence for **Agent instructions are missing from some repositories** for cross-repo now (cross-repo · AIX-M1).
- Review evidence for **Agent context file is substantive** for api now (api · AIR-M1).
- Review evidence for **Test files actually exist** for web now (web · AIR-H1).

## Top findings by repository
### api
- [Agent context file is substantive (AIR-M1)](api/summary.md) — `rg --count --no-messages '^' 'AGENTS.md'` → 14
- [.gitignore covers environment files (AIR-M2)](api/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.gitignore)$'` → (no output)
- [No scoped rule files found (AIR-L1)](api/summary.md) — `AGENTS.md:1`
### web
- [Test execution in checked-in CI was not verified (AIR-H2)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/.*|\.circleci/.*|\.buildkite/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml))$'` → (no output)
- [Test files actually exist (AIR-H1)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)
- [No root agent context file found (AIR-M1)](web/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
### shared
- [Test execution in checked-in CI was not verified (AIR-H5)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/.*|\.circleci/.*|\.buildkite/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml))$'` → (no output)
- [Test runner configured (AIR-H1)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- [Linter configured (AIR-H2)](shared/summary.md) — `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)

## Suggested work order
- **Review evidence before deciding**
  - AIR-H2 (High) (web): Test execution in checked-in CI was not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-H5 (High) (shared): Test execution in checked-in CI was not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-H1 (High) (web): Test files actually exist. No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **Review evidence before deciding**
  - AIR-H1 (High) (shared): Test runner configured. No test runner configuration or test script detected.
- **Review evidence before deciding**
  - AIR-H2 (High) (shared): Linter configured. No linter configuration detected.
- **Review evidence before deciding**
  - AIR-H3 (High) (shared): Type checking in place. No language ecosystem detected, and no type-checker configuration found.
- **Review evidence before deciding**
  - AIR-H4 (High) (shared): Test files actually exist. No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **Review evidence before deciding**
  - AIR-M1 (Medium) (api): Agent context file is substantive. AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- **Review evidence before deciding**
  - AIR-M1 (Medium) (web): No root agent context file found. No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **Review evidence before deciding**
  - AIR-M1 (Medium) (shared): No root agent context file found. No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **Review evidence before deciding**
  - AIR-M2 (Medium) (api): .gitignore covers environment files. No .gitignore to inspect.
- **Review evidence before deciding**
  - AIR-M2 (Medium) (web): Agent context file is substantive. No agent context file to evaluate.
- **Review evidence before deciding**
  - AIR-M2 (Medium) (shared): Agent context file is substantive. No agent context file to evaluate.
- **Review evidence before deciding**
  - AIR-M3 (Medium) (web): Linter configured. No linter configuration detected.
- **Review evidence before deciding**
  - AIR-M4 (Medium) (web): Type checking in place. No type-checker configuration for detected ecosystem(s): node.
- **Review evidence before deciding**
  - AIR-M4 (Medium) (shared): Lint/type checks in checked-in CI were not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-M5 (Medium) (shared): .gitignore covers environment files. No .gitignore to inspect.
- **Review evidence before deciding**
  - AIR-M6 (Medium) (web): Lint/type checks in checked-in CI were not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-M6 (Medium) (shared): A complete verification sequence is not discoverable. A documented test, lint, and type-check command sequence could not all be found in the scoped repository.
- **Review evidence before deciding**
  - AIR-M7 (Medium) (web): .gitignore covers environment files. No .gitignore to inspect.
- **Review evidence before deciding**
  - AIR-M8 (Medium) (web): Dependency lockfile committed. Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
- **Review evidence before deciding**
  - AIR-M9 (Medium) (web): A complete verification sequence is not discoverable. A documented test, lint, and type-check command sequence could not all be found in the scoped repository.
- **Set up CI pipeline checks**
  - AIR-M3 (Medium; 0.5–2 engineer-days) (shared): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
- **Set up CI pipeline checks**
  - AIR-M5 (Medium; 0.5–2 engineer-days) (web): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
- **Review evidence before deciding**
  - AIX-M1 (Medium) (cross-repo): Agent instructions are missing from some repositories. Some repositories have root agent instructions while others do not.
- **Review evidence before deciding**
  - AIX-M2 (Medium) (cross-repo): Verification setups differ across repositories. Repositories differ in their test, lint, type-check or CI test setup (SNS-01, SNS-02, SNS-03, CI-02).
- **Review evidence before deciding**
  - AIX-M3 (Medium) (cross-repo): A shared library is missing basic documentation. Shared or contract repositories lack a README or agent instructions: shared (README.md, AGENTS.md, CLAUDE.md).
- **Review evidence before deciding**
  - AIR-L1 (Low) (api): No scoped rule files found. No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Review evidence before deciding**
  - AIR-L1 (Low) (web): No scoped rule files found. No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Review evidence before deciding**
  - AIR-L1 (Low) (shared): No scoped rule files found. No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Review evidence before deciding**
  - AIR-L10 (Low) (api): A single-test command is not discoverable. Test files exist, but no documented single-test command was found.
- **Review evidence before deciding**
  - AIR-L10 (Low) (web): A single-test command is not discoverable. No test files or documented single-test command were found in the scoped repository inventory.
- **Review evidence before deciding**
  - AIR-L10 (Low) (shared): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Review evidence before deciding**
  - AIR-L11 (Low) (web): A setup command is not documented. No common dependency-install or setup command was found in the README, agent instructions or project manifests.
- **Review evidence before deciding**
  - AIR-L11 (Low) (shared): A single-test command is not discoverable. No test files or documented single-test command were found in the scoped repository inventory.
- **Review evidence before deciding**
  - AIR-L12 (Low) (shared): A setup command is not documented. No common dependency-install or setup command was found in the README, agent instructions or project manifests.
- **Review evidence before deciding**
  - AIR-L5 (Low) (api): README present. No README.md at repository root.
- **Review evidence before deciding**
  - AIR-L5 (Low) (web): Formatter configured. No formatter configuration detected.
- **Review evidence before deciding**
  - AIR-L5 (Low) (shared): README present. No README.md at repository root.
- **Review evidence before deciding**
  - AIR-L6 (Low) (api): Pre-commit checks installed. No pre-commit hook tooling detected.
- **Review evidence before deciding**
  - AIR-L6 (Low) (web): Pre-commit checks installed. No pre-commit hook tooling detected.
- **Review evidence before deciding**
  - AIR-L6 (Low) (shared): Formatter configured. No formatter configuration detected.
- **Review evidence before deciding**
  - AIR-L7 (Low) (api): .gitignore present. No .gitignore at repository root.
- **Review evidence before deciding**
  - AIR-L7 (Low) (web): .gitignore present. No .gitignore at repository root.
- **Review evidence before deciding**
  - AIR-L7 (Low) (shared): Pre-commit checks installed. No pre-commit hook tooling detected.
- **Review evidence before deciding**
  - AIR-L8 (Low) (api): No license file found. No LICENSE file at repository root.
- **Review evidence before deciding**
  - AIR-L8 (Low) (web): No license file found. No LICENSE file at repository root.
- **Review evidence before deciding**
  - AIR-L8 (Low) (shared): .gitignore present. No .gitignore at repository root.
- **Review evidence before deciding**
  - AIR-L9 (Low) (api): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Review evidence before deciding**
  - AIR-L9 (Low) (web): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Review evidence before deciding**
  - AIR-L9 (Low) (shared): No license file found. No LICENSE file at repository root.
- **Review evidence before deciding**
  - AIX-L1 (Low) (cross-repo): No repository guide explains how these repositories fit together. No README, agent instruction or docs page was found that names another repository in this set.

## Quick wins
No findings have an estimate of half a day or less.

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

## Targets not scanned
- broken: No .git directory found or repository is unreadable

readyrepo 0.1.2; harness-score 1.8.3; mappingVersion 3.

Scanner results are leads; re-run the commands in findings.json to check them.
