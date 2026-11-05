# CLI reference

`readyrepo` scans repositories, explains findings, and optionally generates agent files, onboarding documents, or an AI-assisted work plan.

Use built-in help to inspect the installed version:

```sh
readyrepo --help
readyrepo <command> --help
readyrepo --version
```

## Typical scan and plan workflow

```sh
# 1. Scan locally. This makes no provider call.
readyrepo scan /path/to/repository \
  --format json,md,verification \
  --out /tmp/readyrepo-report

# 2. Review summary.md, findings.json, and verification.md.
readyrepo explain AIR-H1 --out /tmp/readyrepo-report

# 3. Preview the optional AI-assisted plan. This makes no provider call.
readyrepo plan /path/to/repository \
  --provider openai \
  --model <model-id> \
  --dry-run \
  --out /tmp/readyrepo-report

# 4. Repeat without --dry-run to generate work-plan.md.
readyrepo plan /path/to/repository \
  --provider openai \
  --model <model-id> \
  --out /tmp/readyrepo-report
```

The `plan` command scans the target again. It writes `work-plan.md` and `WORK_PLAN_GENERATED.md` under the output directory; it does not modify the target repository. In an interactive terminal it asks before sending. Use `--yes` to confirm explicitly in scripts. Review the dry-run file list, findings and token estimate before a live run.

## Commands

### `scan [paths...]`

Scan one or more repository paths and write findings, summaries and review artifacts. Scans do not run repository code, tests or install commands.

```sh
readyrepo scan ./service --format json,md,notes,verification --out /tmp/service-report
readyrepo scan --targets targets.yaml --out /tmp/company-report
```

Options:

| Option                 | Description                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `--targets <file>`     | Read a YAML or JSON list of repository targets. Do not combine with positional paths.                                    |
| `--out <directory>`    | Write reports here.                                                                                                      |
| `--format <formats>`   | Comma-separated formats: `json`, `md`, `notes`, `verification`. Default: `json,md`.                                      |
| `--raw`                | Print the raw harness-score JSON for exactly one positional path. Cannot be combined with `--targets`.                   |
| `--fail-on <severity>` | `critical` returns a failing status when a Critical finding is present; `high` does so for any Critical or High finding. |

For one repository, output includes `findings.json`, `summary.md`, and `raw/harness-score.json`; `notes.txt` and `verification.md` are included when requested. For multiple repositories, readyrepo also writes per-repository reports, `index.json`, a combined summary, and `cross-repo.json` when `json` is among the selected formats.

### `explain <finding-id> --out <directory>`

Print one finding's observation, evidence, reproduction command and remediation from `<directory>/findings.json`.

```sh
readyrepo explain AIR-H1 --out /tmp/service-report
```

### `plan <target> --provider <provider> --model <id>`

Generate a repository-specific 30/60/90-day work plan from current findings and selected repository files. This is optional; `scan` remains local and deterministic.

| Option                  | Description                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `--provider <provider>` | Required. One of `openai`, `anthropic`, `xai`.                                                               |
| `--model <id>`          | Required. Explicit provider model ID; readyrepo does not select one automatically.                           |
| `--dry-run`             | List the selected files and findings and estimate input tokens. No provider call or plan files are produced. |
| `--yes`                 | Skip the interactive send confirmation. Use only when explicitly authorizing the send.                       |
| `--out <directory>`     | Write `work-plan.md` and `WORK_PLAN_GENERATED.md` here.                                                      |

The matching API key must be set in the environment: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `XAI_API_KEY`. The provider receives selected redacted files and current findings. readyrepo bounds the prompt, verifies cited paths and lines, and rejects unknown finding IDs.

### `agents <target>`

Create `AGENTS.md` and `CLAUDE.md` drafts. By default this command uses a provider; add `--no-llm` for deterministic local drafts.

```sh
readyrepo agents ./service --no-llm --out /tmp/service-drafts
readyrepo agents ./service --provider openai --model <model-id> --dry-run
```

Provider options:

| Option                  | Description                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `--no-llm`              | Generate deterministic drafts without a provider. Cannot be combined with provider options. |
| `--provider <provider>` | `openai`, `anthropic`, or `xai`. Required for provider-assisted output.                     |
| `--model <id>`          | Required provider model ID.                                                                 |
| `--dry-run`             | Show prioritized input files, prompt size and approximate token count without sending.      |
| `--yes`                 | Skip the interactive send confirmation.                                                     |
| `--out <directory>`     | Output directory. Agent drafts are written under `agents/`.                                 |
| `--write`               | Also copy generated files into the target repository and print diffs.                       |
| `--force`               | Allow replacing existing target files. Requires `--write`.                                  |

### `docs <target>`

Generate `ONBOARDING.md` and `ARCHITECTURE.md` for a new engineer or coding agent. The Mermaid map of the repository's local modules is in onboarding.

```sh
readyrepo docs ./service --via api --provider openai --model <model-id> --dry-run
readyrepo docs ./service --via agent --out ./readyrepo-out/service
```

`--via api` creates both documents through one provider call. `--via agent` writes `docs/onboarding/AGENT_PROMPT.md` and does not call a provider or write into the target; the prompt asks a coding agent to draft the same two files in its own workspace, with the Mermaid map in `ONBOARDING.md`. It includes each finding's ID, title, severity, and safe evidence references. A non-interactive run without `--via` exits without writing. In a terminal, readyrepo asks for the choice and any missing provider or model before scanning. The API path checks `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `XAI_API_KEY` before scanning or sending.

Both paths use one local reading pack: the root guide, docs entry, runtime entry, and one optional spec. The API call sends that pack whole. If it exceeds 32,000 characters, readyrepo shortens the spec, then the runtime entry, and the root guide last. Dry-run lists each pack role and whether the file is complete or truncated. It does not add CI, service, or review-tooling files. Add `--decisions` to request inferred decision records on the same API call. `--force` requires `--write`.

Both paths produce the same pair of documents. `ONBOARDING.md` explains its audience, how to use the guide, verified setup commands, a 4–6 file reading path, a Mermaid module map, and finding-backed suggested fixes. The map groups maintained files by architectural layer. Arrows summarize resolved local imports; HTTP API arrows are heuristics. `ARCHITECTURE.md` summarizes cited components, main flows, and evidence-backed external service candidates. The agent path stores only the prompt in Readyrepo's output directory; the coding agent writes both drafts in its own workspace.

For `--via agent`, Readyrepo stores only the prompt in its output directory; the coding agent creates the two drafts in its own workspace.

## Output directory

Unless `--out` or `outputDir` in `readyrepo.config.yaml` is supplied, output goes under `readyrepo-out/<repository-name>`; multi-repository scans use `readyrepo-out/` as the root. `--write` is available only for `agents` and `docs`.

## Provider privacy

Use `--dry-run` before sending repository text. Git-ignored files, credentials, binaries and files with credential findings are excluded; `sendAllowlist` can narrow the input further. See [AI features and privacy](README.md#ai-features-and-privacy) for the full policy.
