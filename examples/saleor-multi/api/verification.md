Repository: saleor
Commit: dfbf13948fa0f71094555fcbbbe4ceccf9ce4eff
Shallow: yes
Versions: readyrepo 0.1.0; harness-score 1.8.3
Run commands from the repo root.

| # | Claim | Where | Command / file | Result |
|---|---|---|---|---|
| 1 | Skills, subagents, and hooks are incomplete | AIR-L1 | .github/workflows/bump-dependencies.yml:1 | name: Bump dependencies |
| 2 | Skills, subagents, and hooks are incomplete | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 3 | Skills, subagents, and hooks are incomplete | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 4 | Skills, subagents, and hooks are incomplete | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.vscode/settings\.json)$'` | .vscode/settings.json |
| 5 | Skills, subagents, and hooks are incomplete | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.vscode/settings\.json)$'` | .vscode/settings.json |
| 6 | Skills, subagents, and hooks are incomplete | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.vscode/settings\.json)$'` | .vscode/settings.json |
| 7 | Skills, subagents, and hooks are incomplete | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.vscode/settings\.json)$'` | .vscode/settings.json |
| 8 | Skills, subagents, and hooks are incomplete | AIR-L1 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.vscode/settings\.json)$'` | .vscode/settings.json |
| 9 | Agent instructions mention a command that is not defined | AIR-M1 | AGENTS.md:120 | - Prefer using fixtures over mocking. Fixtures are usually within directory "tests/fixtures" and are functions decorated |
| 10 | Agent instructions mention a command that is not defined | AIR-M2 | AGENTS.md:133 | - Use `@pytest.mark.parametrize` for variations of the same scenario instead of copy/pasting near-identical test bodies. |
| 11 | Agent instruction file is longer than the recommended limit | AIR-L2 | AGENTS.md:151 | (line exists) |
| 12 | CLAUDE.md does not import the shared agent instructions | AIR-L3 | `rg -n -F -- '@AGENTS.md' CLAUDE.md` | (no output) |
| 13 | Agent context file present (AGENTS.md) | strength | AGENTS.md:31 | what a dev environment has. Never read it directly to identify the current site, and never assume |
| 14 | Agent context file is substantive | strength | `rg --count --no-messages '^' 'AGENTS.md'` | 663 |
| 15 | Scoped rules in use | strength | AGENTS.md:31 | what a dev environment has. Never read it directly to identify the current site, and never assume |
| 16 | Rules have valid frontmatter | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 17 | Rules are scoped, not all always-on | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 18 | No bloated rules (≤500 lines each) | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:(?:\.cursor/rules\|\.windsurf/rules\|\.continue/rules\|\.github/instructions\|\.agents/rules\|\.claude/rules)/[^/]+\.(?:mdc\|md)\|\.clinerules))$'` | (no output) |
| 19 | README present | strength | README.md:23 |   <a href="https://saleor.io/cloud/talk-to-us?utm_source=github&utm_medium=readme&utm_campaign=repo_saleor">Talk to a hu |
| 20 | No legacy .cursorrules file | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.cursorrules)$'` | (no output) |
| 21 | At least one agent skill defined | strength | .claude/skills/filter-benchmark/SKILL.md:3 | description: Benchmark and performance-test Django ORM filters on large datasets. Use this skill whenever the user wants |
| 22 | Skills declare name and description | strength | .claude/skills/filter-benchmark/SKILL.md:3 | description: Benchmark and performance-test Django ORM filters on large datasets. Use this skill whenever the user wants |
| 23 | Skill descriptions are trigger-worthy | strength | .claude/skills/filter-benchmark/SKILL.md:3 | description: Benchmark and performance-test Django ORM filters on large datasets. Use this skill whenever the user wants |
| 24 | Test runner configured | strength | package.json:9 |     "type": "git", |
| 25 | Linter configured | strength | pyproject.toml:8 | description = "A modular, high performance, headless e-commerce platform built with Python, GraphQL, Django, and React." |
| 26 | Type checking in place | strength | package.json:9 |     "type": "git", |
| 27 | Formatter configured | strength | pyproject.toml:8 | description = "A modular, high performance, headless e-commerce platform built with Python, GraphQL, Django, and React." |
| 28 | Test files actually exist | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:saleor/account/tests/__init__\.py)$'` | saleor/account/tests/__init__.py |
| 29 | CI pipeline configured | strength | .github/workflows/bump-dependencies.yml:1 | name: Bump dependencies |
| 30 | CI runs the test suite | strength | .github/workflows/bump-dependencies.yml:1 | name: Bump dependencies |
| 31 | CI runs lint / type checks | strength | .github/workflows/bump-dependencies.yml:1 | name: Bump dependencies |
| 32 | Pre-commit checks installed | strength | .pre-commit-config.yaml:7 |   - repo: https://github.com/pre-commit/pre-commit-hooks |
| 33 | .gitignore present | strength | .gitignore:5 | !.dockerignore |
| 34 | .gitignore covers environment files | strength | .gitignore:5 | !.dockerignore |
| 35 | No unprotected .env files in the tree | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.env\.example)$'` | .env.example |
| 36 | MCP configuration free of credentials | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.mcp\.json\|mcp\.json)$)$'` | (no output) |
| 37 | License present | strength | LICENSE:1 | BSD 3-Clause License |
| 38 | No credential signatures in harness files | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.claude/skills/filter-benchmark/SKILL\.md\|\.claude/skills/port-changes/SKILL\.md\|\.claude/skills/pytest-runner/SKILL\.md\|\.claude/skills/saleor-commit/SKILL\.md\|\.claude/skills/saleor-django-migration/SKILL\.md\|\.claude/skills/saleor-graphql-api-change/SKILL\.md\|\.claude/skills/saleor-migrations/SKILL\.md\|\.claude/skills/saleor-pr-checklist/SKILL\.md\|\.vscode/settings\.json\|AGENTS\.md\|saleor/graphql/AGENTS\.md)$'` | .claude/skills/filter-benchmark/SKILL.md .claude/skills/port-changes/SKILL.md .claude/skills/pytest-runner/SKILL.md .claude/skills/saleor-commit/SKILL.md .claude/skills/saleor-django-migration/SKILL.md .claude/skills/saleor-graphql-api-change/SKILL.md .claude/skills/saleor-migrations/SKILL.md .claud |
| 39 | Dependency lockfile committed | strength | package-lock.json:10 |       "license": "BSD-3-Clause", |
