Repository: py-strong
Commit: 19e3a65a53f971861b7e92ab686b4293fbdefa85
Shallow: no
Versions: readyrepo 0.1.2; harness-score 1.8.3
Run commands from the repo root.

| # | Claim | Where | Status | Command / file | Result |
|---|---|---|---|---|---|
| 1 | Agent context file is substantive | AIR-M1 | unverified | `rg --count --no-messages '^' 'AGENTS.md'` | 14 |
| 2 | No scoped rule files found | AIR-L1 | unverified | AGENTS.md:1 | # Project commands |
| 3 | Scoped rule frontmatter is invalid or missing | AIR-L2 | not-applicable | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 4 | Scoped rule frontmatter is invalid or missing assessment | AIR-L2 | not-applicable | `rg --no-messages --files --hidden -g '!.git/**' \| rg '^(?:\.cursor/rules/.*\.mdc\|\.windsurf/rules/.*\.md\|\.continue/rules/.*\.md\|\.github/instructions/.*\.md\|\.agents/rules/.*\.md\|\.claude/rules/.*\.md\|\.clinerules)$'` | (no output) |
| 5 | Scoped rule frontmatter is invalid or missing assessment reason | AIR-L2 | not-applicable | assessment | No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply. |
| 6 | Scoped rules are always-on | AIR-L3 | not-applicable | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 7 | Scoped rules are always-on assessment | AIR-L3 | not-applicable | `rg --no-messages --files --hidden -g '!.git/**' \| rg '^(?:\.cursor/rules/.*\.mdc\|\.windsurf/rules/.*\.md\|\.continue/rules/.*\.md\|\.github/instructions/.*\.md\|\.agents/rules/.*\.md\|\.claude/rules/.*\.md\|\.clinerules)$'` | (no output) |
| 8 | Scoped rules are always-on assessment reason | AIR-L3 | not-applicable | assessment | No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply. |
| 9 | Scoped rule files exceed the size limit | AIR-L4 | not-applicable | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 10 | Scoped rule files exceed the size limit assessment | AIR-L4 | not-applicable | `rg --no-messages --files --hidden -g '!.git/**' \| rg '^(?:\.cursor/rules/.*\.mdc\|\.windsurf/rules/.*\.md\|\.continue/rules/.*\.md\|\.github/instructions/.*\.md\|\.agents/rules/.*\.md\|\.claude/rules/.*\.md\|\.clinerules)$'` | (no output) |
| 11 | Scoped rule files exceed the size limit assessment reason | AIR-L4 | not-applicable | assessment | No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply. |
| 12 | README present | AIR-L5 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:README\.md)$'` | (no output) |
| 13 | Pre-commit checks installed | AIR-L6 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.pre-commit-config\.yaml\|\.pre-commit-config\.yml))$'` | (no output) |
| 14 | .gitignore present | AIR-L7 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 15 | .gitignore covers environment files | AIR-M2 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.gitignore)$'` | (no output) |
| 16 | No license file found | AIR-L8 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:^(?:LICENSE\|LICENCE)(?:\..*)?$)$'` | (no output) |
| 17 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:SKILL\.md\|skill\.md))$'` | (no output) |
| 18 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)SKILL\.md)$'` | (no output) |
| 19 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 20 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:SKILL\.md)$'` | (no output) |
| 21 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 22 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 23 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 24 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 25 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 26 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 27 | Skills, subagents, and hooks are incomplete | AIR-L9 | unverified | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:hooks\.json\|settings\.json\|config\.json))$'` | (no output) |
| 28 | A single-test command is not discoverable | AIR-L10 | unverified | tests/test_example.py:1 | from src.example import greet |
| 29 | Agent context file present (AGENTS.md) | strength | supported | AGENTS.md:1 | # Project commands |
| 30 | No legacy .cursorrules file | strength | supported | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.cursorrules)$'` | (no output) |
| 31 | Test runner configured | strength | supported | pyproject.toml:6 | [tool.ruff] |
| 32 | Linter configured | strength | supported | pyproject.toml:6 | [tool.ruff] |
| 33 | Type checking in place | strength | supported | pyproject.toml:6 | [tool.ruff] |
| 34 | Formatter configured | strength | supported | pyproject.toml:6 | [tool.ruff] |
| 35 | Test files actually exist | strength | supported | tests/test_example.py:4 | def test_greet() -> None: |
| 36 | CI pipeline configured | strength | supported | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 37 | CI runs the test suite | strength | supported | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 38 | CI runs lint / type checks | strength | supported | .github/workflows/ci.yml:6 |       - run: uv run ruff check . |
| 39 | No unprotected .env files in the tree | strength | supported | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)\.env(?:\.[^/]+)?$)$' \| rg -v '(^\|/)\.env\.(?:example\|sample)$'` | (no output) |
| 40 | MCP configuration free of credentials | strength | supported | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.mcp\.json\|mcp\.json)$)$'` | (no output) |
| 41 | No credential signatures in harness files | strength | supported | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:AGENTS\.md)$'` | AGENTS.md |
| 42 | Dependency lockfile committed | strength | supported | uv.lock:1 | version = 1 |
