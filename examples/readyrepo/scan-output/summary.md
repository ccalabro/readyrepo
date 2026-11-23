# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.
Rejected findings: 0

## Three decisions to make
- Review evidence for **Pre-commit checks installed** now (AIR-L1). No pre-commit hook tooling detected.
- Review evidence for **Skills, subagents, and hooks are incomplete** now (AIR-L2). At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hook events and handlers are structurally valid; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- Review evidence for **A single-test command is not discoverable** now (AIR-L3). Test files exist, but no documented single-test command was found.

## Top findings
- **Pre-commit checks installed** (AIR-L1, Low; unverified; 0–0.5 engineer-days). No pre-commit hook tooling detected.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:\.pre-commit-config\.yaml|\.pre-commit-config\.yml))$'` → (no output)
- **Skills, subagents, and hooks are incomplete** (AIR-L2, Low; unverified; 0–1 engineer-days). At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hook events and handlers are structurally valid; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:SKILL\.md|skill\.md))$'` → (no output)
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)SKILL\.md)$'` → (no output)
  - Evidence: `.github/workflows/ci.yml:1` — name: CI
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:SKILL\.md)$'` → (no output)
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.cursor|\.claude|\.opencode|plugin)/agents/.*\.md)$'` → (no output)
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:^|/)(?:\.cursor|\.claude|\.opencode|plugin)/agents/.*\.md)$'` → (no output)
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:test/fixtures/accuracy/multi-service/\.claude/settings\.json)$'` → test/fixtures/accuracy/multi-service/.claude/settings.json
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:test/fixtures/accuracy/multi-service/\.claude/settings\.json)$'` → test/fixtures/accuracy/multi-service/.claude/settings.json
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:test/fixtures/accuracy/multi-service/\.claude/settings\.json|test/fixtures/accuracy/scope-boundary/\.claude/settings\.json|tsconfig\.json)$'` → test/fixtures/accuracy/multi-service/.claude/settings.json
test/fixtures/accuracy/scope-boundary/.claude/settings.json
tsconfig.json
- **A single-test command is not discoverable** (AIR-L3, Low; unverified; 0–0.5 engineer-days). Test files exist, but no documented single-test command was found.
  - Evidence: `test/accuracy-acceptance.test.ts:1` — import { cp, mkdtemp, rm } from "node:fs/promises";

## Reviewed / dismissed findings
None.

## What's in good shape
- **Agent context file present (AGENTS.md)**
  - Evidence: `AGENTS.md:1` — # Agent instructions
- **Agent context file is substantive**
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 30
- **Scoped rules in use**
  - Evidence: `AGENTS.md:1` — # Agent instructions
- **Rules have valid frontmatter**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:(?:\.cursor/rules|\.windsurf/rules|\.continue/rules|\.github/instructions|\.agents/rules|\.claude/rules)/[^/]+\.(?:mdc|md)|\.clinerules))$'` → (no output)
- **Rules are scoped, not all always-on**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:(?:\.cursor/rules|\.windsurf/rules|\.continue/rules|\.github/instructions|\.agents/rules|\.claude/rules)/[^/]+\.(?:mdc|md)|\.clinerules))$'` → (no output)

## Suggested work order
- **Review evidence before deciding**
  - AIR-L1 (Low): Pre-commit checks installed. No pre-commit hook tooling detected.
- **Review evidence before deciding**
  - AIR-L2 (Low): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hook events and handlers are structurally valid; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Review evidence before deciding**
  - AIR-L3 (Low): A single-test command is not discoverable. Test files exist, but no documented single-test command was found.

## Quick wins
No findings have an estimate of half a day or less.

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `43eb08cf2c4cda95c95637fab4553a66dda17978`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 3.

Scanner results are leads; re-run the commands in findings.json to check them.
