Repository: express
Commit: 1c6f1b0fe4000977b9a7b4f34097e4d527dd9824
Shallow: yes
Versions: readyrepo 0.1.0; harness-score 1.8.3
Run commands from the repo root.

| # | Claim | Where | Command / file | Result |
|---|---|---|---|---|
| 1 | No root agent context file found | AIR-M1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:AGENTS\.md)$'` | (no output) |
| 2 | Agent context file is substantive | AIR-M2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:AGENTS\.md)$'` | (no output) |
| 3 | Scoped rules in use | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 4 | Rules have valid frontmatter | AIR-L2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 5 | Rules are scoped, not all always-on | AIR-L3 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 6 | No bloated rules (≤500 lines each) | AIR-L4 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 7 | README present | AIR-L5 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:README\.md)$'` | (no output) |
| 8 | Type checking in place | AIR-M3 | `rg -n -i --no-heading '(?:mypy\|pyright\|tsc\|typecheck)' -- 'package.json'` | (no output) |
| 9 | Formatter configured | AIR-L6 | `rg -n -i --no-heading '(?:prettier\|biome\|black\|ruff)' -- 'package.json'` | (no output) |
| 10 | Pre-commit checks installed | AIR-L7 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.pre-commit-config\.yaml\|\.pre-commit-config\.yml))$'` | (no output) |
| 11 | .gitignore covers environment files | AIR-M4 | `rg -n -i --no-heading '\.env' -- '.gitignore'` | (no output) |
| 12 | Dependency lockfile committed | AIR-M5 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:lock\|\.lock$))$'` | (no output) |
| 13 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:SKILL\.md\|skill\.md))$'` | (no output) |
| 14 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)SKILL\.md)$'` | (no output) |
| 15 | Skills, subagents, and hooks are incomplete | AIR-L8 | .github/workflows/ci.yml:1 | name: ci |
| 16 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:SKILL\.md)$'` | (no output) |
| 17 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 18 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 19 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 20 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 21 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 22 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 23 | Skills, subagents, and hooks are incomplete | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 24 | A complete verification sequence is not discoverable | AIR-M6 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:package\.json\|pyproject\.toml\|Makefile\|justfile))$'` | package.json |
| 25 | No legacy .cursorrules file | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.cursorrules)$'` | (no output) |
| 26 | Test runner configured | strength | package.json:3 |   "description": "Fast, unopinionated, minimalist web framework", |
| 27 | Linter configured | strength | .eslintrc.yml:2 | env: |
| 28 | Test files actually exist | strength | test/Route.js:17 |     this.timeout(5000) // long-running test |
| 29 | CI pipeline configured | strength | .github/workflows/ci.yml:1 | name: ci |
| 30 | CI runs the test suite | strength | .github/workflows/ci.yml:1 | name: ci |
| 31 | CI runs lint / type checks | strength | .github/workflows/ci.yml:1 | name: ci |
| 32 | .gitignore present | strength | .gitignore:19 | # ignore additional files using core.excludesFile |
| 33 | No unprotected .env files in the tree | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)\.env(?:\.[^/]+)?$)$' \| rg -v '(^\|/)\.env\.(?:example\|sample)$'` | (no output) |
| 34 | MCP configuration free of credentials | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.mcp\.json\|mcp\.json)$)$'` | (no output) |
| 35 | License present | strength | LICENSE:1 | (The MIT License) |
| 36 | No credential signatures in harness files | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:AGENTS\.md\|CLAUDE\.md\|SKILL\.md\|hooks\.json\|settings\.json))$'` | (no output) |
