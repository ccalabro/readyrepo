Repository: agent-file-drift
Commit: 17a0e644b7889b3bc4de1e402bd09285fe6f962f
Shallow: no
Versions: readyrepo 0.1.0; harness-score 1.8.3
Run commands from the repo root.

| # | Claim | Where | Command / file | Result |
|---|---|---|---|---|
| 1 | Agent context file is substantive | AIR-M1 | `rg --count --no-messages '^' 'AGENTS.md'` | 7 |
| 2 | Scoped rules in use | AIR-L1 | AGENTS.md:1 | # Project commands |
| 3 | Rules have valid frontmatter | AIR-L2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 4 | Rules are scoped, not all always-on | AIR-L3 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 5 | No bloated rules (≤500 lines each) | AIR-L4 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 6 | README present | AIR-L5 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:README\.md)$'` | (no output) |
| 7 | Linter configured | AIR-M2 | `rg -n -i --no-heading '(?:ruff\|eslint\|biome\|flake8\|pylint)' -- 'package.json'` | (no output) |
| 8 | Type checking in place | AIR-M3 | `rg -n -i --no-heading '(?:mypy\|pyright\|tsc\|typecheck)' -- 'package.json'` | (no output) |
| 9 | Formatter configured | AIR-L6 | `rg -n -i --no-heading '(?:prettier\|biome\|black\|ruff)' -- 'package.json'` | (no output) |
| 10 | Test files actually exist | AIR-H1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:test\|tests)/)$'` | (no output) |
| 11 | CI pipeline configured | AIR-M4 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.github/workflows/\|\.circleci/\|\.buildkite/))$'` | (no output) |
| 12 | CI runs the test suite | AIR-H2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.github/workflows/\|\.circleci/\|\.buildkite/))$'` | (no output) |
| 13 | CI runs lint / type checks | AIR-M5 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.github/workflows/\|\.circleci/\|\.buildkite/))$'` | (no output) |
| 14 | Pre-commit checks installed | AIR-L7 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.pre-commit-config\.yaml\|\.pre-commit-config\.yml))$'` | (no output) |
| 15 | .gitignore present | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 16 | .gitignore covers environment files | AIR-M6 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 17 | License present | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:^(?:LICENSE\|LICENCE)(?:\..*)?$)$'` | (no output) |
| 18 | Dependency lockfile committed | AIR-M7 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:lock\|\.lock$))$'` | (no output) |
| 19 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:SKILL\.md\|skill\.md))$'` | (no output) |
| 20 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:SKILL\.md)$'` | (no output) |
| 21 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:commands\|workflows\|prompts)/)$'` | (no output) |
| 22 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:SKILL\.md)$'` | (no output) |
| 23 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:agents/[^/]+\.md)$'` | (no output) |
| 24 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:agents/[^/]+\.md)$'` | (no output) |
| 25 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 26 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 27 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 28 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 29 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 30 | Agent instructions mention a command that is not defined | AIR-M8 | AGENTS.md:6 | - Lint: `pnpm lint:missing` |
| 31 | Agent instructions mention a command that is not defined | AIR-M9 | AGENTS.md:7 | - Build: `make build-missing` |
| 32 | A complete verification sequence is not discoverable | AIR-M10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:package\.json\|pyproject\.toml\|Makefile\|justfile))$'` | package.json |
| 33 | A single-test command is not discoverable | AIR-L11 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:test\|tests)/.*)$'` | (no output) |
| 34 | CLAUDE.md does not import the shared agent instructions | AIR-L12 | `rg -n -F -- '@AGENTS.md' CLAUDE.md` | (no output) |
| 35 | A setup command is not documented | AIR-L13 | `rg -n -i --no-heading 'pnpm (install\|i)\|npm (install\|ci)\|yarn\|bun install\|uv sync\|make setup\|just setup' 'AGENTS.md' 'package.json'` | (no output) |
| 36 | Agent context file present (AGENTS.md) | strength | AGENTS.md:1 | # Project commands |
| 37 | No legacy .cursorrules file | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.cursorrules)$'` | (no output) |
| 38 | Test runner configured | strength | package.json:2 |   "name": "agent-file-drift-fixture", |
| 39 | No unprotected .env files in the tree | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)\.env(?:\.[^/]+)?$)$' \| rg -v '(^\|/)\.env\.(?:example\|sample)$'` | (no output) |
| 40 | MCP configuration free of credentials | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.mcp\.json\|mcp\.json)$)$'` | (no output) |
| 41 | No credential signatures in harness files | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:AGENTS\.md\|CLAUDE\.md\|SKILL\.md\|hooks\.json\|settings\.json))$'` | AGENTS.md CLAUDE.md |
