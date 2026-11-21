# Partly ready

The scan found 5 High-priority issues that could make agent changes hard to verify.
Rejected findings: 3

## Three decisions to make
- Review evidence for **Test execution in checked-in CI was not verified** now (AIR-H5). No CI configuration to inspect.
- Review evidence for **Test runner configured** now (AIR-H1). No test runner configuration or test script detected.
- Review evidence for **Linter configured** now (AIR-H2). No linter configuration detected.

## Top findings
- **Test execution in checked-in CI was not verified** (AIR-H5, High; unverified; 0.5–2 engineer-days). No CI configuration to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/.*|\.circleci/.*|\.buildkite/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml))$'` → (no output)
- **Test runner configured** (AIR-H1, High; unverified; 2–5 engineer-days). No test runner configuration or test script detected.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- **Linter configured** (AIR-H2, High; unverified; 2–5 engineer-days). No linter configuration detected.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- **Type checking in place** (AIR-H3, High; unverified; 2–5 engineer-days). No language ecosystem detected, and no type-checker configuration found.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- **Test files actually exist** (AIR-H4, High; unverified; 2–5 engineer-days). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)

## Reviewed / dismissed findings
- **Scoped rule frontmatter is invalid or missing** (AIR-L2; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)
- **Scoped rules are always-on** (AIR-L3; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)
- **Scoped rule files exceed the size limit** (AIR-L4; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)

## What's in good shape
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **No unprotected .env files in the tree**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)\.env(?:\.[^/]+)?$)$' | rg -v '(^|/)\.env\.(?:example|sample)$'` → (no output)
- **MCP configuration free of credentials**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.mcp\.json|mcp\.json)$)$'` → (no output)
- **No credential signatures in harness files**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:AGENTS\.md|CLAUDE\.md|SKILL\.md|hooks\.json|settings\.json))$'` → (no output)
- **Dependency lockfile committed**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:lock|\.lock$))$'` → (no output)

## Suggested work order
- **Review evidence before deciding**
  - AIR-H5 (High): Test execution in checked-in CI was not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-H1 (High): Test runner configured. No test runner configuration or test script detected.
- **Review evidence before deciding**
  - AIR-H2 (High): Linter configured. No linter configuration detected.
- **Review evidence before deciding**
  - AIR-H3 (High): Type checking in place. No language ecosystem detected, and no type-checker configuration found.
- **Review evidence before deciding**
  - AIR-H4 (High): Test files actually exist. No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **Set up CI pipeline checks**
  - AIR-M3 (Medium; 0.5–2 engineer-days): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
- **Review evidence before deciding**
  - AIR-M1 (Medium): No root agent context file found. No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **Review evidence before deciding**
  - AIR-M2 (Medium): Agent context file is substantive. No agent context file to evaluate.
- **Review evidence before deciding**
  - AIR-M4 (Medium): Lint/type checks in checked-in CI were not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-M5 (Medium): .gitignore covers environment files. No .gitignore to inspect.
- **Review evidence before deciding**
  - AIR-M6 (Medium): A complete verification sequence is not discoverable. A documented test, lint, and type-check command sequence could not all be found in the scoped repository.
- **Review evidence before deciding**
  - AIR-L1 (Low): No scoped rule files found. No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Review evidence before deciding**
  - AIR-L10 (Low): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Review evidence before deciding**
  - AIR-L11 (Low): A single-test command is not discoverable. No test files or documented single-test command were found in the scoped repository inventory.
- **Review evidence before deciding**
  - AIR-L12 (Low): A setup command is not documented. No common dependency-install or setup command was found in the README, agent instructions or project manifests.
- **Review evidence before deciding**
  - AIR-L5 (Low): README present. No README.md at repository root.
- **Review evidence before deciding**
  - AIR-L6 (Low): Formatter configured. No formatter configuration detected.
- **Review evidence before deciding**
  - AIR-L7 (Low): Pre-commit checks installed. No pre-commit hook tooling detected.
- **Review evidence before deciding**
  - AIR-L8 (Low): .gitignore present. No .gitignore at repository root.
- **Review evidence before deciding**
  - AIR-L9 (Low): No license file found. No LICENSE file at repository root.

## Quick wins
No findings have an estimate of half a day or less.

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `116fff8d437a6a7e715752087aba570d49a8ec4f`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 3.

Scanner results are leads; re-run the commands in findings.json to check them.
