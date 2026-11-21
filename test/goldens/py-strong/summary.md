# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.
Rejected findings: 3

## Three decisions to make
- Review evidence for **Agent context file is substantive** now (AIR-M1). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- Review evidence for **.gitignore covers environment files** now (AIR-M2). No .gitignore to inspect.
- Review evidence for **No scoped rule files found** now (AIR-L1). No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).

## Top findings
- **Agent context file is substantive** (AIR-M1, Medium; unverified; 0.5–1 engineer-days). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 14
- **.gitignore covers environment files** (AIR-M2, Medium; unverified; 0.5–1 engineer-days). No .gitignore to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.gitignore)$'` → (no output)
- **No scoped rule files found** (AIR-L1, Low; unverified; 0–0.5 engineer-days). No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
  - Evidence: `AGENTS.md:1` — # Project commands
- **A single-test command is not discoverable** (AIR-L10, Low; unverified; 0–0.5 engineer-days). Test files exist, but no documented single-test command was found.
  - Evidence: `tests/test_example.py:1` — from src.example import greet
- **README present** (AIR-L5, Low; unverified; 0–0.5 engineer-days). No README.md at repository root.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:README\.md)$'` → (no output)

## Reviewed / dismissed findings
- **Scoped rule frontmatter is invalid or missing** (AIR-L2; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)
- **Scoped rules are always-on** (AIR-L3; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)
- **Scoped rule files exceed the size limit** (AIR-L4; not-applicable). No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.
  - Assessment evidence: `rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\.cursor/rules/.*\.mdc|\.windsurf/rules/.*\.md|\.continue/rules/.*\.md|\.github/instructions/.*\.md|\.agents/rules/.*\.md|\.claude/rules/.*\.md|\.clinerules)$'` → (no output)

## What's in good shape
- **Agent context file present (AGENTS.md)**
  - Evidence: `AGENTS.md:1` — # Project commands
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **Test runner configured**
  - Evidence: `pyproject.toml:6` — [tool.ruff]
- **Linter configured**
  - Evidence: `pyproject.toml:6` — [tool.ruff]
- **Type checking in place**
  - Evidence: `pyproject.toml:6` — [tool.ruff]

## Suggested work order
- **Review evidence before deciding**
  - AIR-M1 (Medium): Agent context file is substantive. AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- **Review evidence before deciding**
  - AIR-M2 (Medium): .gitignore covers environment files. No .gitignore to inspect.
- **Review evidence before deciding**
  - AIR-L1 (Low): No scoped rule files found. No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Review evidence before deciding**
  - AIR-L10 (Low): A single-test command is not discoverable. Test files exist, but no documented single-test command was found.
- **Review evidence before deciding**
  - AIR-L5 (Low): README present. No README.md at repository root.
- **Review evidence before deciding**
  - AIR-L6 (Low): Pre-commit checks installed. No pre-commit hook tooling detected.
- **Review evidence before deciding**
  - AIR-L7 (Low): .gitignore present. No .gitignore at repository root.
- **Review evidence before deciding**
  - AIR-L8 (Low): No license file found. No LICENSE file at repository root.
- **Review evidence before deciding**
  - AIR-L9 (Low): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.

## Quick wins
No findings have an estimate of half a day or less.

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `19e3a65a53f971861b7e92ab686b4293fbdefa85`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 3.

Scanner results are leads; re-run the commands in findings.json to check them.
