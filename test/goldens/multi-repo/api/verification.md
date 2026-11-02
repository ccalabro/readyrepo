Repository: py-strong
Commit: 19e3a65a53f971861b7e92ab686b4293fbdefa85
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
| 7 | Pre-commit checks installed | AIR-L6 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.pre-commit-config\.yaml\|\.pre-commit-config\.yml))$'` | (no output) |
| 8 | .gitignore present | AIR-L7 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 9 | .gitignore covers environment files | AIR-M2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 10 | License present | AIR-L8 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:^(?:LICENSE\|LICENCE)(?:\..*)?$)$'` | (no output) |
| 11 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:SKILL\.md\|skill\.md))$'` | (no output) |
| 12 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)SKILL\.md)$'` | (no output) |
| 13 | Skills, subagents, and hooks are incomplete | AIR-L9 | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 14 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:SKILL\.md)$'` | (no output) |
| 15 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 16 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 17 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 18 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 19 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 20 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 21 | Skills, subagents, and hooks are incomplete | AIR-L9 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 22 | Agent context file present (AGENTS.md) | strength | AGENTS.md:1 | # Project commands |
| 23 | No legacy .cursorrules file | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.cursorrules)$'` | (no output) |
| 24 | Test runner configured | strength | pyproject.toml:6 | [tool.ruff] |
| 25 | Linter configured | strength | pyproject.toml:6 | [tool.ruff] |
| 26 | Type checking in place | strength | pyproject.toml:6 | [tool.ruff] |
| 27 | Formatter configured | strength | pyproject.toml:6 | [tool.ruff] |
| 28 | Test files actually exist | strength | tests/test_example.py:4 | def test_greet() -> None: |
| 29 | CI pipeline configured | strength | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 30 | CI runs the test suite | strength | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 31 | CI runs lint / type checks | strength | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 32 | No unprotected .env files in the tree | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)\.env(?:\.[^/]+)?$)$' \| rg -v '(^\|/)\.env\.(?:example\|sample)$'` | (no output) |
| 33 | MCP configuration free of credentials | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.mcp\.json\|mcp\.json)$)$'` | (no output) |
| 34 | No credential signatures in harness files | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:AGENTS\.md)$'` | AGENTS.md |
| 35 | Dependency lockfile committed | strength | uv.lock:1 | version = 1 |
