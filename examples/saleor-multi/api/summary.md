# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.

## Three decisions to make
- Decide whether to address **Agent instructions mention a command that is not defined** now (AIR-M1). AGENTS.md names `@pytest.fixture`, but no matching script or project target was found.
- Decide whether to address **Agent instructions mention a command that is not defined** now (AIR-M2). AGENTS.md names `@pytest.mark.parametrize`, but no matching script or project target was found.
- Decide whether to address **Skills, subagents, and hooks are incomplete** now (AIR-L1). Explicit workflows/commands defined; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.

## Top findings
- **Agent instructions mention a command that is not defined** (AIR-M1, Medium; 0.5–2 engineer-days). AGENTS.md names `@pytest.fixture`, but no matching script or project target was found.
  - Evidence: `AGENTS.md:120` — - Prefer using fixtures over mocking. Fixtures are usually within directory "tests/fixtures" and are functions decorated
- **Agent instructions mention a command that is not defined** (AIR-M2, Medium; 0.5–2 engineer-days). AGENTS.md names `@pytest.mark.parametrize`, but no matching script or project target was found.
  - Evidence: `AGENTS.md:133` — - Use `@pytest.mark.parametrize` for variations of the same scenario instead of copy/pasting near-identical test bodies.
- **Skills, subagents, and hooks are incomplete** (AIR-L1, Low; 0–1 engineer-days). Explicit workflows/commands defined; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
  - Evidence: `.github/workflows/bump-dependencies.yml:1` — name: Bump dependencies
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.cursor|\.claude|\.opencode|plugin)/agents/.*\.md)$'` → (no output)
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.cursor|\.claude|\.opencode|plugin)/agents/.*\.md)$'` → (no output)
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.vscode/settings\.json)$'` → .vscode/settings.json
- **Agent instruction file is longer than the recommended limit** (AIR-L2, Low; 0–0.5 engineer-days). AGENTS.md has 663 lines and 30916 bytes; keep each agent instruction file at or below 150 lines and 32 KiB.
  - Evidence: `AGENTS.md:151`
- **CLAUDE.md does not import the shared agent instructions** (AIR-L3, Low; 0–0.5 engineer-days). Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.
  - Evidence: `rg -n -F -- '@AGENTS.md' CLAUDE.md` → (no output)

## What's in good shape
- **Agent context file present (AGENTS.md)**
  - Evidence: `AGENTS.md:31` — what a dev environment has. Never read it directly to identify the current site, and never assume
- **Agent context file is substantive**
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 663
- **Scoped rules in use**
  - Evidence: `AGENTS.md:31` — what a dev environment has. Never read it directly to identify the current site, and never assume
- **Rules have valid frontmatter**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:(?:\.cursor/rules|\.windsurf/rules|\.continue/rules|\.github/instructions|\.agents/rules|\.claude/rules)/[^/]+\.(?:mdc|md)|\.clinerules))$'` → (no output)
- **Rules are scoped, not all always-on**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:(?:\.cursor/rules|\.windsurf/rules|\.continue/rules|\.github/instructions|\.agents/rules|\.claude/rules)/[^/]+\.(?:mdc|md)|\.clinerules))$'` → (no output)

## Suggested work order
- **Align agent instructions with available commands**
  - AIR-M1 (Medium; 0.5–2 engineer-days): AGENTS.md names `@pytest.fixture`, but no matching script or project target was found.
  - AIR-M2 (Medium; 0.5–2 engineer-days): AGENTS.md names `@pytest.mark.parametrize`, but no matching script or project target was found.
  - These estimates overlap; do not add them together.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L1 (Low; 0–1 engineer-days): Explicit workflows/commands defined; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Agent instruction file is longer than the recommended limit**
  - AIR-L2 (Low; 0–0.5 engineer-days): AGENTS.md has 663 lines and 30916 bytes; keep each agent instruction file at or below 150 lines and 32 KiB.
- **CLAUDE.md does not import the shared agent instructions**
  - AIR-L3 (Low; 0–0.5 engineer-days): Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.

## Quick wins
- AIR-L2 (0–0.5 engineer-days): Agent instruction file is longer than the recommended limit
- AIR-L3 (0–0.5 engineer-days): CLAUDE.md does not import the shared agent instructions

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `dfbf13948fa0f71094555fcbbbe4ceccf9ce4eff`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
