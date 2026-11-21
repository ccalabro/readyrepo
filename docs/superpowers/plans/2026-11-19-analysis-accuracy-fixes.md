# Analysis Accuracy Fixes Implementation Plan

> **For the Luna implementer:** Implement Tasks 1–12 continuously in the current workspace. This plan authorizes the full implementation; do not ask permission between steps or tasks. Use the inline execution workflow, with no implementer/reviewer subagents. Follow the execution contract below. Do not make live provider calls, auto-commit, publish, or change scanned target repositories.

**Goal:** Fix every readyrepo defect identified by the consumer evaluation while preserving scanner provenance and read-only safety.

**Architecture:** Share repository scope, CI inspection, command facts, and finding assessment across normalization and generation. Use deterministic corrections for provable scanner mistakes; retain unverified leads and make plans verify them before recommending remediation. Keep raw harness-score output unchanged except existing privacy sanitization.

**Tech Stack:** Strict TypeScript, Node >=20, ESM with `.js` imports, pnpm, Vitest, Zod, existing `yaml` package, AI SDK. No new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-11-19-analysis-accuracy-design.md` — read it and `AGENTS.md` first.

## Execution contract — read before resuming

The user wants the completed implementation, not an approval cycle. **Continue working until all 12 tasks and final verification are complete, or a genuine external blocker prevents further safe progress.**

- A checkpoint is an internal progress record, never a request for approval and never a reason to end the turn. Record completed work, checks, and decisions in your existing local task ledger, then immediately continue.
- A failing test, TypeScript error, lint issue, build failure, missing helper, stale fixture, or ordinary implementation ambiguity is work to resolve. Diagnose it, fix it, rerun the relevant checks, and continue. Do not hand these failures back to the user as blockers.
- Finish each task's required tests and checks before proceeding to dependent work. Do not bypass failures or mark incomplete tasks complete merely to keep moving.
- Make reasonable implementation decisions within the spec. Record a short ruling when the plan needs a small adjustment; do not stop to request approval for names, test typing, local refactoring, or similar reversible choices.
- Send concise commentary updates during longer work. A progress update must not end the turn or wait for a reply. Do not send a final answer after each step, red/green test run, checkpoint, or task.
- Use the current workspace and preserve existing changes. Skill invocation, a new worktree, a reviewer, and model selection are not prerequisites for continuing this authorized implementation. No additional delegation is required. Perform a final self-review if a separate reviewer is unavailable or not authorized.
- Stop only if progress actually requires missing information/credentials, an action outside the authorized scope, a destructive/irreversible operation, or a requirement conflict that cannot be settled safely from the spec and repository. Missing live API credentials are not a blocker: provider tests must remain offline.
- When complete, give one final response describing implemented changes, final check results, unresolved limitations, and uncommitted status. Do not commit unless the user separately requests it.

### Resume from the current Task 1 work

Task 1 was already started. Inspect the current changes and continue them; do not restart the plan or discard work. The reported red/green assessment test cycle has already happened and does not need to be artificially recreated.

1. Fix the current test typing errors and make `corepack pnpm typecheck` pass.
2. Finish the Task 1 CLI gate regression, changelog update, build/schema generation, and generated schema review.
3. Run the Task 1 focused checks; if any fail, fix them in this same run.
4. Mark Task 1 complete in the local ledger and **immediately start Task 2**, continuing through Task 12 under this contract.

This resume note describes the state reported when the plan was clarified; if implementation has advanced, trust the actual working files and verification evidence instead of repeating completed steps.

## Global constraints

- Never execute code from a scanned repository or write into it.
- Git access is limited to `rev-parse`, `ls-files`, `log`, and `status --porcelain`. This plan does not authorize commits/worktree mutations; ask the user only when a later integration action needs authorization.
- Preserve harness-score's output as source data; do not add a readyrepo score.
- Provider calls stay in the AI layer; tests use synthetic recorded outputs, never live providers.
- Never print/store matched secret values. Keep private review material outside this repo.
- Stay within maintenance of the delivered commands. No new user-facing commands, automatic target fixes, or provider/model recommendations.
- Use fabricated fixtures, generic names, and invented source. Do not import acceptance outputs from `/tmp` into source control.
- Each task: write the listed behavioral regression, run it and observe the relevant failure, implement the minimum change, run focused tests and typecheck, then record an internal checkpoint and continue. Do not rewrite failing expectations merely to match the bug.
- At a checkpoint, record changed files, exact check results, and limitations in the local ledger, then continue immediately. Do not wait for approval, end the turn, or commit automatically.

## Starting point and navigation

Expected starting commit: `14b4187` or a descendant containing the CLI consistency fixes. Check `git status --porcelain`; preserve any preexisting work. Do not assume the baseline test count will never change; the audited baseline had 198 passing tests.

Existing hotspots:

| Area                | Current implementation and problem                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope               | `src/facts/repoContext.ts`: file/dir walks have different skip behavior; reads are not restricted to the selected inventory.                              |
| Upstream            | `src/adapters/harness-score.ts`: `buildReport(root)` scans independently of RepoContext. Do not imply a local walker change changes raw scanner coverage. |
| Corrections         | `src/normalize/corrections.ts`: early returns if no mixed-case README; must become a composable pipeline.                                                 |
| Evidence            | `src/normalize/evidence.ts`: CI path regex ends at a directory prefix and omits root Bitbucket/GitLab files.                                              |
| Commands            | `src/normalize/supplementary.ts`: inline-code regex matches `mypy.ini`; root-only manifests/test discovery.                                               |
| Directory citations | `src/llm/verifier.ts`: every `path` checked against file-only set.                                                                                        |
| Reading context     | `src/llm/repositoryGraph.ts`: nested tests misclassified; `readingPack.ts`: fallback can select test helper; `plan.ts`: root CI whitelist incomplete.     |
| Command drafts      | `src/llm/agents.ts`: broad commands inferred from tool names and rendered as authoritative; docs reuse these strings.                                     |
| Generation          | `src/llm/provider.ts`: unconditional `temperature: 0`; returned warnings discarded.                                                                       |
| Gates/counts        | `src/cli.ts`, console/summary renderers and cross checks each inspect all findings independently.                                                         |

## Shared interfaces to introduce

These names/types are decisions, not suggestions. Define each in its owning task before its consumers. Export `FindingAssessment = NonNullable<Finding["assessment"]>` from `findings/schema.ts` after adding the schema. Keep them small; do not create a service framework.

```ts
// src/findings/assessment.ts; schema definition itself is in findings/schema.ts.
export type FindingVerdict =
  | "supported"
  | "unverified"
  | "false-positive"
  | "not-applicable";
