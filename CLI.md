# CLI reference

This reference describes the current implementation in `src/cli.ts`. From a built checkout, replace `readyrepo` with `node dist/cli.js`. Requires Node.js 20 or newer.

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
| Draft agent instructions without AI      | `agents <target> --no-llm`                           |
| Draft agent instructions with AI         | `agents <target> --via api` or `--via agent`         |
| Prepare onboarding and architecture docs | `docs <target> --via api` or `--via agent`           |
| Prepare a 30/60/90-day plan              | `plan <target> --via api` or `--via agent`           |

## Output paths and configuration

Let **root** be `--out`, otherwise `outputDir` from configuration, otherwise `readyrepo-out`. Relative output paths resolve from the invocation directory. **repo** is the target directory's basename, or its configured targets-file name for scans.

| Command / mode                                         | Destination                             |
| ------------------------------------------------------ | --------------------------------------- |
| `scan`                                                 | `<root>/<repo>/scan-output/`            |
| Multi-repository scan aggregates                       | `<root>/`                               |
| `agents` (all modes)                                   | `<root>/<repo>/agents/`                 |
| `plan` (all modes)                                     | `<root>/<repo>/work-plan/`              |
| `docs` with explicit `--out` or configured `outputDir` | `<root>/docs/onboarding/`               |
| `docs` with neither                                    | `readyrepo-out/<repo>/docs/onboarding/` |

**Docs treats the supplied output directory as the repository output directory; other generators append the repository name.** Do not append a repository name yourself for `scan`, `agents`, or `plan` unless you intend another nesting level.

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

Configuration rejects unknown keys. `severityOverrides` maps harness-score check IDs to `Critical`, `High`, `Medium`, or `Low`; overrides do not apply to supplementary checks. Finding IDs are reassigned after overrides, so use IDs from the current report. `sendAllowlist` uses relative forward-slash glob patterns and only restricts AI input, not scanning. `excludedPaths` is accepted by the schema but currently has no effect; do not rely on it for exclusions.

## `scan [paths...]`

Read Git repositories and write evidence-based reports. No target code, tests, install scripts, or provider requests are executed. Supply at least one path or a targets file; there is no implicit current-directory target.

```sh
readyrepo scan ./service --out /tmp/reports --format json,md,notes,verification
readyrepo scan ./api ./web --out /tmp/reports --fail-on high
readyrepo scan --targets targets.yaml --out /tmp/reports
readyrepo scan ./service --raw
```

| Option                 | Behavior                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `--targets <file>`     | YAML or JSON target document; cannot be combined with positional paths.                                                              |
| `--out <directory>`    | Output root; see path table above.                                                                                                   |
| `--format <formats>`   | Comma-separated `json`, `md`, `notes`, `verification`. Default: `json,md`.                                                           |
| `--raw`                | Print harness-score JSON to stdout for exactly one positional path. Does not write normal reports or apply severity gates/overrides. |
| `--fail-on <severity>` | `critical`: exit 1 for Critical repository findings. `high`: exit 1 for Critical or High repository findings.                        |

Normal scans always write `raw/harness-score.json`. Selected formats add `findings.json`, `summary.md`, `notes.txt`, and `verification.md` under each repository's `scan-output/`.

Multi-repository scans always write `index.json`, including failed targets. Selected formats add root-level `cross-repo.json`, combined `summary.md`, `notes.txt`, and `verification.md`. Successful targets continue when another fails. The severity gate currently considers repository findings only, not cross-repository findings; target failures take exit-code precedence.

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

Print a saved finding's title, observation, evidence, reproduction command, and remediation. This does not rescan or call a provider.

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

In a terminal, missing delivery mode, provider, and model can be requested interactively. Non-interactive use must supply them. API mode requires the matching environment key **even for dry-run**, checked before scanning:

| Provider    | Environment variable |
| ----------- | -------------------- |
| `openai`    | `OPENAI_API_KEY`     |
| `anthropic` | `ANTHROPIC_API_KEY`  |
| `xai`       | `XAI_API_KEY`        |

API generation asks before sending unless `--yes` is present; non-interactive generation without it exits 2. Declining confirmation exits 0 without sending. Agent mode needs no provider credentials. Provider and send-confirmation options are not useful in agent mode and are currently ignored there.

These commands rescan the target rather than consuming saved findings. Deterministic `agents --no-llm` derives facts directly without a readiness scan.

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

Deterministic mode writes `AGENTS.md` and `CLAUDE.md` under `<root>/<repo>/agents/`. API mode adds `GENERATED.md` with input files, usage, and dropped claims. Its prompt is bounded to 32,000 characters; dry-run lists selected files, prompt size, and approximate input tokens.

Agent mode writes only `AGENT_PROMPT.md` in the same directory. It includes deterministic drafts, findings, and selected context; selection uses a 20,000-character budget. Dry-run lists included files, prompt size, and destination. `--write`/`--force` currently have no effect in this mode; review the prompt and let the coding agent draft externally.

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

API mode uses a reading pack: root guide, docs entry, runtime entry, and an optional primary spec when available. To fit the 32,000-character prompt limit, it shortens the spec, runtime entry, then root guide. Dry-run shows roles, complete/truncated status, prompt size, and estimated tokens. Repository graph information supplies the local module map and service candidates.

API output includes:

