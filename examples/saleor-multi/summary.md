# Ready for coding agents

No Critical or High issues were found in the repositories that were scanned.

## Repositories

| Repo | Role | Commit         | harness-score result | Critical | High | Medium | Low | Headline |
| ---- | ---- | -------------- | -------------------- | -------: | ---: | -----: | --: | -------- |
| api  | api  | `dfbf13948fa0` | L3 Sensing           |        0 |    0 |      2 |   3 | Ready    |
| web  | web  | `9dc500a81983` | L4 Self-correcting   |        0 |    0 |      5 |   3 | Ready    |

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

## 30/60/90 days

- **Days 1–30:** Critical and High: None from this scan.
- **Days 31–60:** Medium: `AIR-M1` (0.5–2 days), `AIR-M2` (0.5–2 days), `AIR-M1` (0.5–1 days), `AIR-M2` (0.5–2 days), `AIR-M3` (0.5–2 days), `AIR-M4` (0.5–2 days), `AIR-M5` (0.5–2 days).
- **Days 61–90:** Low findings and agent-file upkeep: `AIR-L1` (0–1 days), `AIR-L2` (0–0.5 days), `AIR-L3` (0–0.5 days), `AIR-L1` (0–0.5 days), `AIR-L2` (0–1 days), `AIR-L3` (0–0.5 days), `AIX-L1` (0–1 days).

## What this scan can't see

- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 1.

Scanner results are leads; re-run the commands in findings.json to check them.
