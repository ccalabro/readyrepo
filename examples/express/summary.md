# Ready for coding agents

The scan found no Critical or High issues; review the remaining leads before relying on agents.

## Three decisions to make
- Decide whether to address **No root agent context file found** now (AIR-M1). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- Decide whether to address **Agent context file is substantive** now (AIR-M2). No agent context file to evaluate.
- Decide whether to address **Type checking in place** now (AIR-M3). No type-checker configuration for detected ecosystem(s): node.

## Top findings
- **No root agent context file found** (AIR-M1, Medium; 0.5–1 engineer-days). No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Agent context file is substantive** (AIR-M2, Medium; 0.5–1 engineer-days). No agent context file to evaluate.
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:AGENTS\.md)$'` → (no output)
- **Type checking in place** (AIR-M3, Medium; 0.5–2 engineer-days). No type-checker configuration for detected ecosystem(s): node.
  - Evidence: `rg -n -i --no-heading '(?:mypy|pyright|tsc|typecheck)' -- 'package.json'` → (no output)
- **.gitignore covers environment files** (AIR-M4, Medium; 0.5–1 engineer-days). .gitignore has no .env pattern.
  - Evidence: `rg -n -i --no-heading '\.env' -- '.gitignore'` → (no output)
- **Dependency lockfile committed** (AIR-M5, Medium; 0.5–1 engineer-days). Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:(?:lock|\.lock$))$'` → (no output)

## What's in good shape
- **No legacy .cursorrules file**
  - Evidence: `rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\.cursorrules)$'` → (no output)
- **Test runner configured**
  - Evidence: `package.json:3` —   "description": "Fast, unopinionated, minimalist web framework",
- **Linter configured**
  - Evidence: `.eslintrc.yml:2` — env:
- **Test files actually exist**
  - Evidence: `test/Route.js:17` —     this.timeout(5000) // long-running test
- **CI pipeline configured**
  - Evidence: `.github/workflows/ci.yml:1` — name: ci

## Suggested work order
- **No root agent context file found**
  - AIR-M1 (Medium; 0.5–1 engineer-days): No AGENTS.md, CLAUDE.md, or GEMINI.md at repository root, and no .claude/CLAUDE.md or .claude/AGENTS.md project instructions.
- **Agent context file is substantive**
  - AIR-M2 (Medium; 0.5–1 engineer-days): No agent context file to evaluate.
- **Type checking in place**
  - AIR-M3 (Medium; 0.5–2 engineer-days): No type-checker configuration for detected ecosystem(s): node.
- **.gitignore covers environment files**
  - AIR-M4 (Medium; 0.5–1 engineer-days): .gitignore has no .env pattern.
- **Dependency lockfile committed**
  - AIR-M5 (Medium; 0.5–1 engineer-days): Manifest present but no lockfile (expected one of: package-lock.json, pnpm-lock.yaml, yarn.lock, bun.lockb, bun.lock).
- **A complete verification sequence is not discoverable**
  - AIR-M6 (Medium; 0.5–2 engineer-days): A test, lint, and type-check command could not all be found in the project manifests.
- **Scoped rules in use**
  - AIR-L1 (Low; 0–0.5 engineer-days): No scoped rule files found (.cursor/rules, .windsurf/rules, .clinerules, .continue/rules, .github/instructions, .agents/rules, .claude/rules, nested AGENTS.md/CLAUDE.md, …).
- **Rules have valid frontmatter**
  - AIR-L2 (Low; 0–0.5 engineer-days): No rules found to validate.
- **Rules are scoped, not all always-on**
  - AIR-L3 (Low; 0–0.5 engineer-days): No rules found.
- **No bloated rules (≤500 lines each)**
  - AIR-L4 (Low; 0–0.5 engineer-days): No rules found.
- **Formatter configured**
  - AIR-L6 (Low; 0–0.5 engineer-days): No formatter configuration detected.
- **Pre-commit checks installed**
  - AIR-L7 (Low; 0–0.5 engineer-days): No pre-commit hook tooling detected.
- **Skills, subagents, and hooks are incomplete**
  - AIR-L8 (Low; 0–1 engineer-days): At least one agent skill defined; Skills declare name and description; Explicit workflows/commands defined; Skill descriptions are trigger-worthy; Custom subagent defined; Subagents declare name and description; Hooks configuration present and valid JSON; Hook events and handlers are structurally valid; Gate hook guards risky operations; Feedback hook observes agent output; Hook scripts exist in the repository are missing or incomplete.

## Quick wins
- AIR-L1 (0–0.5 engineer-days): Scoped rules in use
- AIR-L2 (0–0.5 engineer-days): Rules have valid frontmatter
- AIR-L3 (0–0.5 engineer-days): Rules are scoped, not all always-on
- AIR-L4 (0–0.5 engineer-days): No bloated rules (≤500 lines each)
- AIR-L6 (0–0.5 engineer-days): Formatter configured
- AIR-L7 (0–0.5 engineer-days): Pre-commit checks installed

## What this scan can't see
- Whether agents produce correct changes on real tasks
- Review culture for agent-written pull requests
- Which data may go to which AI provider
- Runtime behavior and production reliability
- Harness checks not applicable: HYG-08

Commit: `1c6f1b0fe4000977b9a7b4f34097e4d527dd9824`
readyrepo 0.1.0; harness-score 1.8.3; mappingVersion 2.

Scanner results are leads; re-run the commands in findings.json to check them.
