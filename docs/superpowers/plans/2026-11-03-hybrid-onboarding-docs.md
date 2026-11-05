# Hybrid Repository Onboarding Docs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `readyrepo docs` select balanced, evidence-rich context and generate useful architecture and onboarding documents, including external service references found outside README files.

**Architecture:** Build a deterministic local inventory and lightweight graph from files already eligible for provider input. Use docs links as seeds, expand through maintained source/config/import and service evidence, then send a compact graph summary plus balanced excerpts in the existing structured provider call. Render the graph locally and keep every model-authored claim citation-checked.

**Tech Stack:** TypeScript, Node.js, Zod, Commander, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-03-hybrid-onboarding-docs-design.md`

## Global Constraints

- Build the inventory from the same redacted, allowlisted, non-credential files eligible for provider input.
- Keep the provider prompt at or below 32,000 characters.
- Do not execute repository code, install packages, or make network calls during inventory or graph construction.
- Do not claim that a keyword or dependency proves a service is active in production.
- Preserve explicit dry-run review, interactive send confirmation, citation verification, and one provider request per generation.

## Review Focus

- Dynamic or unresolved imports must not create fabricated graph edges; test that unsupported imports are omitted.
- Generated and ignored paths, including `.next`, must not appear in graph nodes or diagrams; test path filtering.
- Repeated service signals must deduplicate by service while retaining evidence, and remain labeled as candidates; test Databricks package, environment, and documentation signals.
- Long and README-heavy repositories must stay within the prompt cap while including source/config evidence when available; test category balance, truncation, and exact prompt size.
- Onboarding output must clearly state its audience and purpose, and replace the ambiguous `FIRST_WEEK.md`; test renderer filenames and content.

---

### Task 1: Build the Local Repository Graph and Service Inventory

**Files:**
- Create: `src/llm/repositoryGraph.ts`
- Create: `test/repository-graph.test.ts`
- Reference: `src/llm/redact.ts`, `src/facts/repoContext.ts`

**Interfaces:**
- Consumes: `SendableFile[]` from `src/llm/redact.ts` after existing git, allowlist, credential, binary, and secret filtering.
- Produces: `buildRepositoryGraph(files: SendableFile[]): RepositoryGraph` and `renderRepositoryModuleDiagram(graph: RepositoryGraph): string`.
- `RepositoryGraph` has `files: GraphFile[]`, `edges: GraphEdge[]`, and `serviceCandidates: ServiceCandidate[]`. `GraphFile` is `{ path: string; category: "docs" | "manifest" | "config" | "source" | "test" | "other"; title?: string; headings: string[] }`; `GraphEdge` is `{ from: string; to: string; kind: "doc-link" | "import" }`; `ServiceCandidate` is `{ name: string; evidence: Array<{ path: string; line: number; signal: string }> }`.
- Supported local import patterns: static JavaScript/TypeScript relative imports and Python `import`/`from` statements; unresolved and dynamic imports create no edge.
- Service candidates include signals from documentation text, package/dependency names, imports, and environment variable names; candidates do not assert active production use.

- [x] **Step 1: Write the failing graph tests** for relative Markdown links, static JS/TS imports, Python imports, Databricks signals from `databricks-sdk` and `DATABRICKS_HOST`, duplicate evidence retention, unresolved/dynamic imports, and generated paths such as `.next`.
- [x] **Step 2: Run `corepack pnpm exec vitest run test/repository-graph.test.ts`** and confirm the tests fail because the graph module is not implemented.
- [x] **Step 3: Implement** `buildRepositoryGraph` and `renderRepositoryModuleDiagram` in `src/llm/repositoryGraph.ts`; filter generated paths before node creation, resolve only existing local targets, normalize documentation anchors, and retain service signal locations.
- [x] **Step 4: Run `corepack pnpm exec vitest run test/repository-graph.test.ts`** and confirm all graph tests pass.
- [x] **Step 5: Commit** as `feat: inventory repository docs and service references`.

### Task 2: Select Balanced Documentation Context Within the Prompt Budget

**Files:**
- Modify: `src/llm/context.ts`
- Modify: `src/llm/docs.ts`
- Modify: `src/cli.ts`
- Create: `test/docs-context.test.ts`
- Reference: `src/llm/repositoryGraph.ts`

**Interfaces:**
- Consumes: `RepositoryGraph` and eligible `SendableFile[]` from Task 1, plus current findings.
- Produces: `selectDocumentationContext(files: SendableFile[], findings: Finding[], graph: RepositoryGraph, buildPrompt: (files: SendableFile[], graph: RepositoryGraph) => string): DocumentationSelection`.
- `DocumentationSelection` is `{ files: SendableFile[]; categories: Record<GraphFile["category"], number>; truncatedPaths: string[] }`.
- `buildOnboardingPrompt(files: SendableFile[], findings: Finding[], includeDecisions: boolean, graph: RepositoryGraph): string` adds a bounded graph summary and service candidates; the exact prompt string is used both for dry-run size reporting and generation.
- The agent command continues using its current selector and prompt behavior.

- [x] **Step 1: Write failing selector tests** asserting cited files and service evidence rank first; at most two unlinked README files are selected; linked docs and relevant source/config files remain eligible; generated paths are omitted; and truncation keeps the complete prompt at or below 32,000 characters.
- [x] **Step 2: Run `corepack pnpm exec vitest run test/docs-context.test.ts`** and confirm the tests fail because graph-aware documentation selection is not implemented.
- [x] **Step 3: Implement** graph-aware candidate scoring and diversity limits in `src/llm/context.ts`; return file categories and truncated-path metadata. Update the docs prompt builder in `src/llm/docs.ts` to include the compact graph/service evidence without changing the agents prompt.
- [x] **Step 4: Update** the `docs` path in `src/cli.ts` to build the graph from eligible files, use the new selector, print selected categories/truncation and the exact prompt size in dry-run, and pass the same selected input to the provider.
- [x] **Step 5: Run `corepack pnpm exec vitest run test/docs-context.test.ts test/phase3-cli.test.ts`** and confirm balanced selection, dry-run reporting, and no provider call in dry-run mode.
- [x] **Step 6: Commit** as `feat: select docs context from repository graph`.

### Task 3: Render Architecture and a Clearly Scoped Onboarding Guide

**Files:**
- Modify: `src/render/onboarding.ts`
- Modify: `src/cli.ts`
- Modify: `test/phase3-render.test.ts`
- Modify: `test/phase3-cli.test.ts`
- Modify: `CLI.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: verified `OnboardingContent`, `RepositoryGraph`, and `DocumentationSelection` from Tasks 1–2.
- Produces: `renderOnboardingDocs(content, graph, selection, setupCommands, record): Map<string, string>`.
- Generated onboarding output is `ONBOARDING.md`, intended for a new engineer or coding agent. `FIRST_WEEK.md` is no longer emitted.
- `ARCHITECTURE.md` uses the maintained-file import graph for its diagram and renders detected service candidates with evidence and an explicit candidate/confirmation status. Model-authored service descriptions are attached only to matching candidates.

- [x] **Step 1: Update renderer tests** to require an `ONBOARDING.md` audience and usage explanation, verified setup commands and tasks, graph-based diagram without generated directories, and a Databricks candidate with source evidence; assert `FIRST_WEEK.md` is absent.
- [x] **Step 2: Run `corepack pnpm exec vitest run test/phase3-render.test.ts`** and confirm the new output expectations fail.
- [x] **Step 3: Implement** graph-based diagram rendering and service-candidate output in `src/render/onboarding.ts`; replace the first-week sections with a clearly scoped onboarding guide.
- [x] **Step 4: Update the `docs` CLI flow** to pass its graph and selection to the renderer while preserving citation verification and generated-file safety checks.
- [x] **Step 5: Update** `README.md` and `CLI.md` examples/output lists to describe `ARCHITECTURE.md` and `ONBOARDING.md`.
- [x] **Step 6: Run `corepack pnpm exec vitest run test/phase3-render.test.ts test/phase3-cli.test.ts`** and confirm expected file names, contents, and target repository immutability.
- [x] **Step 7: Run `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build`, and `git diff --check`.**
- [x] **Step 8: Commit** as `feat: generate graph-backed onboarding docs`.
