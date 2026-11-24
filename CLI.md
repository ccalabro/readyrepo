# CLI reference

For a guided first run, start with [Getting started](docs/getting-started.md). This reference covers every command and option. Examples use the installed `readyrepo` command (`npm install --global readyrepo`), or prefix it with `npx` for a one-off invocation. Requires Node.js 20 or newer. See [source setup](CONTRIBUTING.md#develop-locally) for development.

```sh
readyrepo --version
readyrepo --help
readyrepo <command> --help
```

## Choose a command

| Task                                     | Command                                              |
| ---------------------------------------- | ---------------------------------------------------- |
| Assess readiness and collect evidence    | `scan <paths...>` or `scan --targets <file>`         |
| Inspect a saved finding                  | `explain <finding-id> --out <scan-output-directory>` |
| Prepare an engineering task plan         | `plan <target> --via api` or `--via agent`           |
| Draft agent instructions without AI      | `agents <target> --no-llm`                           |
| Draft agent instructions with AI         | `agents <target> --via api` or `--via agent`         |
| Prepare onboarding and architecture docs | `docs <target> --via api` or `--via agent`           |

## Output paths and configuration

Let **root** be `--out`, otherwise `outputDir` from configuration, otherwise `readyrepo-out`. Relative output paths resolve from the invocation directory. **repo** is the target directory's basename, or its configured targets-file name for scans.

| Command / mode                   | Destination                      |
| -------------------------------- | -------------------------------- |
| `scan`                           | `<root>/<repo>/scan-output/`     |
| Multi-repository scan aggregates | `<root>/`                        |
| `agents` (all modes)             | `<root>/<repo>/agents/`          |
| `plan` (all modes)               | `<root>/<repo>/work-plan/`       |
| `docs` (all modes)               | `<root>/<repo>/docs/onboarding/` |

Successful commands print resolved artifact paths and a next step. Raw scans keep stdout as JSON, and dry-runs describe previews without claiming files were written.

All generators treat `--out` and configured `outputDir` as an output root and append the repository name. **Migration:** docs previously treated explicit/configured output as the repository directory. Remove a manually appended repository name from `--out` to avoid double nesting; existing reports are not moved.

readyrepo reads `readyrepo.config.yaml` from the invocation directory, not automatically from the scanned target:

```yaml
outputDir: /tmp/readyrepo-report
severityOverrides:
  CTX-01: High
sendAllowlist:
  - README.md
  - package.json
  - src/**
```

Configuration rejects unknown keys. `severityOverrides` maps harness-score check IDs to `Critical`, `High`, `Medium`, or `Low`; overrides do not apply to supplementary checks. Finding IDs are reassigned after overrides, so use IDs from the current report. `sendAllowlist` uses relative forward-slash glob patterns and only restricts AI input, not scanning. `excludedPaths` is not supported and is rejected rather than silently ignored. Use `sendAllowlist` to restrict AI input; it does not exclude files from scans.

## `scan [paths...]`

Read Git repositories and write evidence-based reports. No target code, tests, install scripts, or provider requests are executed. Supply at least one path or a targets file; there is no implicit current-directory target.

```sh
readyrepo scan ./service --out /tmp/reports --format json,md,notes,verification
readyrepo scan ./api ./web --out /tmp/reports --fail-on high
readyrepo scan --targets targets.yaml --out /tmp/reports
readyrepo scan ./service --raw
```

| Option                 | Behavior                                                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--targets <file>`     | YAML or JSON target document; cannot be combined with positional paths.                                                                                                                     |
| `--out <directory>`    | Output root; see path table above.                                                                                                                                                          |
| `--format <formats>`   | Comma-separated `json`, `md`, `notes`, `verification`. Default: `json,md`.                                                                                                                  |
| `--raw`                | Print harness-score JSON to stdout for exactly one positional path. Does not write normal reports or apply severity overrides. Cannot be combined with `--out`, `--format`, or `--fail-on`. |
| `--fail-on <severity>` | `critical`: exit 1 for Critical repository findings. `high`: exit 1 for Critical or High repository findings.                                                                               |

When refreshing a repository report, readyrepo removes its known report files for formats no longer selected (`findings.json`, `summary.md`, `notes.txt`, `verification.md`). Multi-repository runs also remove unselected aggregate reports. A successful single-repository scan also removes old aggregate reports when the root contains a valid readyrepo index. Unrelated files and generated drafts are preserved. Failed targets may retain older reports; consult the current `index.json` before using them.

Normal scans always write `raw/harness-score.json`. Selected formats add `findings.json`, `summary.md`, `notes.txt`, and `verification.md` under each repository's `scan-output/`.

Findings JSON uses schema version 1.1 and can include a verdict of `supported`, `unverified`, `false-positive`, or `not-applicable`, a short reason, and repository-safe assessment evidence. Missing assessments on older 1.0 reports mean unverified. Dismissed findings remain in JSON and are shown separately in human reports; they do not count toward actionable severity totals or `--fail-on` gates. Unverified findings are review tasks. A supported assessment means static repository evidence corroborates a fact; it does not mean a command was run or a policy decision was made.

The raw `harness-score` JSON and score preserve that scanner's own scope. readyrepo applies its separate bounded repository inventory to local evidence and does not claim that the upstream scan was recomputed. Evidence outside the scoped inventory is presented as a scope review instead of a root-level defect.

Multi-repository scans always write `index.json`, including failed targets. Selected formats add root-level `cross-repo.json`, combined `summary.md`, `notes.txt`, and `verification.md`. Successful targets continue when another fails. The severity gate considers both repository and cross-repository findings; target failures take exit-code precedence. Current cross-repository checks emit only Medium/Low findings, but High findings are covered by the gate.

### Targets file

JSON example (targets.json):

```json
{
  "company": "acme",
  "targets": [
    {
      "name": "api",
      "path": "../repos/acme-api",
      "role": "api",
      "commit": "0123456789abcdef0123456789abcdef01234567"
    },
    {
      "name": "web",
      "path": "../repos/acme-web",
      "role": "web"
    }
  ]
}
```

YAML example (targets.yml):

```yaml
company: acme
targets:
  - name: api
    path: ../repos/acme-api
    role: api
    commit: 0123456789abcdef0123456789abcdef01234567
  - name: web
    path: ../repos/acme-web
    role: web
```

Path behavior:

The commit above is illustrative; replace it with the target repository's `HEAD` commit at scan time. The scanner compares the supplied commit exactly.

`.json` selects JSON parsing; other extensions use YAML. Paths resolve relative to the targets file. Optional `commit` must exactly match the repository's current `HEAD`; it does not check out a commit. Targets-file mode produces aggregates even with one target.

Names must be unique and match `[a-z0-9._-]+`; `cross-repo` is reserved. Positional paths derive names from directory basenames and must also be unique. Roles are `api`, `web`, `mobile`, `infra`, `lib`, `shared`, `contracts`, `schema`, `sdk`, or `other`.

## `explain <finding-id>`

Print a saved finding's title, observation, assessment reason and counterevidence (when present), original evidence, reproduction command, and remediation. This does not rescan or call a provider. Findings written with schema 1.0 and no assessment remain explainable and are treated as unverified by human report consumers.

```sh
readyrepo explain AIR-M1 --out /tmp/reports/service/scan-output
```

`--out <directory>` is required and must directly contain `findings.json`. Generate a scan with the `json` format first. Unknown IDs or invalid/missing reports return 2. IDs refer to that report and should not be assumed stable across scans.

## Shared AI delivery options

These options apply to `agents` (unless `--no-llm`), `docs`, and `plan`.

| Option                  | Behavior                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `--via <api\|agent>`    | `api` sends selected context to a provider; `agent` writes a prompt without a provider call. |
| `--provider <provider>` | API provider: `openai`, `anthropic`, or `xai`.                                               |
| `--model <id>`          | Explicit API model ID; no automatic model selection.                                         |
| `--dry-run`             | Preview selection without sending or writing generation files. Detail varies by mode below.  |
| `--yes`                 | Authorize API sending without the interactive confirmation.                                  |
| `--out <directory>`     | Output destination; see command-specific path rules.                                         |

In a terminal, missing delivery mode, provider, and model can be requested interactively. Non-interactive use must supply them. Live API generation requires the matching environment key, checked before scanning. Dry-runs do not require credentials:

| Provider    | Environment variable |
| ----------- | -------------------- |
| `openai`    | `OPENAI_API_KEY`     |
| `anthropic` | `ANTHROPIC_API_KEY`  |
| `xai`       | `XAI_API_KEY`        |

API generation asks before sending unless `--yes` is present; non-interactive generation without it exits 2. Declining confirmation exits 0 without sending. Agent mode needs no provider credentials. Agent mode rejects `--provider`, `--model`, `--yes`, `--write`, `--force`, and `--decisions` rather than ignoring them.

These commands rescan the target by default. `plan --from` can reuse a matching clean saved scan. Deterministic `agents --no-llm` derives facts directly without a readiness scan.

## `agents <target>`

Draft concise `AGENTS.md` and `CLAUDE.md`. Choose deterministic local generation, provider additions to deterministic drafts, or a prompt for a coding agent.

```sh
readyrepo agents ./service --no-llm --out /tmp/reports
readyrepo agents ./service --via agent --dry-run --out /tmp/reports
readyrepo agents ./service --via api --provider openai --model YOUR_MODEL_ID --dry-run
```

| Additional option | Behavior                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `--no-llm`        | Local deterministic drafts. Cannot be combined with `--via`, `--provider`, `--model`, `--dry-run`, or `--yes`. |
| `--write`         | In deterministic/API mode, also copy drafts to the target and print diffs.                                     |
| `--force`         | Allow existing target files to be replaced; requires `--write` in deterministic/API mode.                      |

Deterministic mode writes `AGENTS.md` and `CLAUDE.md` under `<root>/<repo>/agents/`. API mode adds `GENERATED.md` with input files, usage, normalized provider warnings, and dropped claims. Warning messages are redacted, capped at 20 entries and 500 characters each; request bodies are not recorded. Its prompt is bounded to 32,000 characters; dry-run lists selected files, prompt size, and approximate input tokens.

Agent mode writes only `AGENT_PROMPT.md` in the same directory. It includes deterministic drafts, findings, and selected context; selection uses a 20,000-character budget. Dry-run lists included files, prompt size, and destination. `--write`/`--force` are rejected in this mode; review the prompt and let the coding agent draft externally.

## `docs <target>`

Prepare onboarding and architecture documentation through an API or coding agent. No deterministic `--no-llm` mode is available.

```sh
readyrepo docs ./service --via agent --out /tmp/service-docs
readyrepo docs ./service --via api --provider openai --model YOUR_MODEL_ID \
  --dry-run --out /tmp/service-docs
```

| Additional option | Behavior                                                                                                              |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `--decisions`     | API mode requests 3–6 inferred decision records in `DECISIONS.md`; fewer than three verified records fail generation. |
| `--write`         | API mode also copies generated documents into the target and prints diffs.                                            |
| `--force`         | Permit replacement of existing target files; requires `--write`.                                                      |

API mode uses a reading pack: root guide, docs entry, runtime entry, and optional composition root, service guide, and primary spec when available. Graph metadata has its own bounded budget. To fit the 32,000-character prompt limit, it shortens the spec, service guide, docs entry, composition root, runtime entry, then root guide. Optional entries may be omitted if needed. Dry-run shows roles, complete/truncated status, prompt size, and estimated tokens. Repository graph information supplies the local module map and service candidates.

API output includes (finished drafts, not an agent prompt):

- `ONBOARDING.md`: audience, setup commands, reading path, Mermaid module map, and finding-backed fixes.
- `ARCHITECTURE.md`: purpose, components, main flows, and evidence-backed external integration candidates.
- `GENERATED.md`: generation record at `<root>/<repo>/GENERATED.md`, alongside the `docs/` directory, with provider warnings kept separate from dropped claims.
- `DECISIONS.md`: optional inferred records with `--decisions`.

Only deterministically supported findings are supplied as suggested-fix candidates; uncertain and dismissed findings remain triage context. An empty suggested-fix list is valid. The final assessment filter still checks provider suggestions.

Local import relationships inform diagram arrows; HTTP API relationships are heuristics and need review.

Agent mode writes only `<root>/<repo>/docs/onboarding/AGENT_PROMPT.md`. It does not create finished documents; give the prompt to your coding agent to generate them. It names reading paths and findings rather than inlining source contents, and tells the coding agent to draft both documents in its own workspace. The prompt includes the local repository location. Dry-run lists reading order and prompt destination, without a token estimate or API-style truncation report. `--decisions`, `--write`, and `--force` are rejected in this mode.

## `plan <target>`

Generate a repository-specific engineering work plan, or choose an explicit consulting roadmap. This command takes one target; after a multi-repository scan, invoke it separately for each repository that needs a plan. It does not produce a combined multi-repository plan. The deterministic work order in a scan summary remains available without AI.

```sh
readyrepo plan ./service --via agent --out /tmp/reports
readyrepo plan ./service --via api --provider openai --model YOUR_MODEL_ID \
  --dry-run --out /tmp/reports
readyrepo plan ./service --from /tmp/reports/service/scan-output \
  --via agent --out /tmp/reports
readyrepo plan ./service --style roadmap --via agent --out /tmp/reports
```

| Option                | Meaning                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `--style engineering` | Default. Ordered tasks with steps, acceptance criteria, effort, dependencies, citations, and documented validation commands. |
| `--style roadmap`     | Existing 30/60/90-day consulting roadmap. Later windows require a scheduling reason and may remain empty.                    |
| `--from <report>`     | Read a per-repository `findings.json` or its `scan-output` directory without invoking the scanner.                           |

Engineering output starts with up to three tasks, followed by the full backlog (at most 20 tasks). Tasks are ordered by prerequisites, then linked severity and estimated effort. Every task has a stable ID within that plan (`TASK-1`, etc.); IDs are not guaranteed across generations. Unknown finding IDs, duplicate task IDs, unknown prerequisites, and cycles fail generation. Tasks with no valid supplied-file citations are dropped; tasks depending on dropped tasks are also dropped. Unscheduled findings remain visible in triage.

Validation commands are retained only when command text and working directory exactly match the supplied documented command inventory. Provenance is attached locally. Unsupported commands are omitted and recorded; no command is executed. Implementation steps and acceptance criteria are model-generated recommendations and still need review.

Saved input supports findings schema 1.0 and 1.1; combined `index.json` and `cross-repo.json` are not accepted. The saved repository name and commit must match the target, and both recorded and current checkouts must be clean. Reports do not fingerprint dirty contents, so matching a commit alone is insufficient. Commit or stash changes, scan to an external output folder, and then use `--from`; alternatively omit `--from` to plan from a fresh scan. Saved severity overrides and finding IDs are retained rather than recalculated. Current input restrictions still apply: assessments whose evidence cannot be supplied are treated as unverified for planning. Input provenance records the scan timestamp, commit, and a SHA-256 digest of the saved file without embedding its absolute location.

Selection prioritizes cited files, project manifests, and CI configuration. API prompts are capped at 48,000 characters. Both modes list included files, current findings, and approximate input tokens; dry-run produces no files. Agent dry-run also shows the destination.

API mode writes `work-plan.md` and `WORK_PLAN_GENERATED.md` under `<root>/<repo>/work-plan/`. It verifies citations, drops unsupported evidence claims, and rejects unknown finding IDs. False-positive and not-applicable findings cannot become tasks; unverified findings can be assigned verification tasks, while remediation requires supported findings. The generation record lists provider/model, commit, usage, sent files, provider warnings, and dropped claims or tasks; usage falls back to estimates if not supplied by the provider.

Agent mode writes only `AGENT_PROMPT.md` with selected context and findings in the same directory. Give it to your coding agent to create the finished plan; a prompt file is not an API-generated work plan. Plans have no `--write`, `--force`, or deterministic generation option. Review proposed tasks and effort estimates before scheduling them.

## Privacy and target writes

Local scans, explanations, deterministic drafts, dry-runs, and agent-prompt delivery make no provider calls. API input selection excludes `.env*`, credential paths, ignored files, and credential-finding paths before reading their contents. Binary/unreadable content is omitted; selected text and model output pass through redaction. `sendAllowlist` can restrict input further. Generated claims are checked against repository paths, lines, finding IDs, and documented commands.

Use an output directory outside the target to keep generation artifacts external. In deterministic/API generation, `agents --write` and API `docs --write` copy generated files into the target; existing files require `--force`. Agent delivery writes only a prompt, and does not perform target writes. See [privacy details](docs/privacy.md).

## Exit codes

| Code | Meaning                                                                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------- |
| `0`  | Completed successfully, previewed, or cancelled interactively before sending.                                         |
| `1`  | Scan severity threshold reached. Commander usage/parse errors can also return 1.                                      |
| `2`  | Validation/configuration/generation error, missing credentials or confirmation, invalid report, or overwrite refusal. |
| `3`  | Single-target scan failure; repository read errors also use 3 in `scan`/`plan`.                                       |
| `4`  | Multi-target scan had one or more target failures; inspect `index.json`.                                              |

Error handling is not yet uniform: `agents` and `docs` map caught runtime errors to 2. Scripts should treat any nonzero code as failure and inspect stderr or the scan index.
