# Partly ready

The scan found 5 High-priority issues that could make agent changes hard to verify.

## Three decisions to make
- Decide whether to address **CI runs the test suite** now (AIR-H5). No CI configuration to inspect.
- Decide whether to address **Test runner configured** now (AIR-H1). No test runner configuration or test script detected.
- Decide whether to address **Linter configured** now (AIR-H2). No linter configuration detected.

## Top findings
- **CI runs the test suite** (AIR-H5, High; 0.5–2 engineer-days). No CI configuration to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/|\.circleci/|\.buildkite/))$'` → (no output)
- **Test runner configured** (AIR-H1, High; 2–5 engineer-days). No test runner configuration or test script detected.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- **Linter configured** (AIR-H2, High; 2–5 engineer-days). No linter configuration detected.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- **Type checking in place** (AIR-H3, High; 2–5 engineer-days). No language ecosystem detected, and no type-checker configuration found.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → (no output)
- **Test files actually exist** (AIR-H4, High; 2–5 engineer-days). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)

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
- **Set up CI pipeline checks**
  - AIR-H5 (High; 0.5–2 engineer-days): No CI configuration to inspect.
  - AIR-M3 (Medium; 0.5–2 engineer-days): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
  - AIR-M4 (Medium; 0.5–2 engineer-days): No CI configuration to inspect.
  - These estimates overlap; do not add them together.
- **Test runner configured**
  - AIR-H1 (High; 2–5 engineer-days): No test runner configuration or test script detected.
- **Linter configured**
  - AIR-H2 (High; 2–5 engineer-days): No linter configuration detected.
- **Type checking in place**
  - AIR-H3 (High; 2–5 engineer-days): No language ecosystem detected, and no type-checker configuration found.
- **Test files actually exist**
  - AIR-H4 (High; 2–5 engineer-days): No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **No root agent context file found**
  - AIR-M1 (Medium; 0.5–1 engineer-days): No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **Agent context file is substantive**
  - AIR-M2 (Medium; 0.5–1 engineer-days): No agent context file to evaluate.
- **.gitignore covers environment files**
  - AIR-M5 (Medium; 0.5–1 engineer-days): No .gitignore to inspect.
- **A complete verification sequence is not discoverable**
  - AIR-M6 (Medium; 0.5–2 engineer-days): A test, lint, and type-check command could not all be found in the project manifests.
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Skills, subagents, and hooks are incomplete**
  - AIR-L10 (Low; 0–1 engineer-days): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **A single-test command is not discoverable**
  - AIR-L11 (Low; 0–0.5 engineer-days): No test file and manifest combination showed how to run one test file.
- **A setup command is not documented**
  - AIR-L12 (Low; 0–0.5 engineer-days): No common dependency-install or setup command was found in the README, agent instructions or project manifests.
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days): No rules found to validate.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days): No rules found.
- **README present**
  - AIR-L5 (Low; 0–0.5 engineer-days): No README.md at repository root.
- **Formatter configured**
  - AIR-L6 (Low; 0–0.5 engineer-days): No formatter configuration detected.
- **Pre-commit checks installed**
  - AIR-L7 (Low; 0–0.5 engineer-days): No pre-commit hook tooling detected.
- **.gitignore present**
  - AIR-L8 (Low; 0–0.5 engineer-days): No .gitignore at repository root.
- **License present**
  - AIR-L9 (Low; 0–0.5 engineer-days): No LICENSE file at repository root.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use
- AIR-L11 (0–0.5 engineer-days): A single-test command is not discoverable
- AIR-L12 (0–0.5 engineer-days): A setup command is not documented
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each)
- AIR-L5 (0–0.5 engineer-days): README present
- AIR-L6 (0–0.5 engineer-days): Formatter configured
- AIR-L7 (0–0.5 engineer-days): Pre-commit checks installed
- AIR-L8 (0–0.5 engineer-days): .gitignore present
- AIR-L9 (0–0.5 engineer-days): License present

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `7219c38e90d9dba918e616355785df430fb952fe`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
