# Exclude Environment Files Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task.

**Goal:** Ensure repository discovery never opens or sends `.env*` files while continuing service discovery from eligible code and documentation.

**Architecture:** `selectSendableFiles` rejects every `.env*` basename before reading content; the repository graph also filters these paths defensively. Remove key-only transformation, update tests and privacy documentation, and retain service detection from source/config/docs.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-03-exclude-env-files-design.md`

## Global Constraints

- Never open `.env*` files in the provider input-selection path.
- Never include `.env*` paths or evidence in the repository graph.
- Continue scanning only eligible, redacted repository files; do not execute target code or make network calls.
- Treat service signals as candidates, not proof of runtime use.

## Review Focus

- `.env.example`, `.env.sample`, `.env.production`, and `.envrc` must be rejected before `readText` is called.
- Source/config references such as `DATABRICKS_HOST` must still produce service candidates after environment files are excluded.
- The graph must omit `.env*` paths even if a caller passes them directly.
- README and privacy docs must not imply environment-template key names are read or sent.

---

### Task 1: Reject Environment Files Before Reading

**Files:**
- Modify: `src/llm/redact.ts`
- Modify: `src/llm/repositoryGraph.ts`
- Modify: `README.md`
- Modify: `docs/privacy.md`
- Modify: `src/llm/README.md`
- Modify: `test/phase3-redact.test.ts`
- Modify: `test/repository-graph.test.ts`
- Modify: `test/docs-context.test.ts`

**Interfaces:**
- `selectSendableFiles` continues returning `{ files, withheld }`; all basenames beginning `.env` are withheld with reason `environment file` before `readText`.
- `buildRepositoryGraph` continues accepting `SendableFile[]`; graph nodes, service evidence, and edges omit `.env*` paths.

- [x] **Step 1: Write failing tests** proving `.env.example`, `.env.sample`, `.env.local`, `.env.production`, and `.envrc` are withheld without reading content; prove source/config variable references still identify services; prove direct graph input excludes `.env*` paths.
- [x] **Step 2: Run targeted tests** with `corepack pnpm exec vitest run test/phase3-redact.test.ts test/repository-graph.test.ts test/docs-context.test.ts` and confirm expected failures.
- [x] **Step 3: Implement path exclusion** before `readText`, remove key-only environment-template transformation, and filter `.env*` from graph construction.
- [x] **Step 4: Update documentation** to state that `.env*` files are excluded entirely and source/config references may still identify environment variables.
- [x] **Step 5: Run targeted and full verification:** `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build`, `git diff --check`, and `corepack pnpm test`.
- [x] **Step 6: Commit** as `fix: exclude environment files from discovery`.
