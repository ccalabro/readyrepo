# Partly ready

The scan found 2 High-priority issues that could make agent changes hard to verify.

## Three decisions to make
- Decide whether to address **CI runs the test suite** now (AIR-H2). No CI configuration to inspect.
- Decide whether to address **Test files actually exist** now (AIR-H1). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- Decide whether to address **Agent context file is substantive** now (AIR-M1). AGENTS.md: 5 non-empty lines, 2 headings (needs ≥20 lines and ≥2 headings).

## Top findings
- **CI runs the test suite** (AIR-H2, High; 0.5–2 engineer-days). No CI configuration to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.github/workflows/|\.circleci/|\.buildkite/))$'` → (no output)
- **Test files actually exist** (AIR-H1, High; 2–5 engineer-days). No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:test|tests)/)$'` → (no output)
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

## Suggested work order
- **Set up CI pipeline checks**
  - AIR-H2 (High; 0.5–2 engineer-days): No CI configuration to inspect.
  - AIR-M4 (Medium; 0.5–2 engineer-days): No CI configuration detected (GitHub Actions, GitLab CI, CircleCI…).
  - AIR-M5 (Medium; 0.5–2 engineer-days): No CI configuration to inspect.
  - These estimates overlap; do not add them together.
- **Test files actually exist**
  - AIR-H1 (High; 2–5 engineer-days): No test files detected (*.test.*, *_test.go, test_*.py, tests/ …).
- **Align agent instructions with available commands**
  - AIR-M8 (Medium; 0.5–2 engineer-days): AGENTS.md names `pnpm lint:missing`, but no matching script or project target was found.
  - AIR-M9 (Medium; 0.5–2 engineer-days): AGENTS.md names `make build-missing`, but no matching script or project target was found.
  - These estimates overlap; do not add them together.
- **Agent context file is substantive**
  - AIR-M1 (Medium; 0.5–1 engineer-days): AGENTS.md: 5 non-empty lines, 2 headings (needs ≥20 lines and ≥2 headings).
- **A complete verification sequence is not discoverable**
  - AIR-M10 (Medium; 0.5–2 engineer-days): A test, lint, and type-check command could not all be found in the project manifests.
- **Linter configured**
  - AIR-M2 (Medium; 0.5–2 engineer-days): No linter configuration detected.
- **Type checking in place**
  - AIR-M3 (Medium; 0.5–2 engineer-days): No type-checker configuration for detected ecosystem(s): node.
- **.gitignore covers environment files**
  - AIR-M6 (Medium; 0.5–1 engineer-days): No .gitignore to inspect.
- **Dependency lockfile committed**
  - AIR-M7 (Medium; 0.5–1 engineer-days): Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Skills, subagents, and hooks are incomplete**
  - AIR-L10 (Low; 0–1 engineer-days): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **A single-test command is not discoverable**
  - AIR-L11 (Low; 0–0.5 engineer-days): No test file and manifest combination showed how to run one test file.
- **CLAUDE.md does not import the shared agent instructions**
  - AIR-L12 (Low; 0–0.5 engineer-days): Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.
- **A setup command is not documented**
  - AIR-L13 (Low; 0–0.5 engineer-days): No common dependency-install or setup command was found in the README, agent instructions or project manifests.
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
- AIR-L12 (0–0.5 engineer-days): CLAUDE.md does not import the shared agent instructions
- AIR-L13 (0–0.5 engineer-days): A setup command is not documented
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

Commit: `17a0e644b7889b3bc4de1e402bd09285fe6f962f`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
