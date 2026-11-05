# Effort-aware summary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace fixed 30/60/90 calendar buckets with an effort-aware suggested work order in single- and multi-repository summaries.

**Architecture:** Add a small shared renderer that receives findings with optional repository labels, groups related CI and repeated READY-01 checks, and formats individual estimates without summing overlapping work. Both summary renderers will call it; finding data and severity mapping remain unchanged.

**Tech Stack:** TypeScript, Vitest, Biome.

**Spec:** `docs/superpowers/specs/2026-11-03-effort-aware-summary-design.md`

## Global Constraints

- Keep TypeScript strict and ESM imports explicit with `.js` extensions.
- Preserve scanner findings, IDs, severity, schema, and per-finding effort ranges.
- Do not imply calendar timing without team capacity or deadlines.
- Keep generated example output reproducible and do not run target code.

## Review Focus

- Quick wins are based on the estimate ceiling (≤0.5 engineer-days), not severity alone; test both one matching and one non-matching estimate.
- Group CI findings only within the same repository; test that findings from different repos stay separate.
- Group only the approved CI check IDs and repeated READY-01 checks; test unrelated same-severity checks remain independent.
- Preserve each grouped finding's ID, severity, and individual estimate; test displayed member estimates and the no-summing note.
- Empty and contested-only inputs must produce useful empty-state text and must not resurrect contested findings in the plan.

---

### Task 1: Shared effort-aware action plan

**Files:**
- Create: `src/render/actionPlan.ts`
- Modify: `src/render/summary.ts`
- Modify: `src/render/combinedSummary.ts`
- Test: `test/phase2-summary.test.ts`
- Test: `test/phase2-cross-render.test.ts`
- Modify: `README.md`
- Update generated summaries: `examples/**/summary.md`
- Update golden summaries: `test/goldens/**/summary.md`

**Interfaces:**
- Produces: `renderActionPlan(items: Array<{ finding: Finding | CrossRepoFinding; repo?: string }>): string[]`
- CI group IDs: `CI-01`, `CI-02`, `CI-03`; group by repo scope.
- Duplicate command group ID: `READY-01`; group by repo scope.
- Quick-win condition: `finding.days?.high <= 0.5`.

- [ ] **Step 1: Add failing unit tests** for the single-repo summary: no calendar horizons, CI findings appear under one work item with individual estimates and a no-summing note, quick wins are identified by effort ceiling, and unrelated findings remain independent.
- [ ] **Step 2: Run `corepack pnpm vitest run test/phase2-summary.test.ts`** and confirm the new assertions fail against the current fixed buckets.
- [ ] **Step 3: Add failing combined-summary tests** for same-repo CI grouping, cross-repo isolation, quick wins, and no calendar horizons.
- [ ] **Step 4: Run `corepack pnpm vitest run test/phase2-cross-render.test.ts`** and confirm the new assertions fail.
- [ ] **Step 5: Implement `renderActionPlan`** with stable severity/effort ordering, scoped grouping, per-finding estimate display, quick-win listing, and empty states.
- [ ] **Step 6: Replace the old plan section** in both summary renderers and update the README's summary description.
- [ ] **Step 7: Run both targeted test files** and confirm they pass.
- [ ] **Step 8: Refresh the summary-only goldens and the five example summary files** by rendering the existing findings at the current renderer version; do not rescan targets solely to update summary copy.
- [ ] **Step 9: Run `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`, and `git diff --check`.**
- [ ] **Step 10: Rescan the maintainer's repository into a new output directory** and compare the new suggested work order with the report they supplied.
