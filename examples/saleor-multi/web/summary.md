# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.

## Three decisions to make
- Decide whether to address **.gitignore covers environment files** now (AIR-M1). .gitignore has no .env pattern.
- Decide whether to address **Agent instructions mention a command that is not defined** now (AIR-M2). AGENTS.md names `pnpm-workspace.yaml`, but no matching script or project target was found.
- Decide whether to address **Agent instructions mention a command that is not defined** now (AIR-M3). AGENTS.md names `pnpm.overrides`, but no matching script or project target was found.

## Top findings
- **.gitignore covers environment files** (AIR-M1, Medium; 0.5–1 engineer-days). .gitignore has no .env pattern.
  - Evidence: `rg -n -i --no-heading '\.env' -- '.gitignore'` → .gitignore:51:!.env.template
- **Agent instructions mention a command that is not defined** (AIR-M2, Medium; 0.5–2 engineer-days). AGENTS.md names `pnpm-workspace.yaml`, but no matching script or project target was found.
  - Evidence: `AGENTS.md:42` — - Put dependency overrides in `pnpm-workspace.yaml` under `overrides`, never in
- **Agent instructions mention a command that is not defined** (AIR-M3, Medium; 0.5–2 engineer-days). AGENTS.md names `pnpm.overrides`, but no matching script or project target was found.
  - Evidence: `AGENTS.md:43` —   `package.json` under `pnpm.overrides`.
- **Agent instructions mention a command that is not defined** (AIR-M4, Medium; 0.5–2 engineer-days). AGENTS.md names `pnpm-lock.yaml`, but no matching script or project target was found.
  - Evidence: `AGENTS.md:78` —   `pnpm install` for `pnpm-lock.yaml`, and `pnpm run generate` for GraphQL outputs.
- **A complete verification sequence is not discoverable** (AIR-M5, Medium; 0.5–2 engineer-days). A test, lint, and type-check command could not all be found in the project manifests.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:package\.json|pyproject\.toml|Makefile|justfile))$'` → package.json

## What's in good shape
- **Agent context file present (AGENTS.md)**
  - Evidence: `AGENTS.md:7` — - Import icons directly from `lucide-react`; Macaw icons are deprecated.
- **Agent context file is substantive**
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 105
- **Scoped rules in use**
  - Evidence: `.github/instructions/generated-files.instructions.md:1` — ---
- **Rules have valid frontmatter**
  - Evidence: `.github/instructions/generated-files.instructions.md:1` — ---
- **Rules are scoped, not all always-on**
  - Evidence: `.github/instructions/generated-files.instructions.md:1` — ---

## Suggested work order
- **Align agent instructions with available commands**
  - AIR-M2 (Medium; 0.5–2 engineer-days): AGENTS.md names `pnpm-workspace.yaml`, but no matching script or project target was found.
  - AIR-M3 (Medium; 0.5–2 engineer-days): AGENTS.md names `pnpm.overrides`, but no matching script or project target was found.
  - AIR-M4 (Medium; 0.5–2 engineer-days): AGENTS.md names `pnpm-lock.yaml`, but no matching script or project target was found.
  - These estimates overlap; do not add them together.
- **.gitignore covers environment files**
  - AIR-M1 (Medium; 0.5–1 engineer-days): .gitignore has no .env pattern.
- **A complete verification sequence is not discoverable**
  - AIR-M5 (Medium; 0.5–2 engineer-days): A test, lint, and type-check command could not all be found in the project manifests.
- **Formatter configured**
  - AIR-L1 (Low; 0–0.5 engineer-days): No formatter configuration detected.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L2 (Low; 0–1 engineer-days): Explicit workflows/commands defined; Custom subagent defined; Subagents declare name and description are missing or incomplete.
- **CLAUDE.md does not import the shared agent instructions**
  - AIR-L3 (Low; 0–0.5 engineer-days): Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Formatter configured
- AIR-L3 (0–0.5 engineer-days): CLAUDE.md does not import the shared agent instructions

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability

Commit: `9dc500a81983ab0d5718c79ba7d7c84caf08acf1`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