export function findingVerdict(finding: Finding): FindingVerdict;
export function isActionableFinding(
  finding: Finding | CrossRepoFinding,
): boolean;
// actionable = verdict absent/unverified/supported; false-positive/not-applicable are excluded.

// src/facts/pathPolicy.ts
export function isGeneratedPath(path: string): boolean;
export function isTestPath(path: string): boolean;

// src/facts/ci.ts
export interface CiInspection {
  files: string[];
  tests: "present" | "absent" | "unknown";
  evidence: EvidenceItem[];
  commands: Array<{ command: string; path: string; line: number }>;
  reason: string;
}
export function inspectCi(context: RepoContext): Promise<CiInspection>;

// src/facts/commands.ts
export type CommandPurpose =
  | "setup"
  | "test"
  | "single-test"
  | "lint"
  | "format"
  | "typecheck"
  | "build";
export interface RepositoryCommand {
  command: string;
  cwd: string; // "." or repository-relative directory; never absolute.
  purpose: CommandPurpose;
  provenance: "documented" | "inferred";
  source: FileEvidence;
}
export function discoverCommands(
  context: RepoContext,
): Promise<RepositoryCommand[]>;

// src/normalize/commandReferences.ts
export function classifyCommandReference(
  text: string,
): "invocation" | "template" | "file" | "unknown";

