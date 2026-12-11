# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.
Rejected findings: 3

## Three decisions to make
- Review evidence for **Agent context file is substantive** now (AIR-M1). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- Review evidence for **Linter configured** now (AIR-M2). No linter configuration detected.
- Review evidence for **Type checking in place** now (AIR-M3). No type-checker configuration for detected ecosystem(s): node.

## Top findings
- **Agent context file is substantive** (AIR-M1, Medium; unverified; 0.5–1 engineer-days). AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
  - Evidence: `rg --count --no-messages '^' 'AGENTS.md'` → 14
- **Linter configured** (AIR-M2, Medium; unverified; 0.5–2 engineer-days). No linter configuration detected.
  - Evidence: `rg -n -i --no-heading '(?:ruff|eslint|biome|flake8|pylint)' -- 'package.json'` → package.json:5:    "lint": "biome check .",
- **Type checking in place** (AIR-M3, Medium; unverified; 0.5–2 engineer-days). No type-checker configuration for detected ecosystem(s): node.
  - Evidence: `rg -n -i --no-heading '(?:mypy|pyright|tsc|typecheck)' -- 'package.json'` → package.json:6:    "typecheck": "tsc --noEmit"
- **.gitignore covers environment files** (AIR-M4, Medium; unverified; 0.5–1 engineer-days). No .gitignore to inspect.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.gitignore)$'` → (no output)
- **Dependency lockfile committed** (AIR-M5, Medium; unverified; 0.5–1 engineer-days). Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:lock|\.lock$))$'` → (no output)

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
  - Evidence: `package.json:3` —   "scripts": {
- **Test files actually exist**
  - Evidence: `test/greet.test.ts:1` — import { expect, it } from "vitest";
- **CI pipeline configured**
  - Evidence: `.github/workflows/ci.yml:6` —       - run: pnpm lint

## Suggested work order
- **Review evidence before deciding**
  - AIR-M1 (Medium): Agent context file is substantive. AGENTS.md: 10 non-empty lines, 3 headings (needs ≥20 lines and ≥2 headings).
- **Review evidence before deciding**
  - AIR-M2 (Medium): Linter configured. No linter configuration detected.
- **Review evidence before deciding**
  - AIR-M3 (Medium): Type checking in place. No type-checker configuration for detected ecosystem(s): node.
- **Review evidence before deciding**
  - AIR-M4 (Medium): .gitignore covers environment files. No .gitignore to inspect.
- **Review evidence before deciding**
  - AIR-M5 (Medium): Dependency lockfile committed. Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
- **Review evidence before deciding**
  - AIR-L1 (Low): No scoped rule files found. No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Review evidence before deciding**
  - AIR-L10 (Low): Skills, subagents, and hooks are incomplete. At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.
- **Review evidence before deciding**
  - AIR-L11 (Low): A single-test command is not discoverable. Test files exist, but no documented single-test command was found.
- **Review evidence before deciding**
  - AIR-L5 (Low): README present. No README.md at repository root.
- **Review evidence before deciding**
  - AIR-L6 (Low): Formatter configured. No formatter configuration detected.
- **Review evidence before deciding**
  - AIR-L7 (Low): Pre-commit checks installed. No pre-commit hook tooling detected.
- **Review evidence before deciding**
  - AIR-L8 (Low): .gitignore present. No .gitignore at repository root.
- **Review evidence before deciding**
  - AIR-L9 (Low): No license file found. No LICENSE file at repository root.

## Quick wins
No findings have an estimate of half a day or less.

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `6f5f4558ee9ec14e60a465f6f374c09d86012f9f`
readyrepo 0.1.1; harness-score 1.8.3; mappingVersion 3.

Scanner results are leads; re-run the commands in findings.json to check them.
