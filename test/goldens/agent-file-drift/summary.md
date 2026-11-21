# Partly ready

The scan found 2 High-priority issues that could make agent changes hard to verify.
Rejected findings: 3

## Three decisions to make
- Review evidence for **Test execution in checked-in CI was not verified** now (AIR-H2). No CI configuration to inspect.
- Review evidence for **Test files actually exist** now (AIR-H1). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- Review evidence for **Agent context file is substantive** now (AIR-M1). AGENTS.md: 5 non-empty lines, 2 headings (needs ≥20 lines and ≥2 headings).

## Top findings
- **Test execution in checked-in CI was not verified** (AIR-H2, High; unverified; 0.5–2 engineer-days). No CI configuration to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/.*|\.circleci/.*|\.buildkite/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml))$'` → (no output)
- **Test files actually exist** (AIR-H1, High; unverified; 2–5 engineer-days). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)
- **Agent context file is substantive** (AIR-M1, Medium; unverified; 0.5–1 engineer-days). AGENTS.md: 5 non-empty lines, 2 headings (needs ≥20 lines and ≥2 headings).
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 7
- **Linter configured** (AIR-M2, Medium; unverified; 0.5–2 engineer-days). No linter configuration detected.
  - Evidence: `rg -n -i --no-heading '(?:ruff|eslint|biome|flake8|pylint)' -- 'package.json'` → (no output)
- **Type checking in place** (AIR-M3, Medium; unverified; 0.5–2 engineer-days). No type-checker configuration for detected ecosystem(s): node.
  - Evidence: `rg -n -i --no-heading '(?:mypy|pyright|tsc|typecheck)' -- 'package.json'` → (no output)

## Reviewed / dismissed findings
- **Scoped rule frontmatter is invalid or missing** (AIR-L2; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)
- **Scoped rules are always-on** (AIR-L3; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)
- **Scoped rule files exceed the size limit** (AIR-L4; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)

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

## Suggested work order
- **Review evidence before deciding**
  - AIR-H2 (High): Test execution in checked-in CI was not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-H1 (High): Test files actually exist. No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **Set up CI pipeline checks**
  - AIR-M4 (Medium; 0.5–2 engineer-days): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
- **Align agent instructions with available commands**
  - AIR-M8 (Medium; 0.5–2 engineer-days): AGENTS.md names `pnpm lint:missing`, but no matching script or project target was found.
- **Review evidence before deciding**
  - AIR-M1 (Medium): Agent context file is substantive. AGENTS.md: 5 non-empty lines, 2 headings (needs ≥20 lines and ≥2 headings).
- **Review evidence before deciding**
  - AIR-M2 (Medium): Linter configured. No linter configuration detected.
- **Review evidence before deciding**
  - AIR-M3 (Medium): Type checking in place. No type-checker configuration for detected ecosystem(s): node.
- **Review evidence before deciding**
  - AIR-M5 (Medium): Lint/type checks in checked-in CI were not verified. No CI configuration to inspect.
- **Review evidence before deciding**
  - AIR-M6 (Medium): .gitignore covers environment files. No .gitignore to inspect.
- **Review evidence before deciding**
  - AIR-M7 (Medium): Dependency lockfile committed. Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
- **Review evidence before deciding**
  - AIR-M9 (Medium): A complete verification sequence is not discoverable. A documented test, lint, and type-check command sequence could not all be found in the scoped repository.
- **Review evidence before deciding**
  - AIR-L1 (Low): No scoped rule files found. No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Review evidence before deciding**
  - AIR-L10 (Low): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Review evidence before deciding**
  - AIR-L11 (Low): A single-test command is not discoverable. No test files or documented single-test command were found in the scoped repository inventory.
- **Review evidence before deciding**
  - AIR-L12 (Low): CLAUDE.md does not import the shared agent instructions. Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.
- **Review evidence before deciding**
  - AIR-L13 (Low): A setup command is not documented. No common dependency-install or setup command was found in the README, agent instructions or project manifests.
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

Commit: `17a0e644b7889b3bc4de1e402bd09285fe6f962f`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 3.

Scanner results are leads; re-run the commands in findings.json to check them.