// src/normalize/hookReferences.ts
export interface HookReferences {
  paths: string[];
  complete: boolean;
}
export function extractHookScriptPaths(command: string): HookReferences;
```

`Finding` and `CrossRepoFinding` above are exported types from `findings/schema.ts`; `EvidenceItem`/`FileEvidence` are the existing evidence types. Import types with explicit `.js` extensions. `classifyCommandReference` does not execute anything. New command facts are for local use; no new command JSON output format is needed.

## Review focus

1. Mixed valid and invalid CI/hook definitions: a real missing test/script remains actionable even when another token is a false positive. Tasks 3/6.
2. Path normalization and symlinks: trailing directory slash accepted only where intended; root escapes, Windows paths, nested `.git` files and links rejected. Tasks 2/4.
3. Legacy report compatibility: old contested or credential findings must not silently stop gating. Tasks 1/10.
4. Tight context limits/allowlists: better coverage must not read/send denied files, inflate limits, or declare truncated evidence complete. Tasks 7/8/9.
5. Model uncertainty: valid citations and AI-supplied verdicts must not turn unsupported remediation into trusted output. Tasks 9/11.

---

### Task 1: Add finding assessment metadata and central actionability rules

**Files:** Modify `src/findings/schema.ts`, `src/normalize/severity.ts`, `src/normalize/normalize.ts`, `src/cli.ts`; create `src/findings/assessment.ts`; test `test/phase1-schema.test.ts`, new `test/finding-assessment.test.ts`, `test/cli-consistency.test.ts`; update `CHANGELOG.md` and generated `schema/*.schema.json` through the build.

**Interface:** Add optional `assessment` to repository and cross findings:

```ts
assessment?: {
  verdict: "supported" | "unverified" | "false-positive" | "not-applicable";
  reason: string; // 1..500 characters, redacted
  evidence: EvidenceItem[]; // repository findings; use RepoEvidenceItem[] for cross findings
}
```

Require at least one item of assessment evidence for supported/false-positive verdicts. For not-applicable/unverified, allow an empty evidence array plus a specific reason. Preserve existing `contested` field for compatibility. `findingVerdict` accepts repository findings; `isActionableFinding` accepts both types and reads optional assessment, not `contested` alone.

- [ ] Write tests: missing assessment returns unverified and gates; supported gates; explicit false-positive/not-applicable does not; legacy `contested` High still gates; an unverified Critical credential lead still gates; invalid verdict rejected; false-positive without evidence rejected; a 1.0 report without metadata still parses.
- [ ] Run `corepack pnpm exec vitest run test/finding-assessment.test.ts test/phase1-schema.test.ts` and observe relevant failures.
- [ ] Implement the schema/helpers; use the helper in CLI severity gates and repository counts. Leave rendering integration to Task 10. Do not let severityOverrides override assessment or invent supported verdicts.
- [ ] New findings/index/cross document writers emit schemaVersion `1.1`; readers retain `1.0` compatibility. Set `mappingVersion` to `3` once for this batch. Keep package version `0.1.0`. Locate all document writer literals in `src/`, not only normalize.ts. Build regenerates schemas; never hand-edit them.
- [ ] Add CLI regression with a static/mocked scanner High marked false-positive plus a genuine High: genuine High still exits 1, lone rejected High exits 0, partial target failure still exits 4.
- [ ] Run focused tests, typecheck, build. Review intentional version expectations in goldens; do not replace raw scanner scores. Checkpoint.

### Task 2: Enforce one repository inventory boundary

**Files:** Create `src/facts/pathPolicy.ts`; modify `src/facts/repoContext.ts`, `src/llm/repositoryGraph.ts`, `src/llm/redact.ts`; create `test/repo-scope.test.ts`; extend `test/repository-graph.test.ts`, `test/phase3-redact.test.ts`.

**Interfaces:** Keep existing RepoContext public methods. Inventory construction internally records included files, included directories, and detected excluded boundary directories. Cache the inventory per context. `listFiles`, `listDirectories`, and `readText` use it. Root Git metadata commands remain unrestricted by file selection. `readText` returns null for paths outside included files. No synthetic copy of the target is created.

- [ ] Create temporary fixtures with root source/AGENTS, service source/tests, `.next/cache`, `node_modules`, `dist`, `.venv`, `.claude/worktrees/copy`, another nested checkout with `.git` directory, a nested checkout with `.git` text file, and a symlink to an external directory. Do not initialize/commit Git; filesystem markers and fake RepoContext git responses suffice.
- [ ] Assert: only maintained files enter listFiles; excluded boundary directory names can appear in listDirectories for draft boundaries, but their descendants do not; nested checkout files cannot be read directly; symlinks are neither listed nor followed; a source directory simply named `worktrees` outside `.claude` stays included unless it contains a Git marker.
- [ ] Run `corepack pnpm exec vitest run test/repo-scope.test.ts test/repository-graph.test.ts test/phase3-redact.test.ts` and observe failures.
- [ ] Share existing graph generated-directory rules as `isGeneratedPath` in pathPolicy; include existing skips, `.next/.nuxt/.output/.svelte-kit/.turbo`, `__pycache__`, and default `readyrepo-out`. Exclude `.claude/worktrees` as a tool-worktree boundary. Use exactly the union of the existing graph generated-directory set and existing RepoContext skips, plus `readyrepo-out`; do not invent additional wildcard exclusions. This preserves existing graph exclusions such as build/out/target/vendor and makes them explicit inventory behavior. Document the default list and test maintained directories with unrelated names remain visible.
- [ ] Use `lstat`/directory entries to avoid following symbolic links, and detect `.git` file or directory before descending into a non-root directory. Do not read `.git` marker contents or walk another checkout. For direct reads, require membership and re-check real path confinement to avoid symlink replacement.
- [ ] `buildRepositoryGraph(files)` also uses the shared predicate so array-only callers cannot reintroduce generated paths. Credential/env denial still happens before content reads in selectSendableFiles; an inventory membership check must not read the contents of denied paths.
- [ ] Do not change `harnessScoreAdapter.run` to pretend it consumes RepoContext's file list. In normalized observations state raw scanner scope can differ. In Task 10, reassess findings whose evidence is wholly outside scope instead of hiding raw data.
- [ ] Verify no target writes/network calls; run focused tests/typecheck; checkpoint.

### Task 3: Correct CI inspection and reproduction evidence

**Files:** Create `src/facts/ci.ts`; modify `src/normalize/corrections.ts`, `src/normalize/evidence.ts`, `src/normalize/normalize.ts`; tests new `test/ci-inspection.test.ts`, `test/phase1-corrections.test.ts`, `test/phase1-evidence-contract.test.ts`, `test/cli-consistency.test.ts`.

**Consumes/produces:** `inspectCi(context): Promise<CiInspection>` from shared interfaces. `applyCorrections(findings, context)` must run all correction stages even when no mixed-case README exists. `assessment` carries static corroboration/counterevidence; raw report is never mutated.

- [ ] Invent `bitbucket-pipelines.yml` fixture: `definitions.x-commands.test: &RUN_TESTS` contains `uv run pytest tests`; pull-requests `"**"` and branches.main steps reference `*RUN_TESTS`. Include a setup command and a non-test default job. Assert tests present and evidence cites the actual command and invocation lines.
- [ ] Negative fixtures: unused test anchor; comment `# run pytest later`; step name `test suite` with `echo skip`; script `echo pytest`; unresolved/cyclic aliases; malformed YAML; include-only external config; one valid test job plus unrelated non-test job. Unused/comment/echo must not prove tests present. Invalid/unresolved configs yield unknown and must not dismiss the High lead.
- [ ] Run `corepack pnpm exec vitest run test/ci-inspection.test.ts test/phase1-corrections.test.ts test/phase1-evidence-contract.test.ts` and observe failures.
- [ ] Parse using existing `yaml` document/node APIs with `maxAliasCount: 100` during alias expansion; cycles/limit errors return unknown with a generic redacted reason, never a raw parser dump; no command execution. Whitelist actual executable `script` entries under active Bitbucket pipeline steps. Support sequence/scalar block scripts and aliases. Record node source line via YAML ranges/LineCounter; do not search an arbitrary matching comment for the line number.
- [ ] Recognize root `bitbucket-pipelines.yml/.yaml`, `.gitlab-ci.yml/.yaml`, and existing GitHub/CircleCI/Buildkite files in a shared CI-path predicate exported from ci.ts. YAML root existence corroborates CI-01; CI-02 correction requires active test invocation. External includes/unknown dialect details remain unknown. Never claim complete general CI-language interpretation.
- [ ] Recognize direct test invocations and concrete package/Make task names backed by manifest definitions. `npm test`, `pnpm test`, `uv run pytest`, `pytest`, `go test` count; arbitrary `echo test` does not. Unknown shell indirection stays unknown. A job definition that cannot be linked to an active trigger is not proof.
- [ ] For existing false CI-02, set false-positive assessment with counterevidence, preserve the original lead/raw scanner check, and record correction in explain output. If supported CI files are absent from a complete scoped inventory, corroborate the precisely scoped "no checked-in CI" failure as supported with inventory absence evidence; do not claim hosted checks do not exist. If files exist but parsing/control flow is ambiguous, retain unverified. Missing local tests does not allow CI correction just because the string “test” exists. Existing genuine Critical/High findings still gate.
- [ ] Fix evidence source patterns to match whole filenames, e.g. `(?:\.github/workflows/.*|\.circleci/.*|\.buildkite/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml)`, not a prefix followed immediately by `$`. Use this same file set in inspectCi and resolveEvidence.
- [ ] Tests compare the emitted match expression against a synthetic inventory and prove a root CI path matches. If `rg` is installed, a focused integration test may run only generated read-only evidence queries against an invented fixture, not private targets. Tests must still work when rg is unavailable. Root-only evidence cannot assert CI absence for service-local files it never examined.
- [ ] Assert raw checks, raw score, and scanner level are byte-for-byte/deep-equal before/after normalization. Run gate regression from Task 1; checkpoint.

### Task 4: Accept actual component directories without loosening citations

**Files:** Modify `src/llm/verifier.ts`, `src/cli.ts`; test `test/phase3-verifier.test.ts`, `test/phase3-cli.test.ts`.

**Interface:** Extend `verifyCitations<T>(value, context, validFindingIds, options?)` with `options?: { allowComponentDirectories?: boolean }`, default false. Only `runLlmGeneration` for docs passes true. Track the structured property path so this applies only to top-level `components[*].path`; it must not apply to sources, readingPath, flows, task sources, or service references.

- [ ] Recorded onboarding fixture contains components `src/domain/`, `src/application`, and a real source file; expect all survive. Assert an ordinary source citation with path `src/domain/` and a line is rejected, as is a readingPath directory.
- [ ] Cases: nonexistent directory, `/absolute`, `../escape`, `src/../../escape`, `C:\\escape`, backslash separators, symlink to outside, excluded nested checkout directory, `src/domain/./` normalization, and duplicate references. Only safe canonical in-scope directories pass. Root `.` is not an architecture component.
- [ ] Run `corepack pnpm exec vitest run test/phase3-verifier.test.ts test/phase3-cli.test.ts` and observe failures.
- [ ] Build directory membership from in-scope inventory parent prefixes, plus allowed listDirectories entries that are not excluded boundaries. Prefer deriving ancestors of included files: this also supports older fake contexts without listDirectories. Normalize a single trailing slash; do not silently normalize forbidden `..` or backslashes into validity.
- [ ] Keep all file/line checks unchanged for noncomponents. Component directory paths cannot carry line assertions. Preserve a helpful dropped-claim reason and include component name/path in the generation record instead of only “Unverified generated claim.” Redact that label.
- [ ] API docs recorded-output regression must retain every real layer and list zero false missing-directory drops. No live calls. Checkpoint.

### Task 5: Stop treating filenames and templates as undefined commands

**Files:** Create `src/normalize/commandReferences.ts`; modify `src/normalize/supplementary.ts`; tests new `test/command-references.test.ts`, existing `test/phase2-supplementary.test.ts`, `test/phase1-supplementary.test.ts`.

**Interface:** `classifyCommandReference(text)` as above. Internally parse only a small, explicit invocation grammar; do not build a full shell parser and do not execute strings. `readCommands` records source location and reference classification; READY-01 is emitted only for a concrete supported-tool invocation proven undefined.

- [ ] Table tests: `mypy.ini`, `ruff.toml`, `.importlinter`, and a sentence mentioning a tool => file/unknown, never READY-01. `uv add <pkg>`, `uv run python scripts/<name>.py`, `make prod-*`, `pnpm run <task>` => template, no missing-command claim. `make deploy`, `uv run python scripts/report.py`, `pnpm lint` => invocation. `$ corepack pnpm lint` and leading `corepack` wrapper must work.
- [ ] Controls: `pnpm missing-script`, `make missing-target`, `uv run python scripts/missing.py` remain genuine READY-01 when their manifest/Make/script context is available. Quoted arguments and `cd service && npm test` must not be split with naïve global whitespace matching; recognize supported simple prefixes or return unknown.
- [ ] Run `corepack pnpm exec vitest run test/command-references.test.ts test/phase2-supplementary.test.ts test/phase1-supplementary.test.ts` and observe failures.
- [ ] Start the match at the executable, not any word boundary in a filename. Distinguish a generic package-manager builtin from a project script: concrete `uv add requests` is a valid uv builtin when a Python manifest exists. Do not require a script called add.
- [ ] Use explicit file membership for concrete `uv run python path.py`, a parsed Make/Just target set for concrete targets, manifest scripts for package commands. Missing tooling/config or unsupported grammar yields unverified, not proven missing. When READY-01 is emitted for a proven missing concrete invocation, include supported assessment with the exact manifest/target-list evidence and source line.
- [ ] Keep isDocumentedCommand's public signature but delegate to shared command discovery in Task 7. Until then, retain a small adapter to the existing function so this task passes independently. Template strings must not become generated commands. Checkpoint.

### Task 6: Parse hook references conservatively and correct upstream hook claims

**Files:** Create `src/normalize/hookReferences.ts`; modify `src/normalize/corrections.ts`, `src/normalize/normalize.ts`, `src/normalize/severity.ts`; tests new `test/hook-references.test.ts`, extend `test/phase1-corrections.test.ts`.

**Interface:** `extractHookScriptPaths(command): { paths: string[]; complete: boolean }`. Output paths are literal repository-relative script paths. `complete=false` means unsupported/dynamic syntax needs review; it is not evidence of missing scripts.

- [ ] Tests: `command -v tool >/dev/null 2>&1 && tool gate || true` yields no paths, complete true for reference extraction; `python scripts/gate.py >/dev/null 2>&1` yields only scripts/gate.py; `bash "scripts/check gate.sh"` preserves the quoted path; `./scripts/gate.sh` canonicalizes; `node scripts/check.js` resolves. Redirection destinations, `/dev/null`, `2>&1`, `&&`, `||`, and `true` never count as script paths.
- [ ] Controls: an actual missing literal script remains a supported missing-reference finding. `${HOOK_SCRIPT}`, command substitution, shell heredocs, and unrecognized shell grammar yield complete false; do not evaluate expansions. Presence of `command -v tool` does not prove tool installed, safe, or functional.
- [ ] Run `corepack pnpm exec vitest run test/hook-references.test.ts test/phase1-corrections.test.ts` and observe failures.
- [ ] Tokenize quotes and basic shell/redirection operators locally. Inspect only known hooks/config structures, not every tsconfig containing arbitrary command-like strings. Find hook objects in supported Claude settings/hooks layouts.
- [ ] Add `assessHookChecks(checks: ScannerCheck[], context: RepoContext): Promise<Map<string, FindingAssessment>>` in hookReferences.ts. `ScannerCheck` is from normalize/severity.ts; `FindingAssessment` is from findings/schema.ts. normalize.ts calls it before classifyChecks; extend `classifyChecks(checks, assessments?: ReadonlyMap<string, FindingAssessment>)` and ClassifiedIssue with optional assessment. Inspect raw HKS-05 ("Hook scripts exist in the repository") before grouping. Mark an upstream missing-script check false-positive only when all alleged missing literal references are explained by operators and no real missing reference remains. Unknown input remains unverified. Only assess HKS-05 this way; preserve HKS-01 through HKS-04 (event/JSON/schema/handler checks) untouched. A genuine missing literal path yields supported with file/config evidence; dynamic syntax yields unverified. Only fully explained redirection errors yield false-positive.
- [ ] Modify grouping to combine only active child checks. For a mixed group, its observation lists active children; rejected child corrections appear in document observations/review evidence. If every child is rejected, retain the grouped lead marked false-positive/not-applicable. Set `finding.assessment` from `ClassifiedIssue.assessment` in normalize.ts; for a mixed active group, a supported child does not make unverified child claims supported: group verdict is unverified if any active child is unverified, otherwise supported. Keep the exact child reasons/evidence in the observation/review record. Do not let one benign redirection suppress a genuinely broken hook.
- [ ] No target hook is run; no command or raw config with a matched secret is printed. Checkpoint.

### Task 7: Discover documented commands with provenance and service-local tests

**Files:** Create `src/facts/commands.ts`; modify `src/llm/agents.ts`, `src/normalize/supplementary.ts`, `src/render/onboarding.ts`, `src/cli.ts`; test new `test/command-discovery.test.ts`, `test/phase2-agents.test.ts`, `test/phase3-render.test.ts`.

**Interface:** `discoverCommands(context)` returns RepositoryCommand entries from shared interfaces. Use one collector in deterministic agent drafts, provider baselines, docs setup lists, command validation, and READY-02/03. Reading a source is not permission to run it.

- [ ] Synthetic Python fixture: pyproject lists Ruff/mypy/pytest; mise tasks and CI define `uv sync --extra dev`, `uv run ruff format --check .`, `uv run mypy src/domain src/application`, and a named `mise run test`. Expected documented entries preserve exact flags/scopes; inferred `uv run mypy .` never appears under required checks.
- [ ] Synthetic multi-service fixture: root Makefile `test` invokes backend Django and frontend tests; frontend/package.json has test script and service-local Vitest file; backend/tests/test_widget.py exists. Expected root documented `make test`, explicit cwd for frontend commands, and no false “no test files” claim. Test files alone do not establish a documented single-test selector.
- [ ] Node fixture without package-lock must not suggest `npm ci`. Private dependencies referenced by environment names remain strings; never resolve/interpolate credentials. Setup/verification candidates from dependencies alone are inferred, not documented.
- [ ] Run `corepack pnpm exec vitest run test/command-discovery.test.ts test/phase2-agents.test.ts test/phase2-supplementary.test.ts test/phase3-render.test.ts` and observe failures.
- [ ] Sources: package scripts; Make/Just task headers; mise.toml `[tasks.*]` run entries; actual active CI commands from inspectCi; explicit shell command examples in README/AGENTS. Use the classifier from Task 5. Preserve source file+line and working directory. Resolve only simple literal `cd dir && command`; otherwise keep unknown instead of assigning wrong cwd.
- [ ] Priority for each purpose: explicit named project task in the relevant root; explicit active CI invocation; manifest script; explicit documentation example; inferred dependency-only candidate. Preserve distinct scoped checks rather than choosing one giant inferred command. Stable sort by purpose, cwd, source path/line; deduplicate only identical cwd+command+purpose.
- [ ] Render `## Commands` and `## Before you finish` from documented entries only. If no documented sequence exists, say it was not found. If inferred candidates are shown, put them under `## Candidate commands — confirm before use`, never in required checks. Docs heading becomes “Documented setup and check commands”; do not say execution verified. Attach source citations and cwd to displayed entries.
- [ ] Update generation prompts: deterministic documented sections are protected; inferred candidates are not authoritative. Preserve no-target-write behavior and existing-file handling. Avoid generating tool rules for unconfigured tools.
- [ ] READY-02 uses discovered documented test/lint/type purposes across service roots. READY-03 says exactly whether test files exist and whether a documented single-test recipe exists. If files exist but no recipe, emit recipe-not-documented with positive test-file evidence, not `(no output)`.
- [ ] isDocumentedCommand validates a concrete command against these entries with cwd awareness and supported builtins; no tool-name substring guesses. Update verifier to use exact relevant facts, keeping missing-file safeguards. Checkpoint.

### Task 8: Select real runtime, service documentation, and bounded architecture context

**Files:** Modify `src/llm/repositoryGraph.ts`, `src/llm/readingPack.ts`, `src/llm/docs.ts`, `src/render/agentPrompt.ts`, `src/cli.ts`; test `test/repository-graph.test.ts`, `test/reading-pack.test.ts`, `test/docs-context.test.ts`, `test/agent-prompt.test.ts`, `test/phase3-cli.test.ts`.

**Interfaces:** Extend ReadingRole with `service-guide` and `composition-root`; add `specKind?: "architecture" | "feature"` on spec entries. Preserve root-guide/docs-entry/runtime-entry/spec roles and existing callers. selectReadingPack(files,graph) remains its public signature, maximum 6 unique files.

- [ ] Test category: nested `services/api/tests/base.py`, `__tests__/helpers.ts`, `fixtures/sample.py`, and `test_widget.py` are never runtime candidates. `specs/current/spec.md` remains docs, not a test. Maintained `src/testing_client.py` must not be excluded just for containing the substring test.
- [ ] Fixture with root README, service README and architecture link, backend config/urls.py, backend manage.py, a highly imported tests/base.py, frontend package manifest, and a feature spec. Assert runtime-entry is manage.py (or explicit root handler if present), test helper never seated, service guide included, architecture-linked doc preferred over feature spec.
- [ ] Root guide resolves actual relative Markdown links, including linked service docs under dashboard/docs, without allowing escapes/external URLs. A directory-tree listing alone is not a resolvable link; fallback uses a service-root README identified by colocated manifest/source, not a random unrelated README.
- [ ] Run `corepack pnpm exec vitest run test/repository-graph.test.ts test/reading-pack.test.ts test/docs-context.test.ts test/agent-prompt.test.ts` and observe failures.
- [ ] Runtime precedence: explicit root handler; explicit composition_root; service manage/main/server/app/index; resolved non-test import-hub fallback with at least one incoming source import. Exclude test/fixture/generated/tooling paths before scoring, even if most imported. With no credible runtime, omit role and report that gap; do not invent one.
- [ ] Seat in order: root-guide, docs-entry, runtime-entry, composition-root if distinct, service-guide if distinct, spec; deduplicate. Prefer an available linked architecture/getting-started doc for spec, then a nonarchive baseline spec, then a feature spec explicitly labeled feature. Preserve archive rejection and missingSpec behavior. Max 6. Do not require each repository to contain all roles.
- [ ] Keep API full prompt <=32,000 characters including graph/findings/instructions. Extend fitReadingPack shortening to spec, service-guide, composition-root, runtime-entry, root-guide, docs-entry; shorten optional files to a marker/omit if needed. Every omitted/truncated item must be reported, not shown as complete. If mandatory scaffolding alone cannot fit, fail before sending.
- [ ] Agent docs mode uses the same selected roles and labels; it writes path references rather than inlining denied source. For API graph summary, prioritize selected paths and their immediate real import neighbors before alphabetical truncation at existing file/edge limits. Do not inflate graph limits to mask bad selection.
- [ ] Validate candidate services preferentially from maintained source/config/manifests; tests-only or review-tooling-only references stay explicitly “reference-only” and do not masquerade as active integrations. No live runtime claims from static references.
- [ ] Checkpack determinism, sendAllowlist/credential exclusion, and shared role behavior in CLI tests. Checkpoint.

### Task 9: Make generated plans and suggested fixes honor evidence status

**Files:** Modify `src/llm/plan.ts`, `src/llm/docs.ts`, `src/render/workPlan.ts`, `src/render/workPlanAgentPrompt.ts`, `src/render/agentAdditionsPrompt.ts`, `src/render/agentPrompt.ts`, `src/cli.ts`; tests `test/phase5-plan.test.ts`, `test/phase3-cli.test.ts`, `test/agent-prompt.test.ts`.

**Interfaces:** Add `kind: "verify" | "remediate"` to new provider/verified work-plan tasks. Do not introduce task IDs, `dependsOn`, or a scheduling engine. Add required `schedulingReason: string | null` on provider tasks and optional string on verified tasks, used only for later horizons. Keep existing task ID/source/day fields. New artifacts have a separate `## Triage` section built locally from excluded/unverified findings; it does not need a model schema field.

- [ ] Recorded outputs: remediation references false-positive finding => rejected; supported+false-positive mixed task => reject whole task, do not silently strip an ID and change meaning; unverified => only verify kind accepted; supported => remediate accepted; unknown ID => existing failure behavior preserved. An AI-supplied verdict field cannot modify deterministic assessment.
- [ ] Later-horizon task with no schedulingReason => rejected with clear generation-record reason, not silently shifted; valid small follow-up default expected in first window. A nonempty reason is a disclosed model claim, not proof of dependency. Existing legacy recorded outputs are updated deliberately; don't add permissive defaults that bypass new validation.
- [ ] Run `corepack pnpm exec vitest run test/phase5-plan.test.ts test/phase3-cli.test.ts test/agent-prompt.test.ts` and observe failures.
- [ ] buildWorkPlanPrompt includes assessment/reason/counterevidence and command provenance, not only original observation. selectWorkPlanPaths/Files reserves cited and assessment-evidence files plus CI relevant to CI findings before optional guides/tooling. Use ci.ts predicate for Bitbucket/GitLab, not a separate whitelist. Plan source files remain capped at 32 and prompt at 48,000 characters; current 6,000 per-file cap remains unless evidence windows replace an equally bounded prefix.
- [ ] For large evidence files whose cited line is beyond the prefix cap, include a bounded line-numbered excerpt centered on evidence (retain original source line numbers) rather than pretending the entire prefix proves the claim. Mark all omitted evidence; unavailable/denied evidence leaves finding unverified. Never override credential denial or sendAllowlist.
- [ ] Before render, `validateWorkPlanAssessments(plan,findings)` (new export in plan.ts) returns `{plan,dropped}` where unsupported tasks are removed with bounded redacted reasons; source checks HYG-05 (license absence), READY-04 (instruction length), and CTX-03 (no scoped rules) accept verify tasks only because owner policy/actual need is not established by absence/length; unknown IDs remain fatal. Combine these reasons with citation-verifier drops in WORK_PLAN_GENERATED.md. Reparse verified schema after filtering; an empty plan is valid with explanatory triage, not an excuse to fabricate tasks.
- [ ] Docs firstTasks/suggested fixes get the same supported-vs-review policy; rejected findings cannot become chores. Prompt delivery embeds the same status and instruction constraints. Add a generated docs regression where raw CI failure has deterministic counterevidence: no “add CI tests” chore appears.
- [ ] Text consistently says citation/path validation and static assessment; do not promise semantic proof. No extra provider call, no arbitrary model confidence thresholds. Checkpoint.

### Task 10: Fix applicability, scope corrections, counts, and report wording

**Files:** Modify `src/normalize/normalize.ts`, `src/normalize/corrections.ts`, `src/normalize/severity.ts`, `src/normalize/evidence.ts`, `src/cli.ts`, `src/cross/checks.ts`; modify `src/render/console.ts`, `summary.ts`, `combinedSummary.ts`, `actionPlan.ts`, `notes.ts`, `verification.ts`; tests `test/phase1-severity.test.ts`, `test/phase1-normalize.test.ts`, `test/phase1-renderers.test.ts`, `test/phase2-summary.test.ts`, `test/phase2-cross.test.ts`, `test/phase1-cli.test.ts`.

**Interface:** Use Task1 helpers everywhere actionability matters, including summary headline, index counts, combined counts, top findings, quick wins, cross-check derivation, console, and gates. JSON/findings list retains rejected leads; human views show separate reviewed/dismissed sections and status columns. `explain` prints assessment reason/counterevidence in addition to original observation.

- [x] No scoped rule files => CTX-04/05/06 become not-applicable; CTX-03 remains one missing-rules policy lead. A rule file with invalid metadata must still produce an active finding. Use the actual rule inventory, not a raw English “No rules” substring.
- [x] Entire upstream evidence outside scoped inventory => scope review, not invented root defect. If a check can be recomputed deterministically in scope (e.g. instruction-file length), use the scoped facts and mark copied-checkout evidence not-applicable. If a grouped check mixes scopes and cannot be safely split, keep unverified with an explicit raw-scope warning; do not falsely label absent capabilities supported. Ignore nested findings when deriving cross-repository consistency.
- [x] Run focused normalize/severity/render/cross tests and observe new failures.
- [x] Use explicit failure titles for known normalized checks: CI-01 “No checked-in CI configuration found”; CI-02 “Test execution in checked-in CI was not verified”; CI-03 “Lint/type checks in checked-in CI were not verified”; CTX-03 “No scoped rule files found”; CTX-04 “Scoped rule frontmatter is invalid or missing”; CTX-05 “Scoped rules are always-on”; CTX-06 “Scoped rule files exceed the size limit”. For threshold/policy titles, describe observation, not proven impact.
- [x] License absence remains a Low policy lead with owner-decision remediation; no license recommendation or auto-open-source language. Instruction length remains threshold observation, not automatic rewrite demand. Keep real credential/security warnings intact regardless of policy applicability.
- [x] For rejected CI High, console/summary/index actionable High count is0 and rejected count/section is visible; raw score remains unchanged. Verification retains original and counterevidence. Legacy1.0 JSON still explainable; no hidden suppression from plain contested metadata.
- [x] Existing summary action plans already omit contested findings; replace scattered logic with common helpers and explicit review tasks rather than leaving contradictory counts/headlines. Cross finding metadata uses repo-qualified evidence, never raw private paths.
- [x] Update deterministic goldens by reviewing each meaningful difference. No Task 10 golden required changes; raw fixtures and scanner score remain unchanged. Checkpoint.

### Task 11: Remove unsupported sampling parameters and retain safe warnings

**Files:** Modify `src/llm/provider.ts`, `src/render/onboarding.ts`, `src/cli.ts`; extend `test/phase3-provider.test.ts`, `test/phase3-render.test.ts`, `test/phase5-plan.test.ts`.

**Interface:** Keep generateStructured(provider,schema,prompt) signature; add return `warnings: Array<{type:string; message:string}>`. Normalize SDK warnings locally, maximum20 warnings, each message <=500 chars after redaction. Do not serialize arbitrary warning.value/request bodies. Existing callers must still receive output+usage.

- [x] MockLanguageModelV3 inspects doGenerate options: temperature must be undefined for all providers, not just a model-name regex. A model warning containing a generated synthetic credential-pattern string is redacted in the resulting record; do not print the original value in test failures. Usage and schema rejection behavior stay intact.
- [x] Run `corepack pnpm exec vitest run test/phase3-provider.test.ts test/phase3-render.test.ts test/phase5-plan.test.ts` and observe failures.
- [x] Remove `temperature: 0` entirely; no network capability lookup or hardcoded list of current models. Use schema validation for output contract rather than implying deterministic sampling. Await/capture AI SDK warnings from the existing generation result.
- [x] Carry normalized warnings through agents/docs and plan generation into GENERATED.md/WORK_PLAN_GENERATED.md. Record “No provider warnings” when empty; distinguish warnings from dropped claims. Maintain current provider API key/model validation and no-key previews.
- [x] No real provider run required; recorded-output tests verify metadata. Checkpoint.

### Task 12: Documentation, synthetic acceptance replay, and packaged-consumer handoff

**Files:** Modify `README.md`, `CLI.md`, `CHANGELOG.md`, `docs/privacy.md`, `src/llm/README.md`; add `test/accuracy-acceptance.test.ts`; add invented fixtures under `test/fixtures/accuracy/`; update schema artifacts through build.

**Fixture set:** `python-pipeline` (valid alias-driven Bitbucket CI, real domain/application dirs, config filenames in docs); `multi-service` (Django-style entrypoint, nested tests, frontend manifest, service README, template commands, shell-redirection hooks); `scope-boundary` (nested .git file/dir, .claude/worktrees, .next, symlink). Use fake contexts for Git metadata and source inventories; no private source or original repository names.

- [x] Write end-to-end acceptance tests against real normalization/generation/rendering with MockLanguageModelV3 at the provider boundary: false CI High not gated, real High still gated, all directory components retained, nested checkout absent from normalized context, concrete missing hook retained, placeholder/filename noise absent, right runtime/docs roles selected, false-positive task rejected, no forced temperature, warnings redacted.
- [x] Run `corepack pnpm exec vitest run test/accuracy-acceptance.test.ts` and investigate any failures without making broad unrelated changes.
- [x] Document schema1.1 metadata/defaults, scope versus raw scanner score, actionable counts, review-vs-remediation tasks, static command provenance, generated drafts' limitations, prompt limits, and provider-warning records. Keep the no-live-runs note; do not paste private audit material into `docs/llm-runs.md`. State that regression tests remain offline.
- [x] Run exactly: `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`, `corepack pnpm exec node dist/cli.js scan . --fail-on high`. All exit statuses were 0. The self-scan has no absolute target paths or matched secrets.
- [x] Pack locally only: `mkdir -p /tmp/readyrepo-accuracy-pack`; `npm pack --pack-destination /tmp/readyrepo-accuracy-pack`. Installed the tarball into a disposable consumer directory. Did not publish or change repository visibility.
- [x] Consumer checks: installed `--version`, every `--help`, single/multi scans on all invented fixtures, explain known/missing ID, deterministic agents, all agent-mode previews/prompts, API dry-runs without keys for supported providers, missing-key refusal, invalid flag combinations, and format-switch cleanup. Kept outputs outside fixtures. Tested safe overwrite refusal only; no `--force` target writes.
- [x] Compared scan JSON shape, normalized assessment/counts, raw score preservation, prompt role selection, and expected output files. Captured sanitized consumer command logs and exit codes at `/tmp/readyrepo-accuracy-pack/consumer-checks.log`.
- [ ] Optional real-sample revalidation is a separate maintainer step: obtain current authorization, use only external outputs, snapshot target status before/after, never execute target commands, and run at most the approved provider calls. API credentials are never requested in chat or embedded in scripts/logs. A Luna implementation task is not permission to reuse a previously supplied key.
- [x] Finish with `git status --porcelain`, list source/doc/schema changes and completed tasks, check artifacts for secrets, and report remaining limitations. Do not auto-commit. Hand the user concrete changes ready for review.

## Completion checklist for the Luna agent

- [ ] Each defect category has a behavioral regression that was observed failing before its fix.
- [ ] No plan/spec/private-repo example escaped into runtime code as a hardcoded special case.
- [ ] CI/missing-hook controls prove real failures still surface and gate.
- [ ] Directory acceptance applies only to component slots and remains traversal-safe.
- [ ] Scope filtering does not claim the independent upstream raw report was recomputed.
- [ ] All human/machine/action-plan/gate consumers agree about rejected findings.
- [ ] Static evidence, inferred commands, and runtime truth are clearly distinguished.
- [ ] Existing command safety/privacy behavior and 1.0 readers remain compatible.
- [ ] All required checks and packaged-consumer replay pass, or each failing check is reported accurately.
