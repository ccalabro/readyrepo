# Ready for coding agents

No Critical or High issues were found in the repositories that were scanned.

## Repositories

| Repo | Role | Commit | harness-score result | Critical | High | Medium | Low | Headline |
|---|---|---|---|---:|---:|---:|---:|---|
| api | api | `dfbf13948fa0` | L3 Sensing | 0 | 0 | 2 | 3 | Ready |
| web | web | `9dc500a81983` | L4 Self-correcting | 0 | 0 | 5 | 3 | Ready |

## Cross-repo findings
- **Pinned language versions differ across repositories** (AIX-L1, Low). api uses Node >=20 <22; web uses Node >=24 <25. Evidence: api: `package.json:5`; web: `package.json:246`

## Three decisions for the company
- Decide whether to address **Pinned language versions differ across repositories** for cross-repo now (cross-repo · AIX-L1).
- Decide whether to address **Agent instructions mention a command that is not defined** for api now (api · AIR-M1).
- Decide whether to address **.gitignore covers environment files** for web now (web · AIR-M1).

## Top findings by repository
### api
- [Agent instructions mention a command that is not defined (AIR-M1)](api/summary.md) — `AGENTS.md:120`
- [Agent instructions mention a command that is not defined (AIR-M2)](api/summary.md) — `AGENTS.md:133`
- [Skills, subagents, and hooks are incomplete (AIR-L1)](api/summary.md) — `.github/workflows/bump-dependencies.yml:1`; `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.cursor|\.claude|\.opencode|plugin)/agents/.*\.md)$'` → (no output); `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.cursor|\.claude|\.opencode|plugin)/agents/.*\.md)$'` → (no output); `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json; `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json; `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json; `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json; `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json
### web
- [.gitignore covers environment files (AIR-M1)](web/summary.md) — `rg -n -i --no-heading '\.env' -- '.gitignore'` → .gitignore:51:!.env.template
- [Agent instructions mention a command that is not defined (AIR-M2)](web/summary.md) — `AGENTS.md:42`
- [Agent instructions mention a command that is not defined (AIR-M3)](web/summary.md) — `AGENTS.md:43`

## Suggested work order
- **.gitignore covers environment files**
  - AIR-M1 (Medium; 0.5–1 engineer-days) (web): .gitignore has no .env pattern.
- **A complete verification sequence is not discoverable**
  - AIR-M5 (Medium; 0.5–2 engineer-days) (web): A test, lint, and type-check command could not all be found in the project manifests.
- **Align agent instructions with available commands**
  - AIR-M1 (Medium; 0.5–2 engineer-days) (api): AGENTS.md names `@pytest.fixture`, but no matching script or project target was found.
  - AIR-M2 (Medium; 0.5–2 engineer-days) (api): AGENTS.md names `@pytest.mark.parametrize`, but no matching script or project target was found.
  - These estimates overlap; do not add them together.
- **Align agent instructions with available commands**
  - AIR-M2 (Medium; 0.5–2 engineer-days) (web): AGENTS.md names `pnpm-workspace.yaml`, but no matching script or project target was found.
  - AIR-M3 (Medium; 0.5–2 engineer-days) (web): AGENTS.md names `pnpm.overrides`, but no matching script or project target was found.
  - AIR-M4 (Medium; 0.5–2 engineer-days) (web): AGENTS.md names `pnpm-lock.yaml`, but no matching script or project target was found.
  - These estimates overlap; do not add them together.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L1 (Low; 0–1 engineer-days) (api): Explicit workflows/commands defined; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Formatter configured**
  - AIR-L1 (Low; 0–0.5 engineer-days) (web): No formatter configuration detected.
- **Agent instruction file is longer than the recommended limit**
  - AIR-L2 (Low; 0–0.5 engineer-days) (api): AGENTS.md has 663 lines and 30916 bytes; keep each agent instruction file at or below 150 lines and 32 KiB.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L2 (Low; 0–1 engineer-days) (web): Explicit workflows/commands defined; Custom subagent defined; Subagents declare name and description are missing or incomplete.
- **CLAUDE.md does not import the shared agent instructions**
  - AIR-L3 (Low; 0–0.5 engineer-days) (api): Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.
- **CLAUDE.md does not import the shared agent instructions**
  - AIR-L3 (Low; 0–0.5 engineer-days) (web): Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.
- **Pinned language versions differ across repositories**
  - AIX-L1 (Low; 0–1 engineer-days) (cross-repo): api uses Node >=20 <22; web uses Node >=24 <25.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Formatter configured (web)
- AIR-L2 (0–0.5 engineer-days): Agent instruction file is longer than the recommended limit (api)
- AIR-L3 (0–0.5 engineer-days): CLAUDE.md does not import the shared agent instructions (api)
- AIR-L3 (0–0.5 engineer-days): CLAUDE.md does not import the shared agent instructions (web)

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
