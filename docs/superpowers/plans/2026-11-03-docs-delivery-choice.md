# Docs Delivery Choice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let `readyrepo docs` either draft from one complete local pack through a provider, or write a pasteable coding-agent prompt.

**Architecture:** A deterministic reading-pack selector chooses the root guide, docs entry, runtime entry, and optional spec. The API path sends that pack whole in the existing single prose call after checking the provider key. The agent path writes `AGENT_PROMPT.md` and makes no provider call.

**Tech Stack:** TypeScript, Node.js, Commander, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-03-docs-delivery-choice-design.md`

## Global Constraints

- The API path makes one prose call and keeps the 32,000-character prompt limit.
- `--via api` and `--via agent` select the path. A non-interactive run without one exits 2 and writes nothing.
- Missing provider keys exit 2 and name `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `XAI_API_KEY` before scanning or sending.
- Failed citation verification writes nothing.
- The agent path makes no network call, requires no key, and does not write into the target.
- `AGENT_PROMPT.md` is written under `docs/onboarding/` in the output directory.
- The agent prompt names Claude Code, Codex, Grok, and Copilot, and contains paths rather than file bodies.
- Truncation order is spec, then runtime entry, then root guide.
- `specs/**/spec.md` is documentation. `*.spec.ts` remains a test.
- Do not execute repository code or call a real provider from tests.

## Review Focus

- A repository with no `README.md`, `AGENTS.md`, `CLAUDE.md`, or `GEMINI.md` must not substitute an arbitrary Markdown file as the root guide.
- A docs link that leaves `docs/` must not become the docs entry.
- `--via agent --write` must not copy files into the target repository.
- A missing provider key must not create output or send files.
- `specs/archive/**/spec.md` is documentation, but it must not be selected as the primary spec.

---

### Task 1: Classify specification documents

**Files:**
- Modify: `src/llm/repositoryGraph.ts`
- Test: `test/repository-graph.test.ts`

**Interfaces:**
- Consumes: existing `buildRepositoryGraph(files: SendableFile[]): RepositoryGraph`
- Produces: `specs/**/spec.md` files categorized as `"docs"`; `*.spec.ts` categorized as `"test"`

- [ ] **Step 1: Write the failing test**

```typescript
it("classifies specs/**/spec.md as documentation and code specs as tests", () => {
  const graph = buildRepositoryGraph([
    file("specs/000-existing-system/spec.md", "# Existing system\n"),
    file("specs/archive/old/spec.md", "# Archived\n"),
    file("src/handler.spec.ts", "it('handles', () => {});\n"),
  ]);

  expect(
    graph.files.find((item) => item.path.endsWith("spec.md")),
  ).toMatchObject({ category: "docs" });
  expect(
    graph.files.find((item) => item.path.includes("archive")),
  ).toMatchObject({ category: "docs" });
  expect(
    graph.files.find((item) => item.path.endsWith(".spec.ts")),
  ).toMatchObject({ category: "test" });
});
```

- [ ] **Step 2: Run `corepack pnpm exec vitest run test/repository-graph.test.ts -t "classifies specs"`**

Expected: FAIL because `spec.md` is categorized as `"test"`.

- [ ] **Step 3: Implement the category exception in `isTestPath`**

Do not treat `specs/**/spec.md` as a test. Keep the existing code-spec pattern for source extensions.

- [ ] **Step 4: Re-run the Task 1 test**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/llm/repositoryGraph.ts test/repository-graph.test.ts
git commit -m "fix: classify repository specs as documentation"
```

### Task 2: Select the local reading pack

**Files:**
- Create: `src/llm/readingPack.ts`
- Test: `test/reading-pack.test.ts`

**Interfaces:**
- Consumes: `SendableFile` and `RepositoryGraph`
- Produces:

```typescript
export type ReadingRole =
  | "root-guide"
  | "docs-entry"
  | "runtime-entry"
  | "spec";

export interface ReadingPackFile {
  path: string;
  role: ReadingRole;
  content: string;
}

export interface ReadingPack {
  files: ReadingPackFile[];
  missingSpec: boolean;
}

