Repository: ts-strong
Commit: 6f5f4558ee9ec14e60a465f6f374c09d86012f9f
Shallow: no
Versions: readyrepo 0.1.0; harness-score 1.8.3
Run commands from the repo root.

| # | Claim | Where | Command / file | Result |
|---|---|---|---|---|
| 1 | Agent context file is substantive | AIR-M1 | `rg --count --no-messages '^' 'AGENTS.md'` | 14 |
| 2 | Scoped rules in use | AIR-L1 | AGENTS.md:1 | # Project commands |
| 3 | Rules have valid frontmatter | AIR-L2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 4 | Rules are scoped, not all always-on | AIR-L3 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 5 | No bloated rules (≤500 lines each) | AIR-L4 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 6 | README present | AIR-L5 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:README\.md)$'` | (no output) |
| 7 | Linter configured | AIR-M2 | `rg -n -i --no-heading '(?:ruff\|eslint\|biome\|flake8\|pylint)' -- 'package.json'` | package.json:5:    "lint": "biome check .", |
| 8 | Type checking in place | AIR-M3 | `rg -n -i --no-heading '(?:mypy\|pyright\|tsc\|typecheck)' -- 'package.json'` | package.json:6:    "typecheck": "tsc --noEmit" |
| 9 | Formatter configured | AIR-L6 | `rg -n -i --no-heading '(?:prettier\|biome\|black\|ruff)' -- 'package.json'` | package.json:5:    "lint": "biome check .", |
| 10 | Pre-commit checks installed | AIR-L7 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.pre-commit-config\.yaml\|\.pre-commit-config\.yml))$'` | (no output) |
| 11 | .gitignore present | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 12 | .gitignore covers environment files | AIR-M4 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 13 | License present | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:^(?:LICENSE\|LICENCE)(?:\..*)?$)$'` | (no output) |
| 14 | Dependency lockfile committed | AIR-M5 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:lock\|\.lock$))$'` | (no output) |
| 15 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:SKILL\.md\|skill\.md))$'` | (no output) |
| 16 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)SKILL\.md)$'` | (no output) |
| 17 | Skills, subagents, and hooks are incomplete | AIR-L10 | .github/workflows/ci.yml:6 |       - run: pnpm lint |
| 18 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:SKILL\.md)$'` | (no output) |
| 19 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 20 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 21 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 22 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 23 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 24 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 25 | Skills, subagents, and hooks are incomplete | AIR-L10 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 26 | Agent context file present (AGENTS.md) | strength | AGENTS.md:1 | # Project commands |
| 27 | No legacy .cursorrules file | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.cursorrules)$'` | (no output) |
| 28 | Test runner configured | strength | package.json:3 |   "scripts": { |
| 29 | Test files actually exist | strength | test/greet.test.ts:1 | import { expect, it } from "vitest"; |
| 30 | CI pipeline configured | strength | .github/workflows/ci.yml:6 |       - run: pnpm lint |
| 31 | CI runs the test suite | strength | .github/workflows/ci.yml:6 |       - run: pnpm lint |
| 32 | CI runs lint / type checks | strength | .github/workflows/ci.yml:6 |       - run: pnpm lint |
| 33 | No unprotected .env files in the tree | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)\.env(?:\.[^/]+)?$)$' \| rg -v '(^\|/)\.env\.(?:example\|sample)$'` | (no output) |
| 34 | MCP configuration free of credentials | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.mcp\.json\|mcp\.json)$)$'` | (no output) |
| 35 | No credential signatures in harness files | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:AGENTS\.md)$'` | AGENTS.md |
