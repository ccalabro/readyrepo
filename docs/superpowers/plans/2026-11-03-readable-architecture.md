# Readable architecture output Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Render a concise, useful architecture overview from the existing repository graph.

**Architecture:** Keep the current deterministic local import discovery. Aggregate file-level import edges into a few subsystem nodes, drop the redundant provider-context inventory, and cap repetitive service evidence in the architecture document.

**Tech Stack:** TypeScript, Vitest, Markdown Mermaid.

**Spec:** `docs/superpowers/specs/2026-11-03-readable-architecture-design.md`

## Global Constraints

- Never invent relationships; diagram edges must come from resolved local imports or a matched frontend API client and Django API root.
- Do not claim that missing static edges prove runtime independence.
- Preserve the existing provider schema and generation audit record.
- Keep output deterministic.
- Treat direct modules in `src/` separately from top-level `src/<package>/` trees, and exclude migrations and tests from the runtime map.

## Review Focus

- Deeply nested paths must collapse into readable subsystem nodes: test graph paths from frontend and backend trees.
- Same-subsystem imports must not create self-edges: assert only cross-subsystem edges render.
- Python imports resolved through a unique source-directory suffix and frontend-to-Django API links must use their correct edge labels.
- Empty or internal-only graphs must explain that no cross-subsystem imports were resolved.
- Large service evidence sets must remain bounded: assert only three citations and an omitted-count note appear.
- `ARCHITECTURE.md` must not disclose the selected prompt-file inventory: assert that section and selection paths are absent.

### Task 1: Compact the architecture renderer

**Files:**
- Modify: `src/llm/repositoryGraph.ts`
- Modify: `src/render/onboarding.ts`
- Test: `test/phase3-render.test.ts`
- Test: `test/repository-graph.test.ts`

**Interfaces:**
- Keep `renderRepositoryModuleDiagram(graph: RepositoryGraph): string` as the graph rendering API.
- Keep `renderOnboardingDocs` output filenames and inputs; the `selection` input may remain for compatibility but must not be emitted in `ARCHITECTURE.md`.

- [ ] **Step 1: Add failing graph and renderer assertions**
  - Assert nested source directories collapse to subsystem nodes and cross-subsystem imports become arrows.
  - Assert no cross-subsystem imports produce a concise explanatory diagram instead of a forest of unrelated directories.
  - Assert architecture output excludes “Files included in the documentation context.”
  - Assert external-service evidence displays no more than three locations plus an omitted-count note.
- [ ] **Step 2: Run focused tests and confirm expected failures**
  - Run: `pnpm exec vitest run test/repository-graph.test.ts test/phase3-render.test.ts`
- [ ] **Step 3: Implement subsystem aggregation and concise evidence rendering**
  - Aggregate graph paths into deterministic top-level subsystem labels.
  - Render only resolved cross-subsystem import edges, with an explicit no-edges note when needed.
  - Remove the context inventory section and cap service evidence citations at three per candidate.
- [ ] **Step 4: Run focused tests, then the full suite**
  - Run: `pnpm exec vitest run test/repository-graph.test.ts test/phase3-render.test.ts`
  - Run: `pnpm test`
- [ ] **Step 5: Check formatting and types**
  - Run: `pnpm lint`
  - Run: `pnpm typecheck`
