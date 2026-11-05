# readyrepo: product and technical spec

> Name: `readyrepo` (decided). Repo: `github.com/<github-username>/readyrepo` (Cristian's personal GitHub account). npm: unscoped `readyrepo`. License: Apache-2.0.
> Author: Cristian Calabro, Engineering & AI Advisor (ccalabro.dev)
> Status: draft v0.4, 2026-10-30. Rewritten around the "open engine + private playbook" split: readyrepo wraps an existing scanner instead of building its own (evaluation in `SCANNER_EVAL.md`), and emits evidence-based findings that a private review workflow can consume. Replaces v0.3 (own 39-check rubric).
> Changelog: 2026-10-30 v0.4 first draft. 2026-10-30 v0.4 update: multi-repo scans (one review often covers several repos for one company): `scan <path...>` and `--targets`, per-repo outputs plus `index.json` and a combined summary with cross-repo findings (`AIX-*`), repo-tagged notes and verification rows (§6, §7.6, §8, §11, §12, §14).

---

## 0. How to use this document

- §1–§5: what the product is and why. Read once.
- §6–§12: the technical contract (architecture, findings format, outputs, CLI, AI layer, safety, integration). An implementing agent follows these exactly unless §17 changes them.
- §14: the phased plan. Give the agent **one phase at a time**, with this whole file. A phase is done only when all its acceptance criteria pass.
- **[DECIDE]** marks an open question for Cristian (collected in §17). A default is always given so work can start.
- **[PLACEHOLDER]** must be filled with real measured data. Never invent numbers.
- This file is safe to commit to the public repo. Private material (the review playbook, its checklist text, case-study notes, pricing) lives in `PRIVATE_PLAYBOOK_NOTES.md`, which **must not** be copied into the public repo.

---

## 1. Summary

`readyrepo` is a small open-source command-line tool that answers two questions about a codebase:

1. **"Is this repo ready for AI coding agents, and what should we do first?"**
   readyrepo runs an established open-source scanner (harness-score, MIT) in-process, then turns its output into **evidence-based findings**: each one cites a `file:line` or an exact command and its output, carries a Critical/High/Medium/Low severity, and can be re-checked by anyone. It ends with a **founder-readable decision summary**: what matters, what to do in the next 30/60/90 days, and what a scan can't see.
2. **"How does a new person, or a new agent, get productive here?"**
   An optional AI layer (bring your own OpenAI, Anthropic or xAI key, via the Vercel AI SDK) drafts onboarding docs for people and short agent files for tools: `AGENTS.md`, a thin `CLAUDE.md`, and scoped `.cursor/rules/*.mdc`. Every path and command it cites is verified against the repo; anything that can't be verified is dropped.

readyrepo does **not** have its own scoring rubric. It reports the wrapped scanner's score and level as that scanner's result, credits it, and adds the parts the scanners don't do.

One-line pitch:

> **Turn an agent-readiness scan into findings you can verify and decisions a founder can act on, then draft the onboarding docs and agent files the repo is missing.**

**Open engine, private playbook.** readyrepo is the public engine. Cristian's paid reviews use a private workflow that calls readyrepo as one checklist area ("AI readiness"), re-verifies its leads, and writes the client report. The public repo contains no private templates, prompts, pricing or client material. Reports and generated files are neutral; ccalabro.dev appears only in the README footer.

---

## 2. Decisions so far

| Topic          | Decision (date)                                                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name, account  | `readyrepo`, Cristian's personal GitHub, unscoped npm (2026-10-29)                                                                                   |
| License        | Apache-2.0 (2026-10-29)                                                                                                                              |
| AI providers   | OpenAI, Anthropic, xAI via the Vercel AI SDK (2026-10-29/30)                                                                                         |
| Neutral output | no author, link or offer in reports or generated files; link only in the README footer (2026-10-29)                                                  |
| Stack          | TypeScript, Node ≥ 20, `npx readyrepo`, Biome                                                                                                        |
| Scoring        | **wrap an existing scanner, don't build one** (2026-10-30); harness-score chosen (§4, `SCANNER_EVAL.md`)                                             |
| Split          | open engine (this repo) + private playbook (Cristian's review workflow) (2026-10-30)                                                                 |
| Publishing     | the coding agent never publishes to npm, never makes the repo public, never creates release tags or Marketplace listings. Cristian does those steps. |

---

## 3. Problem and users

**Users.** (a) Advisors and reviewers who need a fast, verifiable first look at a codebase's readiness for coding agents (Cristian is the first user). (b) Engineering leads and founders who receive the summary. (c) Open-source maintainers who want agent-friendly repos and onboarding docs.

**The problem.**
- Agents do poorly in repos without a fast way to verify a change (tests, lint, type checks, one setup command). The model is the part a team can't change; the repo is the part it can.
- Teams are told to "add an AGENTS.md" and often generate one with `/init`. Gloaguen et al. (ETH Zurich / LogicStar.ai, arXiv:2602.11988, 2026) found context files didn't significantly improve task success on average, raised inference cost by more than 20%, and LLM-generated files did worse than developer-written ones. Instructions _were_ followed, so the useful content is concrete, non-obvious rules (which package manager, which commands, which conventions differ from defaults). Generated files did help when a repo had no other docs.
- Existing scanners give a score with one-line evidence. A reviewer still has to re-check every result by hand, and a founder still gets a number instead of decisions.

**What readyrepo is for:** turn scanner output into re-checkable evidence and a plain-language decision summary, keep agent files short, and put overviews in human docs.

---

## 4. What we wrap vs what we add

Full evaluation with commands, pinned commits and per-fact results: `SCANNER_EVAL.md`. Market research: `COMPETITORS.md`.

**Evaluation (run 2026-10-30 on `expressjs/express@1c6f1b0` and `fastapi/fastapi@79cab5b`, 9 facts checked by hand):**

| Scanner                         | License    | Wrong results                           | Notes                                                                                                                            |
| ------------------------------- | ---------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **harness-score 1.8.3**         | MIT        | **1** (missed `Readme.md` casing)       | Typed library API (`buildReport`), zero runtime deps, stable check ids, evidence names the matched file, no network. **Chosen.** |
| microsoft/agentrc               | MIT        | 2 (Ruff in `pyproject.toml`, `uv.lock`) | Evidence lists candidate files, not matches; heavy deps; pre-release. Possible second adapter later.                             |
| kodustech/agent-readiness 0.1.3 | MIT        | 5                                       | npm release 7 months behind the repo.                                                                                            |
| ambient-code/agentready         | MIT        | 3                                       | Python runtime; calls `api.github.com` during the scan.                                                                          |
| use-charter/charter             | Apache-2.0 | 0 of few checks                         | Writes a report into the target by default; rubric asks for its own CI gate.                                                     |

**We wrap (harness-score, pinned exact version):** detection of agent context files, scoped rules, skills, subagents, hooks, MCP config hygiene; test runner, linter, type checker, formatter, test files; CI running tests and static checks; pre-commit; `.gitignore`, `.env` files, lockfile, license; credential signatures in harness files. Its score (`earned/max`, percent) and level (L0–L4) are shown verbatim, labelled "harness-score result", with a link to its docs.

**We add:**
1. **Evidence resolution.** Each scanner result becomes a finding with at least one `file:line` or an exact command plus its output, so it can be re-run (§7).
2. **A correction pass.** Known scanner misses are re-checked (e.g. case-insensitive README). Disagreements are recorded as `contested` with both sides, never silently flipped, and reported upstream.
3. **Severity and grouping** in the Critical/High/Medium/Low scale reviewers use, with a mapping table (§7.3), and harness-only artifacts (skills, subagents, hooks) kept as Low.
4. **A few supplementary, unscored checks** that matter for agents and that harness-score lacks (§7.4), e.g. "commands named in `AGENTS.md` exist".
5. **Founder decision summary** with a 30/60/90-day sequence (§8.2).
6. **Onboarding docs and agent files** with verified citations (§9).
7. **Machine-readable outputs for review workflows:** findings JSON, notes lines, verification rows (§8, §11).

**Not doing:** our own score or rubric; more languages than the wrapped scanner supports; a web dashboard; auto-PRs to scanned repos.

---

## 5. Non-goals (v1)

- No own scoring rubric. If harness-score changes its scoring, readyrepo reports the new result; readyrepo's severity mapping is versioned separately.
- Never runs the target's code, tests, install scripts or build. All analysis is static.
- Never writes into the target repo by default (§10). `--write` is explicit and refuses to overwrite without `--force`.
- No hosted service, accounts or telemetry.
- Not a SAST tool or secret scanner replacement; credential findings are hygiene signals from the wrapped scanner.
- A monorepo counts as one repo: one target, one set of findings. No splitting into workspace packages in v1 (later idea).
- No team or process metrics (review culture, DORA). The summary lists them under "What this scan can't see".
- No claim that following the summary makes agents measurably better.

---

## 6. Architecture

```
targets (one path, several paths, or --targets file)   ── loop: one failing repo is recorded in index.json, the rest continue
   │
   ▼  for each target repo (read-only)
   │
   ├─▶ adapters/harness-score  ── buildReport() in-process ──▶ raw report (JSON)
   │
   ├─▶ facts/      (git, manifests, commands, agent files; read-only)
   │
   ▼
normalize/  ──▶ resolve evidence (file:line | command+result) ──▶ correction pass ──▶ severity map
   │
   ├─▶ supplementary checks (unscored, §7.4)
   ▼
findings.json  ──▶ renderers: summary.md · notes.txt · verification.md · console
   │
   └─▶ (optional, AI) docs/ + agents/  ──▶ citation verifier ──▶ GENERATED.md

all per-repo findings + facts (multi-target only)
   ▼
cross/  ──▶ cross-repo checks (§7.6) ──▶ index.json · summary.md (combined) · notes.txt · verification.md (combined)
```

**Layout**

```
src/
  cli.ts                 commander entry: scan, agents, docs, explain
  adapters/
    types.ts             ScannerAdapter interface (id, version, run(ctx) → RawResult)
    harness-score.ts     calls harness-score's buildReport; strips absolute paths
  facts/                 repoContext (read-only file access, git rev-parse/ls-files/log), commands, agentFiles
  normalize/
    evidence.ts          resolvers per check id → EvidenceItem[]
    corrections.ts       known-miss re-checks → contested findings
    severity.ts          check id → severity table (versioned: mappingVersion)
    supplementary.ts     §7.4 checks
  targets.ts             parse paths / --targets file, validate names, resolve commits
  cross/                 cross-repo checks (§7.6) and the combined index and summary
  findings/schema.ts     zod schemas; build emits schema/findings.schema.json and schema/index.schema.json
  render/                summary.ts, notes.ts, verification.ts, console.ts
  llm/                   provider.ts (AI SDK), docs.ts, agents.ts, verifier.ts, redact.ts
test/fixtures/           small synthetic repos + recorded raw outputs
```

**Stack:** Node ≥ 20, TypeScript strict, ESM, pnpm, tsup, vitest, Biome, commander, zod, fast-glob, yaml, smol-toml, picocolors; `harness-score` pinned to an exact version (no `^`). Phase 3 adds `ai`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/xai`. Any other runtime dependency needs a stated reason.

**Adapter contract.** `ScannerAdapter { id: string; version: string; run(ctx: RepoContext): Promise<RawResult> }`. `RawResult` keeps the scanner's own JSON untouched (minus absolute paths) so it can be saved as `raw/<scanner>.json`. A second adapter (e.g. agentrc) can be added later without changing the findings format; v1 ships one.

---

## 7. Findings format (the core contract)

### 7.1 Finding

`findings.json` is the source of truth; every renderer reads only this file.

```json
{
  "schemaVersion": "1.0",
  "tool": { "name": "readyrepo", "version": "0.1.0", "mappingVersion": "2" },
  "scanners": [
    {
      "id": "harness-score",
      "version": "1.8.3",
      "score": { "earned": 59, "max": 105, "percent": 56 },
      "level": "L0 Unharnessed"
    }
  ],
  "repo": {
    "name": "fastapi",
    "commit": "79cab5bed28b24d92c185d236feb33f5783dfeb3",
    "shallow": false,
    "dirty": false
  },
  "generatedAt": "2026-10-30T15:10:00Z",
  "findings": [
    {
      "id": "AIR-M1",
      "area": "ai-readiness",
      "title": "CI doesn't run lint or type checks, so agent changes can pass CI unchecked",
      "observation": "Workflows run the test suite but no lint or type-check step; Ruff runs only as a pre-commit hook, which contributors and agents can skip.",
      "severity": "Medium",
      "status": "lead",
      "evidence": [
        {
          "kind": "command",
          "command": "rg -n \"ruff|mypy\" .github/workflows",
          "result": "(no output)"
        },
        {
          "kind": "file",
          "path": ".pre-commit-config.yaml",
          "line": 25,
          "excerpt": "- id: local-ruff-check"
        }
      ],
      "reproduce": "rg -n \"ruff|mypy\" .github/workflows",
      "days": { "low": 0.5, "high": 1 },
      "source": { "scanner": "harness-score", "check": "CI-03" },
      "remediation": "Add a lint and type-check job to the PR workflow.",
      "contested": null
    }
  ],
  "strengths": [
    {
      "title": "mypy strict mode",
      "evidence": [
        {
          "kind": "file",
          "path": "pyproject.toml",
          "line": 224,
          "excerpt": "strict = true"
        }
      ],
      "source": { "scanner": "harness-score", "check": "SNS-03" }
    }
  ],
  "observations": [],
  "notAssessed": [
    "Review culture for agent-written PRs",
    "Which data may go to which AI provider"
  ]
}
```

Rules:
- `severity` ∈ `Critical | High | Medium | Low`. IDs are `AIR-` + the severity letter + a running number (`AIR-C1`, `AIR-H1`, `AIR-M1`, `AIR-L1`); the letter must match the severity.
- `area` is always `ai-readiness`. Never `ai` (that name belongs to checks of whether a product's AI matches its pitch, a different question).
- `status` is always `lead` when readyrepo writes it. Only a human or a review workflow promotes it to `verified`. Scanner and AI output is a lead, not evidence.
- `evidence` has ≥ 1 item. Kinds: `file` (`path`, `line` ≥ 1, optional `excerpt` ≤ 120 chars), `command` (`command`, `result`, both verbatim, result trimmed to ≤ 300 chars), `absence` (a `command` whose empty output proves something is missing). If a resolver can't produce one, the finding gets `"evidence": [{ "kind": "scanner", "text": "<scanner evidence sentence>" }]` and `evidenceQuality: "scanner-only"`; renderers flag it.
- `reproduce` is one shell command, run from the repo root, read-only (`git`, `rg`, `ls`, `cat`, `sed -n`, `wc`), that reproduces the main evidence. Never a command that installs, builds or executes repo code.
- `days` is optional: engineer-days as a range in half-day steps, for an engineer familiar with the code using coding agents. Default estimates live in the severity table; omit when unknown.
- `excerpt` and `result` must never contain a secret. If a line matches a secret pattern, the excerpt becomes `"<redacted: matches <rule>>"`.
- Paths are repo-relative POSIX. No absolute paths, usernames or hostnames anywhere in any output.
- Output is deterministic: same commit + same versions → byte-identical files except `generatedAt`.

### 7.2 Strengths, observations, not assessed

- `strengths`: passed checks worth stating ("what's in good shape"), each with evidence.
- `observations`: informational, no severity (e.g. "Detected harnesses: codex, antigravity"; "Skills present: 1").
- `notAssessed`: fixed list of what a static scan can't see, plus any skipped scanner checks.

### 7.3 Severity mapping (mappingVersion 2, harness-score 1.8.x)

| harness-score checks                                                                                                   | Failed → severity                                    | Default days | Why                                                   |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------ | ----------------------------------------------------- |
| HYG-06 credential signatures in harness files; HYG-04 / HYG-08 credentials in MCP config; HYG-03 real `.env` committed | **Critical**                                         | 0.5–1        | Secrets an agent (or anyone with read access) can see |
| SNS-01 test runner; SNS-05 test files                                                                                  | **High**                                             | 2–5          | Agents can't verify their own changes                 |
| CI-02 CI runs tests                                                                                                    | **High**                                             | 0.5–2        | Important feedback, usually a small workflow addition |
| CI-01 no CI; CI-03 no lint/type checks in CI; SNS-02 linter; SNS-03 type checking                                      | **Medium** (High if both SNS-01 and CI-02 also fail) | 0.5–2        | Weak feedback loop                                    |
| CTX-01 / CTX-02 agent context file; HYG-07 lockfile; HYG-02 `.env` in `.gitignore`                                     | **Medium**                                           | 0.5–1        | Agents guess commands and versions                    |
| CTX-03…CTX-08, SNS-04, CI-04, HYG-01, HYG-05, CTX-07 README                                                            | **Low**                                              | 0–0.5        | Housekeeping                                          |
| SKL-_, AGT-_, HKS-* (skills, subagents, hooks)                                                                         | **Low**, grouped into one finding                    | 0–1          | Useful harness extras, not prerequisites              |

Unknown check ids (a newer scanner version) map to `Low` with `observation` noting "unmapped check"; a test fails if the pinned version has unmapped ids.

### 7.4 Supplementary checks (unscored, readyrepo-native)

At most six in v1, each producing findings in the same format and labelled `source.scanner: "readyrepo"`:
1. **Commands in agent files exist.** Every command in `AGENTS.md`/`CLAUDE.md`/rules maps to a script/target in `package.json`, `pyproject.toml`, `Makefile` or `justfile`. Medium.
2. **One verification sequence is discoverable.** A test, lint and type-check command can be found from manifests (feeds `agents`). Medium if none.
3. **Single-test command.** A way to run one test file is discoverable. Low.
4. **Agent file size.** `AGENTS.md` > 150 lines or > 32 KiB total along any path. Low.
5. **CLAUDE.md drift.** Both files exist and `CLAUDE.md` doesn't import `@AGENTS.md`. Low.
6. **Setup command.** One documented setup command (README or manifest). Low.

### 7.5 Correction pass

`corrections.ts` holds re-checks for known scanner misses, each with a test fixture and an upstream issue link (filed by Cristian, not the agent). v1 starts with: README casing (`Readme.md`, `readme.md`). When the re-check disagrees, the finding keeps the scanner's result and sets `contested: { by: "readyrepo", evidence: [...] }`; renderers show both. A contested finding never appears in the summary's top items.

### 7.6 Cross-repo findings (multi-target runs only)

Computed from the per-repo findings and facts, never by re-scanning. Same finding shape as §7.1, with these differences:
- IDs use the prefix `AIX-` (`AIX-H1`, `AIX-M1`, `AIX-L1`); never Critical (a Critical problem is always a finding in a specific repo).
- Every evidence item carries `"repo": "<name>"`, and the finding cites **at least one evidence item from each repo involved**, including repos where something is missing (as an `absence` command run in that repo). `reproduce` is the command for the first repo; each evidence item has its own command.
- An extra field `repos: ["api", "web"]` lists the repos involved.

v1 checks (deterministic, at most five):
1. **Agent instructions in some repos but not others.** Root `AGENTS.md`/`CLAUDE.md` present in ≥ 1 repo and missing in ≥ 1. Medium.
2. **Inconsistent verification setups.** Test runner, linter, type checker or CI-runs-tests present in some repos and missing in others (from harness-score SNS-01/02/03 and CI-02). Medium if any repo lacks tests in CI, else Low.
3. **Shared library or contract repo without docs.** A target with role `lib`, `shared`, `contracts`, `schema` or `sdk` has no README or no agent instructions file. Medium. Runs only when roles are given.
4. **No guide to how the repos fit together.** No repo's README, `AGENTS.md` or `docs/` mentions the other repos by name (checked with `rg -il "<other-name>" README* AGENTS.md docs` in each repo). Low.
5. **Toolchain drift.** Different pinned Node or Python versions across repos (`.nvmrc`, `.node-version`, `engines.node`, `.python-version`, `requires-python`). Low.

---

## 8. Outputs

### 8.0 Targets

```bash
readyrepo scan <path>                          # single repo: unchanged
readyrepo scan <path> <path> ... --out <dir>   # several repos
readyrepo scan --targets targets.yaml --out <dir>
```

`--targets` takes YAML or JSON (by extension):

```yaml
company: acme # optional; used in the combined summary title
targets:
  - name: api # required, [a-z0-9._-]+, unique; "cross-repo" is reserved
    path: ../targets/acme-api # required; relative to the targets file
    commit: 3f2a9c1… # optional; if set, the run fails that target unless HEAD matches
    role: api # optional: api | web | mobile | infra | lib | shared | contracts | schema | sdk | other
  - name: web
    path: ../targets/acme-web
    role: web
```

Without a targets file, names come from directory basenames (duplicates are a usage error, exit 2). Paths given on the command line and in `--targets` can't be mixed. A target that fails (not a git repo, unreadable, commit mismatch, scanner error) is recorded in `index.json` under `errors` and the run continues with the others.

### 8.1 Files

**Single target** (one path, no `--targets`): exactly as below; nothing changes.

`readyrepo scan <target> --out <dir>` writes to `<dir>` (default `./readyrepo-out/<repo-name>/` under the **current working directory**, never inside the target unless `--out` points there):

| File                     | Content                                           | Format flag    |
| ------------------------ | ------------------------------------------------- | -------------- |
| `findings.json`          | §7, always written                                | `json`         |
| `summary.md`             | founder decision summary (§8.2)                   | `md`           |
| `notes.txt`              | one notes line per finding (§8.3)                 | `notes`        |
| `verification.md`        | verification rows (§8.4)                          | `verification` |
| `raw/harness-score.json` | the scanner's own report, absolute paths stripped | always         |

`--format json,md,notes,verification` selects files (default `json,md`). The console view prints severity counts and the top three findings.

**Several targets** (≥ 2 paths, or `--targets`): `--out` defaults to `./readyrepo-out/`.

```
<out>/
  index.json            every target: name, role, commit, shallow, scanner versions, counts by severity, status; plus errors[]
  summary.md            combined founder/buyer summary (§8.5)              [md]
  cross-repo.json       cross-repo findings (§7.6)                         [json]
  notes.txt             all repos' notes lines + cross-repo lines (§8.3)   [notes]
  verification.md       all repos' rows + cross-repo rows (§8.4)          [verification]
  <name>/               per-repo files, same names and content as a single-target run
```

`index.json` (schema in `schema/index.schema.json`):

```json
{
  "schemaVersion": "1.0",
  "tool": { "name": "readyrepo", "version": "0.1.0", "mappingVersion": "2" },
  "company": "acme",
  "generatedAt": "2026-10-30T15:10:00Z",
  "repos": [
    {
      "name": "api",
      "role": "api",
      "dir": "api",
      "commit": "3f2a9c1…",
      "shallow": false,
      "dirty": false,
      "scanners": [
        {
          "id": "harness-score",
          "version": "1.8.3",
          "score": { "earned": 59, "max": 105, "percent": 56 },
          "level": "L0 Unharnessed"
        }
      ],
      "counts": { "Critical": 0, "High": 1, "Medium": 3, "Low": 4 },
      "status": "ok"
    }
  ],
  "crossRepo": { "counts": { "High": 0, "Medium": 1, "Low": 2 } },
  "errors": [
    {
      "name": "infra",
      "path": "../targets/acme-infra",
      "code": "not-a-git-repo",
      "message": "No .git directory found"
    }
  ]
}
```

### 8.2 Founder decision summary (`summary.md`, deterministic, no LLM)

Plain English, first screen readable by a non-engineer, no jargon without a gloss, no marketing tone.
1. **Headline:** one of _Ready for coding agents_ (no Critical/High), _Partly ready_ (High present), _Not ready_ (Critical present), plus one sentence why.
2. **Three decisions to make**, each tied to finding IDs (e.g. "Decide whether agents may open PRs before CI runs lint and type checks (AIR-M1)").
3. **Top findings** (max 5, Critical → Low, then by days), each with its evidence in `code`.
4. **What's in good shape** (max 5 strengths with evidence).
5. **30/60/90 sequence:** Days 1–30 Critical/High, 31–60 Medium, 61–90 Low and agent-file upkeep; each line lists IDs and days.
6. **What this scan can't see** (`notAssessed`).
7. Footer: commit, readyrepo and harness-score versions, mappingVersion, "Scanner results are leads; re-run the commands in findings.json to check them." No author, link or offer.

### 8.3 Notes lines (`notes.txt`)

One line per finding, then strengths, in this exact shape, for review workflows that collect observations line by line:

```
[ai-readiness] <title> | <evidence> | <severity> | <days>
```

- `<evidence>`: the evidence items joined with `; `, each as `path:line` or `` `command` → result ``.
- `<days>`: `low-high`, one number, or `?`. Strengths end with `| good shape | 0`.
- A literal `|` inside any field (for example in a command) is written as `\|`, so every line splits into exactly four fields.
- Scanner-only evidence is prefixed `scanner says:`. Contested findings end with ` (contested)`.
- Never emits report sections, headings or Markdown blocks; one plain line each.
- **Several targets:** the area tag names the repo, `[ai-readiness:<name>]`, and cross-repo findings use `[ai-readiness:cross-repo]`. Evidence in cross-repo lines prefixes each item with its repo (``web: `ls AGENTS.md CLAUDE.md` → (no output); api: AGENTS.md:1``). Single-target lines keep the plain `[ai-readiness]` tag. The line still has the same four `|`-separated fields.

### 8.4 Verification rows (`verification.md`)

A Markdown table a reviewer can paste into a verification log:

```
| # | Claim | Where | Command / file | Result |
|---|---|---|---|---|
| 1 | CI doesn't run lint or type checks | AIR-M1 | `rg -n "ruff\|mypy" .github/workflows` | (no output) |
```

One row per evidence item. Header lines above the table: repository name, commit, shallow yes/no, readyrepo/harness-score versions, "run from the repo root".

**Several targets:** the same five columns. `Where` becomes `<name> · <ID>` (e.g. `api · AIR-M1`, `cross-repo · AIX-M1 (web)`), and each command runs from the root of the repo named in `Where`. The header lists every repo with its commit and shallow status.

### 8.5 Combined summary (several targets, deterministic, no LLM)

Same tone rules as §8.2.
1. **Headline** for the whole set (the worst per-repo headline), one sentence why.
2. **Table across repos:** Repo | Role | Commit (short) | harness-score result | Critical | High | Medium | Low | Headline. Failed targets appear as a row with the error.
3. **Cross-repo findings** (§7.6), each with evidence from every repo involved.
4. **Three decisions** for the company, tied to `AIX-` and `<name> · AIR-` IDs.
5. **Top findings per repo** (max 3 each), linking to `<name>/summary.md`.
6. **30/60/90 sequence** across repos, same rules as §8.2.
7. **What this scan can't see**, plus any targets not scanned. Footer: versions, mappingVersion, "results are leads".

---

## 9. AI layer: onboarding docs and agent files

### 9.1 Commands

- `readyrepo agents <target> --no-llm` (Phase 2): deterministic starter agent files from facts only.
- `readyrepo agents <target> --provider <openai|anthropic|xai> --model <id>` and `readyrepo docs <target> --provider … --model …` (Phase 3).
- Both write to `<out>/agents/` and `<out>/docs/onboarding/`. `--write` copies into the target only when asked, prints a diff per file and refuses to overwrite without `--force`.
- `--dry-run` prints the exact file list and token estimate and sends nothing. Without `--yes`, the CLI shows the estimate and asks before sending.

### 9.2 Agent files (rules from the research in §3 and tool docs in §18)

- `AGENTS.md` is the single source of truth. Target ≤ 60 lines, hard limit 150. Sections only if they have content: `## Commands` (setup, test, single test, lint, typecheck, build: only those that exist), `## Conventions that differ from defaults`, `## Boundaries` (generated folders, files not to touch, migrations, secrets), `## Before you finish` (verification sequence). No directory tour, no stack essay.
- `CLAUDE.md`: first line `@AGENTS.md`, Claude-specific notes only if needed.
- `.cursor/rules/*.mdc`: scoped rules only (`alwaysApply: false`, with `globs`), e.g. tests, migrations. Cursor reads `AGENTS.md`, so no always-on rule.
- Nested `AGENTS.md` only for monorepo packages whose commands differ from the root (Codex reads them top-down under a 32 KiB default budget).
- `--no-llm` fills `Commands`, `Boundaries` (detected generated/vendor folders) and `Before you finish`, and leaves a commented prompt under Conventions.
- Every generated file starts with `<!-- Drafted by readyrepo vX.Y.Z on YYYY-MM-DD. Review and edit before committing. -->`.

### 9.3 Onboarding docs (people, not agents)

- `ARCHITECTURE.md`: purpose paragraph; components table (name, path, responsibility); a Mermaid module diagram generated deterministically from imports/folders; 1–3 main flows, each step citing `path:line`; external services from dependencies and env var names; "What this document doesn't know".
- `FIRST_WEEK.md`: Day 1 setup (verified commands only); a reading path of 8–15 files with one line each; first small tasks derived from findings (e.g. "add a lint job to CI, AIR-M1"); a "who to ask" placeholder.
- `DECISIONS.md` (optional, `--decisions`): 3–6 inferred decision records, status `Inferred, please confirm`, each with ≥ 2 cited files.

### 9.4 Providers and verification

- Vercel AI SDK (`ai`) with `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/xai` behind one `LlmProvider` interface. API keys from the standard env vars (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY`). Model is required; no hidden default model. **[DECIDE]** recommended model per provider for the README.
- Use structured output (zod schemas) for every LLM call; docs are rendered from the structured result, not free text.
- **Citation verifier:** every `path`, `path:line` and command in LLM output is checked against the repo. Unverifiable claims are dropped and listed in `GENERATED.md` ("dropped: 3 claims, reasons…"). Commands must exist per §7.4 check 1.
- `GENERATED.md` records provider, model, token counts, files sent, claims dropped and what a human should review.

---

## 10. Safety and privacy

- **Read-only target.** readyrepo reads files and runs only `git rev-parse`, `git ls-files`, `git log` and `git status --porcelain`. harness-score runs in-process as a library. No other process is spawned. A test hashes the fixture tree before and after `scan`, `agents` and `docs` (without `--write`) and asserts it is unchanged.
- **No network** in `scan`, `explain` and `agents --no-llm`. A test stubs `fetch`, `http`, `https`, `net` and `dns` and fails on any call.
- **Secrets.** Never print, log, store or send a matched value. Evidence shows `path:line` and the rule id only; excerpts on matching lines are replaced by `<redacted: …>`. Test: plant fake secrets (built at runtime by string concatenation, never committed as literals) and assert no output file contains them.
- **What may go to an LLM.** Nothing unless the user runs `agents`/`docs` with a provider and confirms (or passes `--yes`). Hard-deny list, never read for LLM input: `.env*` (except `.env.example`/`.env.sample`, sent as keys only), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_ed25519*`, `.npmrc`, `.pypirc`, `.netrc`, `credentials*`, `secrets.*`, `*.tfstate*`, `.aws/`, `.ssh/`, any file with a credential finding, binaries, anything git-ignored. Everything else passes a redactor. `sendAllowlist` in `readyrepo.config.yaml` restricts sending further.
- **Neutral output.** No author, link, offer or promotion in any output; only `Drafted by readyrepo vX.Y.Z`.
- `docs/privacy.md` states all of this in plain language.

---

## 11. Integration contract for private review workflows

readyrepo knows nothing about any specific review repo and must not reference one. This section is the public contract a review workflow can rely on. (Cristian's own workflow adds a thin "AI readiness" checklist on its side; the suggested text for it is in `PRIVATE_PLAYBOOK_NOTES.md`, Appendix A, which stays out of the public repo.)

**Invocation.** A review usually covers every repo in scope for one company. The review agent writes a targets file (§8.0) in its own workspace, with each repo checked out at a fixed commit, and runs readyrepo once:

```bash
npx -y readyrepo@<pinned-version> scan --targets <review-dir>/targets.yaml \
  --out <review-evidence-dir>/ai-readiness \
  --format json,notes,verification,md
```

A single repo can still be scanned with `scan <target-path>` (single-target layout, §8.1). No API key, no network beyond fetching the pinned package (or a local install), no writes to any target. Exit codes: `0` scan complete; `1` complete with Critical findings (only with `--fail-on critical`); `2` usage error; `3` single target not a git repo or unreadable; `4` several targets, at least one failed (others written; see `index.json` `errors`).

**What the workflow gets.**
- `findings.json`: the machine-readable source (§7). Fields a workflow may rely on: `id`, `area`, `severity`, `title`, `observation`, `evidence`, `reproduce`, `days`, `status`, `contested`.
- `notes.txt`: lines in the `[area] observation | evidence | severity | days` shape (§8.3), ready to append to a notes file as leads.
- `verification.md`: rows `# | Claim | Where | Command / file | Result` (§8.4), with the exact commands to re-run.
- `summary.md`: optional founder view; a workflow that has its own report template ignores it.
- Several targets: `index.json` (repos, commits, counts, errors) for the scope table; top-level `notes.txt` and `verification.md` cover all repos, tagged by repo name; `cross-repo.json` holds `AIX-*` findings.

**Guarantees.** readyrepo never emits report sections or headings meant for a client report; mapping findings into a report is the workflow's job, after re-verification. Every finding is `status: lead`. Commands are read-only and run from the repo root. No secrets in any file. Severity scale and ID letters match `Critical/High/Medium/Low` and `C/H/M/L`. `schemaVersion` follows semver: fields are only added in minor versions; renames or removals bump the major, and the CHANGELOG says so.

**Naming.** The area is `ai-readiness` ("is the repo ready for coding agents"). It is distinct from an AI-claims check ("does the product's AI match what the company says"). Workflows should keep both and not merge them.

**Flow in a review (informative).** 1) the workflow runs readyrepo; 2) appends `notes.txt` lines as leads; 3) re-runs each `reproduce` command and opens each `file:line`; 4) copies confirmed rows from `verification.md` into its verification log; 5) writes findings in its own report format, re-numbered in its own ID scheme, with its own cost rules. readyrepo's `days` are a hint only.