- `ONBOARDING.md`: audience, setup commands, reading path, Mermaid module map, and finding-backed fixes.
- `ARCHITECTURE.md`: purpose, components, main flows, and evidence-backed external integration candidates.
- `GENERATED.md`: generation record. A copy also appears at the docs output root.
- `DECISIONS.md`: optional inferred records with `--decisions`.

Local import relationships inform diagram arrows; HTTP API relationships are heuristics and need review.

Agent mode writes only `docs/onboarding/AGENT_PROMPT.md` under the docs output root. It names reading paths and findings rather than inlining source contents, and tells the coding agent to draft both documents in its own workspace. The prompt includes the local repository location. Dry-run lists reading order and prompt destination, without a token estimate or API-style truncation report. `--decisions` and `--write` do not affect this prompt mode.

## `plan <target>`

Generate an optional repository-specific 30/60/90-day work plan. The deterministic work order in a scan summary remains available without AI.

```sh
readyrepo plan ./service --via agent --out /tmp/reports
readyrepo plan ./service --via api --provider openai --model YOUR_MODEL_ID \
  --dry-run --out /tmp/reports
```

Selection prioritizes cited files, project manifests, and CI configuration. API prompts are capped at 48,000 characters. Both modes list included files, current findings, and approximate input tokens; dry-run produces no files. Agent dry-run also shows the destination.

API mode writes `work-plan.md` and `WORK_PLAN_GENERATED.md` under `<root>/<repo>/work-plan/`. It verifies citations, drops unsupported evidence claims, and rejects unknown finding IDs. The generation record lists provider/model, commit, usage, sent files, and dropped claims; usage falls back to estimates if not supplied by the provider.

Agent mode writes `AGENT_PROMPT.md` with selected context and findings in the same directory. Plans have no `--write`, `--force`, or deterministic generation option. Review proposed tasks and effort estimates before scheduling them.

## Privacy and target writes

Local scans, explanations, deterministic drafts, dry-runs, and agent-prompt delivery make no provider calls. API input selection excludes `.env*`, credential paths, ignored files, and credential-finding paths before reading their contents. Binary/unreadable content is omitted; selected text and model output pass through redaction. `sendAllowlist` can restrict input further. Generated claims are checked against repository paths, lines, finding IDs, and documented commands.

Use an output directory outside the target to keep generation artifacts external. In deterministic/API generation, `agents --write` and API `docs --write` copy generated files into the target; existing files require `--force`. Docs generation can include its `GENERATED.md` record among those files. Agent delivery writes only a prompt, and does not perform target writes. See [privacy details](docs/privacy.md).

## Exit codes

| Code | Meaning                                                                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------- |
| `0`  | Completed successfully, previewed, or cancelled interactively before sending.                                         |
| `1`  | Scan severity threshold reached. Commander usage/parse errors can also return 1.                                      |
| `2`  | Validation/configuration/generation error, missing credentials or confirmation, invalid report, or overwrite refusal. |
| `3`  | Single-target scan failure; repository read errors also use 3 in `scan`/`plan`.                                       |
| `4`  | Multi-target scan had one or more target failures; inspect `index.json`.                                              |

Error handling is not yet uniform: `agents` and `docs` map caught runtime errors to 2. Scripts should treat any nonzero code as failure and inspect stderr or the scan index.

## Command improvement review

These are recommendations from reviewing the current implementation, not implemented features. Priority reflects impact on predictable use and automation.

| Priority | Command                       | Observed gap                                                                                    | Recommended improvement                                                                                                        |
| -------- | ----------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| High     | All output-producing commands | Docs interprets `--out` differently; success messages often omit the resolved destination.      | Adopt one output-root rule and print the actual artifact paths, with migration notes.                                          |
| High     | `scan`                        | `--fail-on` ignores cross-repository findings; `--raw` bypasses gates and report options.       | Include cross findings in the gate or expose an explicit scope; reject incompatible raw-mode flags.                            |
| High     | `agents`, `docs`              | Agent delivery silently ignores flags such as `--write`; docs also ignores `--decisions` there. | Reject unsupported combinations before scanning, and show mode-specific help.                                                  |
| High     | Configuration                 | `excludedPaths` validates but is unused.                                                        | Define and implement its scope, or reject it until supported.                                                                  |
| Medium   | `explain`                     | Requires a direct findings directory and cannot resolve a repository from an aggregate root.    | Add a report input/repository selector and actionable path hints; consider structured JSON output.                             |
| Medium   | `agents`, `docs`, `plan`      | API dry-run requires a key despite not sending; preview detail differs between modes.           | Allow credential-free previews and standardize file selection, truncation, token estimates, and destinations where applicable. |
| Medium   | `scan`                        | Rerunning into an existing directory can leave files from previously selected formats.          | Write a run manifest or explicitly manage stale artifacts so consumers can identify current outputs.                           |
| Medium   | `plan`                        | Always rescans and cannot consume an existing findings report.                                  | Consider an explicit report input with commit validation to avoid drift between review and planning.                           |
| Medium   | All commands                  | Parse errors and threshold failures can both return 1; repository errors vary by command.       | Normalize exit codes and document a stable machine-readable error contract.                                                    |
| Medium   | API generation                | Live provider behavior is not yet recorded in the run log.                                      | Record maintainer-authorized smoke runs for each supported provider; keep normal tests offline.                                |

Validate these changes against the active delivery scope before implementing them. This documentation update does not change command behavior.
