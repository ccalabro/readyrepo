Repository: saleor-dashboard
Commit: 9dc500a81983ab0d5718c79ba7d7c84caf08acf1
Shallow: yes
Versions: readyrepo 0.1.0; harness-score 1.8.3
Run commands from the repo root.

| # | Claim | Where | Command / file | Result |
|---|---|---|---|---|
| 1 | Formatter configured | AIR-L1 | `rg -n -i --no-heading '(?:prettier\|biome\|black\|ruff)' -- 'package.json'` | (no output) |
| 2 | .gitignore covers environment files | AIR-M1 | `rg -n -i --no-heading '\.env' -- '.gitignore'` | .gitignore:51:!.env.template |
| 3 | Skills, subagents, and hooks are incomplete | AIR-L2 | .claude/skills/saleor-dashboard-github-workflows/SKILL.md:2 | name: saleor-dashboard-github-workflows |
| 4 | Skills, subagents, and hooks are incomplete | AIR-L2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 5 | Skills, subagents, and hooks are incomplete | AIR-L2 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:^\|/)(?:\.cursor\|\.claude\|\.opencode\|plugin)/agents/.*\.md)$'` | (no output) |
| 6 | Agent instructions mention a command that is not defined | AIR-M2 | AGENTS.md:42 | - Put dependency overrides in `pnpm-workspace.yaml` under `overrides`, never in |
| 7 | Agent instructions mention a command that is not defined | AIR-M3 | AGENTS.md:43 |   `package.json` under `pnpm.overrides`. |
| 8 | Agent instructions mention a command that is not defined | AIR-M4 | AGENTS.md:78 |   `pnpm install` for `pnpm-lock.yaml`, and `pnpm run generate` for GraphQL outputs. |
| 9 | A complete verification sequence is not discoverable | AIR-M5 | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:package\.json\|pyproject\.toml\|Makefile\|justfile))$'` | package.json |
| 10 | CLAUDE.md does not import the shared agent instructions | AIR-L3 | `rg -n -F -- '@AGENTS.md' CLAUDE.md` | (no output) |
| 11 | Agent context file present (AGENTS.md) | strength | AGENTS.md:7 | - Import icons directly from `lucide-react`; Macaw icons are deprecated. |
| 12 | Agent context file is substantive | strength | `rg --count --no-messages '^' 'AGENTS.md'` | 105 |
| 13 | Scoped rules in use | strength | .github/instructions/generated-files.instructions.md:1 | --- |
| 14 | Rules have valid frontmatter | strength | .github/instructions/generated-files.instructions.md:1 | --- |
| 15 | Rules are scoped, not all always-on | strength | .github/instructions/generated-files.instructions.md:1 | --- |
| 16 | No bloated rules (≤500 lines each) | strength | .github/instructions/generated-files.instructions.md:1 | --- |
| 17 | README present | strength | README.md:13 |   <a href="https://saleor.io/cloud/talk-to-us?utm_source=github&utm_medium=readme&utm_campaign=repo_dashboard">Talk to a |
| 18 | No legacy .cursorrules file | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.cursorrules)$'` | (no output) |
| 19 | At least one agent skill defined | strength | .claude/skills/pinact/SKILL.md:2 | description: \|- |
| 20 | Skills declare name and description | strength | .claude/plugins/dashboard-playwright/skills/analyze-failures/SKILL.md:3 | description: Analyze Playwright E2E test failure reports from CI. Parses merged blob reports, groups similar errors, and |
| 21 | Skill descriptions are trigger-worthy | strength | .claude/plugins/dashboard-playwright/skills/analyze-failures/SKILL.md:3 | description: Analyze Playwright E2E test failure reports from CI. Parses merged blob reports, groups similar errors, and |
| 22 | Hooks configuration present and valid JSON | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.claude/settings\.json)$'` | .claude/settings.json |
| 23 | Hook events and handlers are structurally valid | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.claude/settings\.json)$'` | .claude/settings.json |
| 24 | Gate hook guards risky operations | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.changeset/config\.json\|\.claude/plugins/dashboard-playwright/hooks/hooks\.json\|\.claude/settings\.json\|e2e/tsconfig\.json\|e2e-legacy/tsconfig\.json\|scripts/tsconfig\.json\|tsconfig\.json)$'` | .changeset/config.json .claude/plugins/dashboard-playwright/hooks/hooks.json .claude/settings.json e2e/tsconfig.json e2e-legacy/tsconfig.json scripts/tsconfig.json tsconfig.json |
| 25 | Feedback hook observes agent output | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.changeset/config\.json\|\.claude/plugins/dashboard-playwright/hooks/hooks\.json\|\.claude/settings\.json\|e2e/tsconfig\.json\|e2e-legacy/tsconfig\.json\|scripts/tsconfig\.json\|tsconfig\.json)$'` | .changeset/config.json .claude/plugins/dashboard-playwright/hooks/hooks.json .claude/settings.json e2e/tsconfig.json e2e-legacy/tsconfig.json scripts/tsconfig.json tsconfig.json |
| 26 | Hook scripts exist in the repository | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.changeset/config\.json\|\.claude/plugins/dashboard-playwright/hooks/hooks\.json\|\.claude/settings\.json\|e2e/tsconfig\.json\|e2e-legacy/tsconfig\.json\|scripts/tsconfig\.json\|tsconfig\.json)$'` | .changeset/config.json .claude/plugins/dashboard-playwright/hooks/hooks.json .claude/settings.json e2e/tsconfig.json e2e-legacy/tsconfig.json scripts/tsconfig.json tsconfig.json |
| 27 | Test runner configured | strength | package.json:5 |     "type": "git", |
| 28 | Linter configured | strength | eslint.config.mjs:2 | // Linting, including React Compiler rules, runs in oxlint (see .oxlintrc.json). |
| 29 | Type checking in place | strength | e2e-legacy/tsconfig.json:1 | { |
| 30 | Test files actually exist | strength | e2e-legacy/tests/appSmokeTests.spec.ts:3 | import { APP_SMOKE_DATA, getAppsForCurrentEnv, resolveAppUrl } from "@data/appSmokeTestData"; |
| 31 | CI pipeline configured | strength | .github/workflows/app-smoke-tests.yml:1 | name: App smoke tests |
| 32 | CI runs the test suite | strength | .github/workflows/app-smoke-tests.yml:1 | name: App smoke tests |
| 33 | CI runs lint / type checks | strength | .github/workflows/app-smoke-tests.yml:1 | name: App smoke tests |
| 34 | Pre-commit checks installed | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:(?:\.pre-commit-config\.yaml\|\.pre-commit-config\.yml))$'` | (no output) |
| 35 | .gitignore present | strength | .gitignore:3 | !.mcp.json |
| 36 | No unprotected .env files in the tree | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.env\.template)$'` | .env.template |
| 37 | MCP configuration free of credentials | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.mcp\.json)$'` | .mcp.json |
| 38 | License present | strength | LICENSE:1 | BSD 3-Clause License |
| 39 | No credential signatures in harness files | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.claude/plugins/dashboard-playwright/hooks/hooks\.json\|\.claude/plugins/dashboard-playwright/skills/analyze-failures/SKILL\.md\|\.claude/settings\.json\|\.claude/skills/pinact/SKILL\.md\|\.claude/skills/saleor-dashboard-detail-pages/SKILL\.md\|\.claude/skills/saleor-dashboard-entity-detail/SKILL\.md\|\.claude/skills/saleor-dashboard-feedback/SKILL\.md\|\.claude/skills/saleor-dashboard-github-workflows/SKILL\.md\|\.claude/skills/saleor-dashboard-graphql-batching/SKILL\.md\|\.claude/skills/saleor-dashboard-loading/SKILL\.md\|\.claude/skills/saleor-dashboard-microcopy/SKILL\.md\|\.claude/skills/saleor-dashboard-pr-quality-check/SKILL\.md\|\.claude/skills/saleor-dashboard-security-audit/SKILL\.md\|\.claude/skills/saleor-dashboard-smooth-shadow/SKILL\.md\|\.claude/skills/saleor-dashboard-styles/SKILL\.md\|AGENTS\.md\|src/components/ConditionalFilter/AGENTS\.md\|src/components/ResponsiveTable/AGENTS\.md)$'` | .claude/plugins/dashboard-playwright/hooks/hooks.json .claude/plugins/dashboard-playwright/skills/analyze-failures/SKILL.md .claude/settings.json .claude/skills/pinact/SKILL.md .claude/skills/saleor-dashboard-detail-pages/SKILL.md .claude/skills/saleor-dashboard-entity-detail/SKILL.md .claude/skills |
| 40 | Dependency lockfile committed | strength | pnpm-lock.yaml:26 |   "@vitest/browser": 4.1.8 |
| 41 | MCP config uses env interpolation for credentials | strength | `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' \| rg '^(?:\.mcp\.json)$'` | .mcp.json |
