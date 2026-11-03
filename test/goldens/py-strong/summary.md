# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.

## Three decisions to make
- Decide whether to address **Agent context file is substantive** now (AIR-M1). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- Decide whether to address **.gitignore covers environment files** now (AIR-M2). No .gitignore to inspect.
- Decide whether to address **Scoped rules in use** now (AIR-L1). No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).

## Top findings
- **Agent context file is substantive** (AIR-M1, Medium; 0.5–1 engineer-days). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 14
- **.gitignore covers environment files** (AIR-M2, Medium; 0.5–1 engineer-days). No .gitignore to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.gitignore)$'` → (no output)
- **Scoped rules in use** (AIR-L1, Low; 0–0.5 engineer-days). No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
  - Evidence: `AGENTS.md:1` — # Project commands
- **Rules have valid frontmatter** (AIR-L2, Low; 0–0.5 engineer-days). No rules found to validate.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:(?:\.cursor/rules|\.windsurf/rules|\.continue/rules|\.github/instructions|\.agents/rules|\.claude/rules)/[^/]+\.(?:mdc|md)|\.clinerules))$'` → (no output)
- **Rules are scoped, not all always-on** (AIR-L3, Low; 0–0.5 engineer-days). No rules found.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:(?:\.cursor/rules|\.windsurf/rules|\.continue/rules|\.github/instructions|\.agents/rules|\.claude/rules)/[^/]+\.(?:mdc|md)|\.clinerules))$'` → (no output)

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
- **Agent context file is substantive**
  - AIR-M1 (Medium; 0.5–1 engineer-days): AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- **.gitignore covers environment files**
  - AIR-M2 (Medium; 0.5–1 engineer-days): No .gitignore to inspect.
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days): No rules found to validate.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days): No rules found.
- **README present**
  - AIR-L5 (Low; 0–0.5 engineer-days): No README.md at repository root.
- **Pre-commit checks installed**
  - AIR-L6 (Low; 0–0.5 engineer-days): No pre-commit hook tooling detected.
- **.gitignore present**
  - AIR-L7 (Low; 0–0.5 engineer-days): No .gitignore at repository root.
- **License present**
  - AIR-L8 (Low; 0–0.5 engineer-days): No LICENSE file at repository root.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L9 (Low; 0–1 engineer-days): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each)
- AIR-L5 (0–0.5 engineer-days): README present
- AIR-L6 (0–0.5 engineer-days): Pre-commit checks installed
- AIR-L7 (0–0.5 engineer-days): .gitignore present
- AIR-L8 (0–0.5 engineer-days): License present

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `19e3a65a53f971861b7e92ab686b4293fbdefa85`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
