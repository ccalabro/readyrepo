# Not ready

The scan found 1 Critical issue that should be addressed before relying on coding agents.

## Three decisions to make

- Decide whether to address **No unprotected .env files in the tree** now (AIR-C1). Unignored env file(s): .env, frontend/.env.
- Decide whether to address **Agent context file present (AGENTS.md)** now (AIR-M1). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- Decide whether to address **Agent context file is substantive** now (AIR-M2). No agent context file to evaluate.

## Top findings

- **No unprotected .env files in the tree** (AIR-C1, Critical; 0.5–1 engineer-days). Unignored env file(s): .env, frontend/.env.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.env|frontend/\.env)$'` → .env
    frontend/.env
- **Agent context file present (AGENTS.md)** (AIR-M1, Medium; 0.5–1 engineer-days). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Agent context file is substantive** (AIR-M2, Medium; 0.5–1 engineer-days). No agent context file to evaluate.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **CI runs lint / type checks** (AIR-M3, Medium; 0.5–2 engineer-days). CI configuration does not appear to run lint or type checks.
  - Evidence: `rg -n -i --no-heading '(?:ruff|eslint|biome|mypy|tsc|pyright|lint|typecheck)' -- '.github/workflows/add-to-project.yml' '.github/workflows/bump-pre-commit-hooks.yml' '.github/workflows/create-draft-release.yml' '.github/workflows/deploy-docker-compose.yml' '.github/workflows/deploy.yml' '.github/workflows/detect-conflicts.yml' '.github/workflows/guard-dependencies.yml' '.github/workflows/issue-manager.yml' '.github/workflows/playwright.yml' '.github/workflows/pre-commit.yml' '.github/workflows/prepare-release.yml' '.github/workflows/smokeshow.yml' '.github/workflows/test-backend.yml' '.github/workflows/test-docker-compose.yml' '.github/workflows/zizmor.yml'` → (no output)
- **.gitignore covers environment files** (AIR-M4, Medium; 0.5–1 engineer-days). .gitignore has no .env pattern.
  - Evidence: `rg -n -i --no-heading '\.env' -- '.env' '.gitignore'` → (no output)

## What's in good shape

- **README present**
  - Evidence: `README.md:3` — [![Test Docker Compose](../../actions/workflows/test-docker-compose.yml/badge.svg)](../../actions/workflows/test-docker-
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **At least one agent skill defined**
  - Evidence: `.agents/skills/library-skills/SKILL.md:2` — name: library-skills
- **Skills declare name and description**
  - Evidence: `.agents/skills/library-skills/SKILL.md:2` — name: library-skills
- **Skill descriptions are trigger-worthy**
  - Evidence: `.agents/skills/library-skills/SKILL.md:2` — name: library-skills

## 30/60/90 days

- **Days 1–30:** address Critical and High findings: `AIR-C1` (0.5–1 engineer-days).
- **Days 31–60:** address Medium findings: `AIR-M1` (0.5–1 engineer-days), `AIR-M2` (0.5–1 engineer-days), `AIR-M3` (0.5–2 engineer-days), `AIR-M4` (0.5–1 engineer-days), `AIR-M5` (0.5–2 engineer-days).
- **Days 61–90:** address Low findings and keep agent instructions current: `AIR-L1` (0–0.5 engineer-days), `AIR-L2` (0–0.5 engineer-days), `AIR-L3` (0–0.5 engineer-days), `AIR-L4` (0–0.5 engineer-days), `AIR-L5` (0–1 engineer-days), `AIR-L6` (0–0.5 engineer-days).

## What this scan can't see

- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `f4bcfaba7c85be3c6332cc74a20819f586dcdbc6`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 1.

Scanner results are leads; re-run the commands in findings.json to check them.