---

## 12. Testing

- **Fixtures** (`test/fixtures/`, plain folders, git history created in temp dirs): `empty`, `js-minimal`, `ts-strong` (AGENTS.md with valid commands, CI with lint/type/test), `py-strong` (ruff + mypy strict + pytest + `uv.lock`), `agent-file-drift` (AGENTS.md naming a missing script; CLAUDE.md without import), `readme-casing` (`Readme.md`), `planted-secrets` (built at test time), and `multi-repo/` (a targets file over `api` = `py-strong`, `web` = `js-minimal` without agent files, `shared` with role `lib` and no README, plus one path that isn't a git repo). Expected: all three cross-repo checks 1–3 fire with evidence from each repo involved, the broken target lands in `errors`, exit code 4, and single-target output for `py-strong` is byte-identical to scanning it alone.
- **Golden files** per fixture for `findings.json`, `notes.txt`, `verification.md`, `summary.md`; `UPDATE_GOLDEN=1` refreshes them.
- **Adapter contract test:** runs the pinned harness-score on each fixture and asserts every check id is in the severity table (§7.3).
- **Evidence test:** every finding has ≥ 1 evidence item; every `file` item points to an existing line; every `reproduce` command, run in the fixture, gives the recorded result.
- **Safety tests:** read-only hash test, no-network test, no-secrets test (§10).
- **LLM tests** (Phase 3): provider calls mocked with recorded structured outputs; verifier drops planted fake paths and commands.
- **Self-check:** CI runs `readyrepo scan .` on this repo and fails on any Critical or High finding.
- CI matrix: ubuntu, macos, windows; Node 20 and 22.

---

## 13. Showcase and demo style

Modelled on a pinned-commit due-diligence sample: every claim names the commit and can be re-checked with one command.

- `examples/<repo>/` holds `findings.json`, `summary.md`, `verification.md` and a short `README.md` with the upstream URL, the full commit hash, the commit date, the readyrepo and harness-score versions, and the command used.
- Start with the two evaluation repos (`expressjs/express@1c6f1b0…`, `fastapi/fastapi@79cab5b…`, both MIT), then one TS app and one mixed stack (**[DECIDE]** e.g. `honojs/hono`, `fastapi/full-stack-fastapi-template`). Re-check licenses before copying any content into `examples/`.
- Before/after for agent files: fork to Cristian's account, run `agents`, Cristian edits, commit on a branch in the fork, re-scan. Record what Cristian changed and why. State plainly that adding files a scanner checks for raises its score by construction; the after scan shows gaps were closed, not that agents work better.
- **Multi-repo example:** one public company with separate repos, e.g. `saleor/saleor` (api, Python) + `saleor/saleor-dashboard` (web, TypeScript), both BSD-3-Clause, which also ties in with the Saleor sample review. `examples/saleor-multi/` holds the targets file, `index.json`, the combined summary and `verification.md` at pinned commits. **[DECIDE]**
- No pull requests to upstream projects unless Cristian decides to open one.

**README outline:** name and pitch; badges (CI, license); quick start (`npx readyrepo scan .`); what it wraps and what it adds (credit harness-score); sample output **[PLACEHOLDER: real output from `examples/`]**; findings format and the review-workflow outputs (§8, §11); AI features (what is sent, `--dry-run`, providers); privacy; why agent files stay short (§3); comparison (brief, honest, links `docs/scanner-evaluation.md`); contributing; License: "Apache-2.0. See [LICENSE](LICENSE)."; footer, the only mention of the author: "Built by Cristian Calabro, Engineering & AI Advisor. [ccalabro.dev](https://ccalabro.dev)."

---

## 14. Delivery phases

Each phase is sized for one or two weekends with a coding agent. The agent stops after each phase and reports against its acceptance criteria.

### Phase 0: Skeleton and scanner spike (1 weekend)

Scope: repo scaffold (pnpm, TypeScript strict, tsup, vitest, Biome, commander), `LICENSE` (Apache-2.0, `Copyright 2026 Cristian Calabro`), `NOTICE` (readyrepo copyright + harness-score MIT attribution), `package.json` (`"license": "Apache-2.0"`, `bin: readyrepo`, `engines.node >= 20`, no `"private": true`), CI (lint, typecheck, test on the OS matrix), short `AGENTS.md` (≤ 60 lines) and `CLAUDE.md` (`@AGENTS.md`). Spike: add `harness-score` at an exact version, implement `adapters/harness-score.ts` calling its library API on the `ts-strong` and `py-strong` fixtures, save the raw JSON, and list every check id it returns.
Acceptance:
- `pnpm build && node dist/cli.js --version` works; `pnpm lint`, `pnpm typecheck`, `pnpm test` pass in CI.
- `node dist/cli.js scan test/fixtures/py-strong --raw` prints harness-score's JSON with no absolute paths.
- A no-network test and a read-only hash test exist and pass for the spike.
- A short `docs/adapter-notes.md` lists the harness-score check ids, its JSON shape and anything surprising.

### Phase 1: Findings engine and review outputs (1–2 weekends)

Scope: `RepoContext` and facts; evidence resolvers for every harness-score check; severity table (§7.3); correction pass (§7.5); supplementary checks 1–3 (§7.4); zod schema + `schema/findings.schema.json`; renderers `json`, `notes`, `verification`, console; `scan` options `--out`, `--format`, `--fail-on`; **multi-target loop**: `scan <path...>`, `--targets`, per-repo dirs, `index.json` with `errors`, combined `notes.txt`/`verification.md` with repo tags (§8.0, §8.1, §8.3, §8.4); `explain <id>`; secrets redaction; fixtures (incl. `multi-repo`) and goldens.
Acceptance:
- Every finding on every fixture has resolvable evidence or is flagged `scanner-only`; the evidence test (§12) passes.
- `notes.txt` lines match `^\[ai-readiness(:[a-z0-9._-]+)?\] (?:[^|\\]|\\.)+ \| (?:[^|\\]|\\.)+ \| (Critical|High|Medium|Low|good shape) \| [^|]+$` (escaped `\|` allowed inside fields); single-target lines have no `:<name>`.
- On `multi-repo`, a failing target doesn't stop the run, `index.json` validates against its schema, and exit code is 4.
- `verification.md` rows re-run cleanly on the fixtures.
- Output is deterministic (two runs, identical bytes except `generatedAt`).
- Read-only, no-network and no-secrets tests pass. Scan of a 5k-file repo finishes in < 10 s.

### Phase 2: Founder summary and starter agent files (1 weekend)

Scope: `summary.md` (§8.2, proposal P1 folded in); **combined summary (§8.5) and cross-repo findings (§7.6), `cross-repo.json`**; supplementary checks 4–6; `agents --no-llm` (§9.2); `--write` with diff and `--force`; `readyrepo.config.yaml` (output dir, severity overrides, excluded paths, `sendAllowlist`); `docs/privacy.md`; README draft with placeholders.
Acceptance:
- Summary headline, three decisions and the 30/60/90 sequence follow the rules in §8.2 on every fixture (goldens).
- On `multi-repo`, cross-repo checks 1–3 fire, each `AIX-` finding has evidence from every repo it names, and the combined summary table lists the failed target.
- `agents --no-llm` output passes supplementary checks 1, 4 and 5 on the strong fixtures, and its commands all exist.
- Self-check: this repo has no Critical or High findings.

### Phase 3: AI layer (1–2 weekends)

Scope: `LlmProvider` over the AI SDK with OpenAI, Anthropic and xAI; `docs` and LLM-assisted `agents`; structured outputs; redactor and deny list; `--dry-run`, estimate and confirmation; citation verifier; `GENERATED.md`.
Acceptance:
- With mocked providers, all three produce valid structured output; the verifier drops planted fake paths and commands.
- `--dry-run` sends nothing (no-network test) and lists the exact files.
- One real run per provider on a fixture, by Cristian with his own keys, recorded in `docs/llm-runs.md` (model, tokens, cost). **[PLACEHOLDER]**

### Phase 4: Showcase and release prep (1 weekend)

Scope: `examples/` for the repos in §13 at pinned commits, including the multi-repo example; `docs/scanner-evaluation.md` (re-run `SCANNER_EVAL.md` at release time); README with real output; CHANGELOG; `npm pack` dry run; release checklist for Cristian.
Acceptance:
- Every claim in `examples/*/summary.md` has a row in that example's `verification.md` that re-runs at the recorded commit.
- `npm pack --dry-run` lists only intended files (no fixtures with planted secrets, no private notes).
- The agent has **not** published, made the repo public, pushed tags or created listings.

### Later ideas (not scheduled)

- **GitHub Action** (job summary, sticky PR comment, `--fail-on`), once the npm package is published by Cristian.
- **Second adapter** (agentrc) behind the same contract, with a disagreement view.
- **P3 agent-task benchmark:** run the user's own agent CLI on fixed tasks in disposable worktrees in a container, with and without generated files; publish results whatever they show. Executes code, so it sits outside the read-only guarantee.
- **P4 baseline dataset:** scan ~100 public repos at pinned commits, publish the distribution of findings.
- **P2 team-practices questionnaire:** better handled in review interviews than in a CLI; revisit if users ask.
- **P5 more agent surfaces:** largely covered by harness-score already (Cursor, Claude, Windsurf, Codex skills, hooks, MCP); add only what it misses, via upstream issues first.
- **Monorepo package splitting:** treat each workspace package (pnpm/npm/yarn workspaces, uv workspaces) as its own target with per-package findings.
- Local OpenAI-compatible models (`--base-url`), SARIF output, MCP server exposing `scan` and `explain`, hosted demo.

---

## 15. License: Apache-2.0

- Standard, unmodified Apache License 2.0 as `LICENSE`, appendix filled with `Copyright 2026 Cristian Calabro`. `package.json`: `"license": "Apache-2.0"`.
- `NOTICE`: `readyrepo` / `Copyright 2026 Cristian Calabro`, plus third-party attributions: harness-score (MIT, Copyright (c) 2026 Fernando Paladini) as a dependency; any secret patterns adapted from gitleaks (MIT) if used.
- MIT dependencies are compatible with Apache-2.0. harness-score is used as an npm dependency, not vendored; if any of its code is ever copied in, keep its MIT notice with it.
- README License section: "Apache-2.0. See [LICENSE](LICENSE)." Optional `// SPDX-License-Identifier: Apache-2.0` lines.
- **Publishing rule:** the coding agent prepares; Cristian publishes to npm, makes the repo public and creates tags.

---

## 16. Quality bar

- Every claim readyrepo makes about a repo can be re-checked with one command from `findings.json`.
- The public repo stays small: target < 3k lines of TypeScript excluding tests by the end of Phase 3.
- Upstream first: when harness-score misses something, Cristian files an issue (the agent drafts it in `docs/upstream-issues.md`, never files it).

---

## 17. Open questions for Cristian

1. **Scanner choice:** approve harness-score as the wrapped scanner (§4). Default: yes.
2. **Severity mapping (§7.3):** are hooks/skills/subagents as Low and lockfile/agent-file as Medium the right calls for a founder audience? Default: as written.
3. **Showcase repos (§13):** approve express and fastapi as the first examples, and pick the TS app and mixed-stack repo. Default: `honojs/hono` and `fastapi/full-stack-fastapi-template`.
4. **Recommended models per provider** for the README (§9.4). Default: name none until Phase 3 runs.
5. **Upstream issue for harness-score** (README casing miss): file it yourself when Phase 1 confirms it with a fixture? Default: yes, drafted by the agent.
6. **Output default dir:** `./readyrepo-out/<repo>/` in the working directory (safer for read-only reviews) vs `.readyrepo/` inside the target (more familiar for maintainers). Default: the former.
7. **Multi-repo showcase (§13):** `saleor/saleor` + `saleor/saleor-dashboard` as the multi-repo example? Default: yes.

---

## 18. References

- harness-score: https://github.com/paladini/harness-score (docs: https://paladini.github.io/harness-score/)
- Scanner evaluation: `SCANNER_EVAL.md`; competitive research: `COMPETITORS.md`
- AGENTS.md format: https://agents.md
- Claude Code memory and CLAUDE.md: https://code.claude.com/docs/en/memory
- Cursor rules: https://cursor.com/docs/context/rules
- Codex AGENTS.md: https://developers.openai.com/codex/guides/agents-md
- Gloaguen et al., "Evaluating AGENTS.md" (ETH Zurich / LogicStar), arXiv:2602.11988: https://arxiv.org/abs/2602.11988
- Vercel AI SDK: https://ai-sdk.dev
- gitleaks: https://github.com/gitleaks/gitleaks
