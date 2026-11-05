<!-- Drafted by readyrepo v0.1.0 on 2026-11-02. Review and edit before committing. -->
# Onboarding

Audience: new engineer or coding agent joining this repository.

## How to use this guide
Start with the verified setup commands, then follow the short reading path. Suggested fixes are scanner findings, not the orientation path; verify each step against the current repository state.

## Setup commands
- `pnpm install`
- `pnpm test`

## Reading path
1. `README.md` — Start with the project overview.
2. `package.json` — Review the available scripts.
3. `src/index.ts` — Find the entry point.
4. `src/greet.ts` — Read the small implementation.
5. `test/greet.test.ts` — See the test style.
6. `AGENTS.md` — Read repository guidance.

## Architecture map
Grouped by architectural layer. Arrows summarize resolved local imports. HTTP API arrows are heuristics, not verified runtime calls. Counts are distinct module links.

```mermaid
flowchart LR
  l0["Application core (core)"]
  l1["Other modules (greet, index)"]
  l1 -->|1 import links| l0
```

## Suggested fixes
- Keep the agent instructions focused. (AIR-M1)

## Who to ask
[Human: add the repository owner or team contact.]
