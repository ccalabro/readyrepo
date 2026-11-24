# Engineering Plans Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make engineering work plans practical and reproducible, then prepare public-launch materials.

**Architecture:** Add an engineering plan contract beside the existing roadmap contract. Reuse bounded context selection, provider consent, citation checking, and assessment gates; add a saved-input loader that bypasses scanning.

**Tech Stack:** TypeScript, Zod, Commander, Vercel AI SDK, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-23-engineering-plan-design.md`

## Global Constraints

- Targets remain read-only; execute no target code.
- Keep provider calls in the AI layer and use mock responses in tests.
- Do not publish, post, change visibility, tag, or commit without a user request.
- Keep the existing roadmap through `--style roadmap`; engineering is the CLI default.

## Review Focus

- Saved scan commit/name/dirty mismatches must fail before provider creation or output.
- Dropped prerequisites must not leave apparently executable dependent tasks.
- Validation commands must match command, cwd, and source provenance.
- Both delivery styles must fit the existing final-prompt character budget.
- Empty plans, rejected findings, unknown IDs and cyclic dependencies need explicit behavior.

## Tasks

- [x] Add failing unit tests in `test/engineering-plan.test.ts` for schema, command validation, ordering, dependency rejection/cascading drops, renderer and agent prompt. Implement `src/llm/engineeringPlan.ts` and `src/render/engineeringPlan.ts`, reusing assessment gates from `src/llm/plan.ts`. Run focused tests.
- [x] Add failing CLI tests in `test/phase5-plan.test.ts` for engineering API output, saved report reuse without scanner invocation, stale/dirty/malformed reports and both dry-run modes. Implement `src/llm/planInput.ts` and extend `src/cli.ts` with `--style` and `--from`; retain explicit roadmap tests. Run focused tests.
- [x] Update public usage documentation and changelog. Research promotion channel rules and prepare a personal launch plan outside this repository with a release sequence, reusable posts, outreach, feedback collection and measures.
- [x] Run lint, typecheck, tests, build, self-scan and a clean packed-consumer smoke test. Review generated files, secret-pattern results and absolute target paths. Record verification here.

## Execution notes

The user approved this scope and asked for implementation in this session. Continue inline without another approval checkpoint. No commit or release is requested.

## Verification

- 326 tests in 44 files passed; lint, typecheck and build passed. New regressions were observed failing before implementation.
- Required self-scan passed: 0 Critical, 0 High, 0 Medium, 3 Low. Three generated scanner artifacts contained no absolute target paths.
- Packed consumer smoke passed for installed help, scan, engineering agent generation, API preview, and explicit roadmap generation. Dirty saved-scan reuse was rejected and API preview created no output. Results are outside the repository at `/tmp/readyrepo-engineering-release-5gjtkjzf/smoke-result.json`.
- Changed-file checks found no credential-pattern matches or private sample repository references. No live providers, publishing, posting, visibility changes, tags or commits were used.
- A reviewer found no confirmed important bugs in supplied implementation excerpts; its filesystem tools failed, so it could not independently inspect files or execute checks. Root verification above used the actual checkout.
- Existing video media is retained; its older roadmap segment is explicitly identified in media documentation and the launch preparation checklist.