export function selectReadingPack(
  files: SendableFile[],
  graph: RepositoryGraph,
): ReadingPack;
```

- [ ] **Step 1: Write failing tests for guide order, docs entry, missing spec, archive exclusion, and escaped links**

Assert these exact results:

- Files `AGENTS.md` and `README.md` select `README.md` as the only root guide.
- Files `docs/README.md` and `docs/index.md` select `docs/README.md` as the docs entry.
- A root guide link to `docs/setup.md` selects that file when no `docs/README.md` or `docs/index.md` exists.
- A root guide link to `../outside.md` does not become the docs entry.
- No `README.md`, `AGENTS.md`, `CLAUDE.md`, or `GEMINI.md` produces no root guide and does not select another Markdown file.
- No spec, architecture doc, or ADR returns `missingSpec: true`.
- `specs/archive/old/spec.md` is not selected when `specs/current/spec.md` exists; the selected spec path is `specs/current/spec.md`.
- `handler.py` is the runtime entry ahead of `src/main.py`.

- [ ] **Step 2: Run `corepack pnpm exec vitest run test/reading-pack.test.ts`**

Expected: FAIL because `src/llm/readingPack.ts` does not exist.

- [ ] **Step 3: Implement `selectReadingPack`**

Seat files in this order: root guide (`README.md`, then `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), docs entry (`docs/README.md`, `docs/index.md`, then the first relative link from the root guide that stays inside `docs/`), runtime entry (`handler.*`, `composition_root.*`, `main.*`, `index.*`, `app.*`, otherwise the most-imported source file). Add one spec: the first non-archive `specs/**/spec.md` by path, otherwise one linked architecture or getting-started document, otherwise the first `docs/adr/*.md`. Set `missingSpec` when none exist.

- [ ] **Step 4: Re-run `corepack pnpm exec vitest run test/reading-pack.test.ts`**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/llm/readingPack.ts test/reading-pack.test.ts
git commit -m "feat: select a local docs reading pack"
```

### Task 3: Render the coding-agent prompt

**Files:**
- Create: `src/render/agentPrompt.ts`
- Test: `test/agent-prompt.test.ts`

**Interfaces:**
- Consumes: `ReadingPack` from Task 2
- Produces:

```typescript
export function renderAgentPrompt(input: {
  repositoryPath: string;
  pack: ReadingPack;
  findingIds: string[];
}): string;
```

- [ ] **Step 1: Write the failing test**

Use repository path `/repos/sample`, pack file `README.md`, and finding ID `AIR-M1`. Assert the result contains that path, `README.md`, `AIR-M1`, and the names `Claude Code`, `Codex`, `Grok`, and `Copilot`. Assert it does not contain the pack file body `SECRET_BODY_SENTINEL`.

- [ ] **Step 2: Run `corepack pnpm exec vitest run test/agent-prompt.test.ts`**

Expected: FAIL because the renderer does not exist.

- [ ] **Step 3: Implement `renderAgentPrompt`**

Tell the user to open one of those four agents at `repositoryPath` and paste the prompt. List pack paths and roles, then finding IDs. Do not interpolate file contents. Say that no primary spec was found when `pack.missingSpec` is true.

- [ ] **Step 4: Re-run `corepack pnpm exec vitest run test/agent-prompt.test.ts`**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/render/agentPrompt.ts test/agent-prompt.test.ts
git commit -m "feat: render a coding-agent docs prompt"
```

### Task 4: Wire the docs command choice

**Files:**
- Modify: `src/cli.ts`
- Modify: `src/llm/docs.ts`
- Modify: `CLI.md`
- Test: `test/phase3-cli.test.ts`
- Test: `test/docs-context.test.ts`

**Interfaces:**
- Consumes: `selectReadingPack`, `renderAgentPrompt`, and the existing `buildOnboardingPrompt`
- Produces: `--via api|agent` on the `docs` command. API generation sends only the reading pack, shortened spec first, runtime entry second, and root guide last. Agent generation writes `docs/onboarding/AGENT_PROMPT.md` in the output directory.

- [ ] **Step 1: Write failing CLI tests**

Assert:

- Non-interactive `docs <target> --out <dir>` without `--via` returns 2, writes nothing, and does not call the provider.
- `--via api --provider openai --model fixture-model` with an empty `OPENAI_API_KEY` returns 2, names `OPENAI_API_KEY`, creates no output directory, and does not call the provider.
- `--via agent --out <dir> <target>` writes `docs/onboarding/AGENT_PROMPT.md`, does not call the provider, and leaves the target tree unchanged even with `--write`.
- `--via api --dry-run` reports pack roles and does not send.
- An API prompt built from the pack does not include `.coderabbit.yaml` when including it would be an extra file.
- A pack over 32,000 characters shortens the spec before the runtime entry, and the runtime entry before the root guide.

- [ ] **Step 2: Run `corepack pnpm exec vitest run test/phase3-cli.test.ts test/docs-context.test.ts -t "via|reading pack"`**

Expected: FAIL because `--via` is unknown and the agent file is absent.

- [ ] **Step 3: Implement the command split**

Add `--via <mode>` with choices `api` and `agent`. In a terminal, ask the choice and any missing provider or model before scanning. Check the provider key before `scanTarget`. For `api`, select the reading pack and pass only those files to the existing prompt builder and citation flow. Keep `--decisions` on that same call. Truncate by shortening the spec, then the runtime entry, then the root guide. For `agent`, write the rendered prompt and return without a provider. Update `CLI.md` with both examples.

- [ ] **Step 4: Re-run the Task 4 tests, then `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/cli.ts src/llm/docs.ts CLI.md test/phase3-cli.test.ts test/docs-context.test.ts
git commit -m "feat: choose API or agent delivery for docs"
```
