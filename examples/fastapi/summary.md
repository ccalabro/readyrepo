# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.

## Three decisions to make
- Decide whether to address **No root agent context file found** now (AIR-M1). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- Decide whether to address **Agent context file is substantive** now (AIR-M2). No agent context file to evaluate.
- Decide whether to address **CI runs lint / type checks** now (AIR-M3). CI configuration does not appear to run lint or type checks.

## Top findings
- **No root agent context file found** (AIR-M1, Medium; 0.5–1 engineer-days). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Agent context file is substantive** (AIR-M2, Medium; 0.5–1 engineer-days). No agent context file to evaluate.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **CI runs lint / type checks** (AIR-M3, Medium; 0.5–2 engineer-days). CI configuration does not appear to run lint or type checks.
  - Evidence: `rg -n -i --no-heading '(?:ruff|eslint|biome|mypy|tsc|pyright|lint|typecheck)' -- '.github/workflows/add-to-project.yml' '.github/workflows/build-docs.yml' '.github/workflows/bump-pre-commit-hooks.yml' '.github/workflows/create-draft-release.yml' '.github/workflows/deploy-docs.yml' '.github/workflows/detect-conflicts.yml' '.github/workflows/guard-dependencies.yml' '.github/workflows/issue-manager.yml' '.github/workflows/pre-commit.yml' '.github/workflows/prepare-release.yml' '.github/workflows/publish.yml' '.github/workflows/smokeshow.yml' '.github/workflows/sponsors.yml' '.github/workflows/test-redistribute.yml' '.github/workflows/test.yml' '.github/workflows/topic-repos.yml' '.github/workflows/translate.yml' '.github/workflows/zizmor.yml'` → (no output)
- **.gitignore covers environment files** (AIR-M4, Medium; 0.5–1 engineer-days). .gitignore has no .env pattern.
  - Evidence: `rg -n -i --no-heading '\.env' -- '.gitignore'` → (no output)
- **Scoped rules in use** (AIR-L1, Low; 0–0.5 engineer-days). No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:(?:\.cursor/rules|\.windsurf/rules|\.continue/rules|\.github/instructions|\.agents/rules|\.claude/rules)/[^/]+\.(?:mdc|md)|\.clinerules))$'` → (no output)

## What's in good shape
- **README present**
  - Evidence: `README.md:8` — <a href="https://github.com/fastapi/fastapi/actions?query=workflow%3ATest+event%3Apush+branch%3Amaster">
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **At least one agent skill defined**
  - Evidence: `fastapi/.agents/skills/fastapi/SKILL.md:3` — description: FastAPI best practices and conventions. Use when working with FastAPI APIs, Pydantic models, dependencies,
- **Skills declare name and description**
  - Evidence: `fastapi/.agents/skills/fastapi/SKILL.md:3` — description: FastAPI best practices and conventions. Use when working with FastAPI APIs, Pydantic models, dependencies,
- **Skill descriptions are trigger-worthy**
  - Evidence: `fastapi/.agents/skills/fastapi/SKILL.md:3` — description: FastAPI best practices and conventions. Use when working with FastAPI APIs, Pydantic models, dependencies,

## Suggested work order
- **Set up CI pipeline checks**
  - AIR-M3 (Medium; 0.5–2 engineer-days): CI configuration does not appear to run lint or type checks.
- **No root agent context file found**
  - AIR-M1 (Medium; 0.5–1 engineer-days): No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **Agent context file is substantive**
  - AIR-M2 (Medium; 0.5–1 engineer-days): No agent context file to evaluate.
- **.gitignore covers environment files**
  - AIR-M4 (Medium; 0.5–1 engineer-days): .gitignore has no .env pattern.
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days): No rules found to validate.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days): No rules found.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L5 (Low; 0–1 engineer-days): Explicit workflows/commands defined; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **A setup command is not documented**
  - AIR-L6 (Low; 0–0.5 engineer-days): No common dependency-install or setup command was found in the README, agent instructions or project manifests.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each)
- AIR-L6 (0–0.5 engineer-days): A setup command is not documented

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `79cab5bed28b24d92c185d236feb33f5783dfeb3`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
