# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.

## Three decisions to make
- Decide whether to address **Agent context file is substantive** now (AIR-M1). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- Decide whether to address **Linter configured** now (AIR-M2). No linter configuration detected.
- Decide whether to address **Type checking in place** now (AIR-M3). No type-checker configuration for detected ecosystem(s): node.

## Top findings
- **Agent context file is substantive** (AIR-M1, Medium; 0.5–1 engineer-days). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 14
- **Linter configured** (AIR-M2, Medium; 0.5–2 engineer-days). No linter configuration detected.
  - Evidence: `rg -n -i --no-heading '(?:ruff|eslint|biome|flake8|pylint)' -- 'package.json'` → package.json:5:    "lint": "biome check .",
- **Type checking in place** (AIR-M3, Medium; 0.5–2 engineer-days). No type-checker configuration for detected ecosystem(s): node.
  - Evidence: `rg -n -i --no-heading '(?:mypy|pyright|tsc|typecheck)' -- 'package.json'` → package.json:6:    "typecheck": "tsc --noEmit"
- **.gitignore covers environment files** (AIR-M4, Medium; 0.5–1 engineer-days). No .gitignore to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.gitignore)$'` → (no output)
- **Dependency lockfile committed** (AIR-M5, Medium; 0.5–1 engineer-days). Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:lock|\.lock$))$'` → (no output)

## What's in good shape
- **Agent context file present (AGENTS.md)**
  - Evidence: `AGENTS.md:1` — # Project commands
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **Test runner configured**
  - Evidence: `package.json:3` —   "scripts": {
- **Test files actually exist**
  - Evidence: `test/greet.test.ts:1` — import { expect, it } from "vitest";
- **CI pipeline configured**
  - Evidence: `.github/workflows/ci.yml:6` —       - run: pnpm lint

## Suggested work order
- **Agent context file is substantive**
  - AIR-M1 (Medium; 0.5–1 engineer-days): AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- **Linter configured**
  - AIR-M2 (Medium; 0.5–2 engineer-days): No linter configuration detected.
- **Type checking in place**
  - AIR-M3 (Medium; 0.5–2 engineer-days): No type-checker configuration for detected ecosystem(s): node.
- **.gitignore covers environment files**
  - AIR-M4 (Medium; 0.5–1 engineer-days): No .gitignore to inspect.
- **Dependency lockfile committed**
  - AIR-M5 (Medium; 0.5–1 engineer-days): Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Skills, subagents, and hooks are incomplete**
  - AIR-L10 (Low; 0–1 engineer-days): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days): No rules found to validate.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days): No rules found.
- **README present**
  - AIR-L5 (Low; 0–0.5 engineer-days): No README.md at repository root.
- **Formatter configured**
  - AIR-L6 (Low; 0–0.5 engineer-days): No formatter configuration detected.
- **Pre-commit checks installed**
  - AIR-L7 (Low; 0–0.5 engineer-days): No pre-commit hook tooling detected.
- **.gitignore present**
  - AIR-L8 (Low; 0–0.5 engineer-days): No .gitignore at repository root.
- **License present**
  - AIR-L9 (Low; 0–0.5 engineer-days): No LICENSE file at repository root.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each)
- AIR-L5 (0–0.5 engineer-days): README present
- AIR-L6 (0–0.5 engineer-days): Formatter configured
- AIR-L7 (0–0.5 engineer-days): Pre-commit checks installed
- AIR-L8 (0–0.5 engineer-days): .gitignore present
- AIR-L9 (0–0.5 engineer-days): License present

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `6f5f4558ee9ec14e60a465f6f374c09d86012f9f`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
