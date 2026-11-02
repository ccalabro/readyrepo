<!-- Drafted by readyrepo v0.1.0 on 2026-11-02. Review and edit before committing. -->
# Architecture

A small TypeScript service with a test runner. (`README.md:2`)

## Components

| Component | Path | Responsibility |
|---|---|---|
| Entry point | `src/index.ts` | Exports the service entry point. |

## Module diagram

```mermaid
flowchart TD
  m0["src"]
  m1["src/core"]
  m2["test"]
  m0 --> m1
```

## Main flows

### Run tests
- The test script invokes Vitest. (`package.json:4`)
- The test file exercises the greeting function. (`test/greet.test.ts:1`)

## External services
- None identified from the supplied files.

## What this document doesn't know
- Whether these components behave correctly at runtime or in production.
- Whether the cited flows cover every user or operational path.
