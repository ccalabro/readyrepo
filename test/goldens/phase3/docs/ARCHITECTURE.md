<!-- Drafted by readyrepo v0.1.0 on 2026-11-02. Review and edit before committing. -->
# Architecture

A small TypeScript service with a test runner. (`README.md:2`)

## Components

| Component | Path | Responsibility |
|---|---|---|
| Entry point | `src/index.ts` | Exports the service entry point. |

## System map
Grouped by architectural layer. Arrows summarize resolved local imports. HTTP API arrows are heuristics, not verified runtime calls. Counts are distinct module links.

```mermaid
flowchart LR
  l0["Application core (core)"]
  l1["Other modules (greet, index)"]
  l1 -->|1 import links| l0
```

## Main flows

### Run tests
- The test script invokes Vitest. (`package.json:4`)
- The test file exercises the greeting function. (`test/greet.test.ts:1`)

## External services
- No external service references were detected in the supplied repository files.

## What this document doesn't know
- Whether these components behave correctly at runtime or in production.
- Whether the cited flows cover every user or operational path.
