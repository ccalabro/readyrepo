# readyrepo

Evidence-based AI coding readiness reports, agent instructions, onboarding documentation, and improvement plans for Git repositories.

readyrepo runs [harness-score](https://github.com/paladini/harness-score) and turns its results into findings with evidence, severity, remediation, and effort estimates. It preserves harness-score's score; it does not calculate a separate readiness score.

![CI](https://github.com/ccalabro/readyrepo/actions/workflows/ci.yml/badge.svg) ![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)

## What you can do

| Command   | Purpose                                                                                                  | Delivery                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `scan`    | Assess one or several repositories; review evidence, suggested work order, and cross-repository gaps.    | Local reports; no provider call.                                                |
| `explain` | Inspect one finding's observation, evidence, reproduction command, and remediation.                      | Terminal output from an existing report.                                        |
| `agents`  | Draft concise `AGENTS.md` and `CLAUDE.md` with project commands, conventions, and boundaries.            | Deterministic local drafts, provider-assisted drafts, or a coding-agent prompt. |
| `docs`    | Prepare `ONBOARDING.md` and `ARCHITECTURE.md`, with a Mermaid module map and cited architectural claims. | Provider-assisted documents or a coding-agent prompt.                           |
| `plan`    | Turn current findings into an optional repository-specific 30/60/90-day work plan.                       | Provider-assisted plan or a coding-agent prompt.                                |

Scans read files and limited Git metadata. They do not execute target code, run tests, install dependencies, or make provider calls. Generated documents and estimates need human review.

## Get started

Requires Node.js 20 or newer. The current changelog marks version 0.1.0 as unreleased. To use this checkout:

```sh
corepack pnpm install
corepack pnpm build
node dist/cli.js --help
node dist/cli.js scan . --out /tmp/readyrepo-report --format json,md,verification
```

The examples below use `readyrepo` as the executable name. From a checkout, substitute `node dist/cli.js`.

### Scan and inspect a finding

```sh
readyrepo scan /path/to/service \
  --format json,md,notes,verification \
  --out /tmp/readyrepo-report

readyrepo explain AIR-M1 --out /tmp/readyrepo-report/service/scan-output
```

Replace `AIR-M1` with an ID from your report. Open `/tmp/readyrepo-report/service/scan-output/summary.md` for the suggested work order and `findings.json` for the detailed evidence. The target directory's basename supplies `service` here.

### Draft agent instructions locally

```sh
readyrepo agents /path/to/service --no-llm --out /tmp/readyrepo-report
```

Drafts appear in `/tmp/readyrepo-report/service/agents/`. They use repository facts and make no provider call. Keep agent files short: concrete commands, conventions, and boundaries are more useful than a generic directory tour. Review drafts before adopting them.

### Prepare onboarding and architecture docs

```sh
# Write a prompt for a coding agent with access to the repository.
readyrepo docs /path/to/service --via agent --out /tmp/readyrepo-docs

# Preview a provider request without sending it.
readyrepo docs /path/to/service --via api \
  --provider openai --model YOUR_MODEL_ID --dry-run \
  --out /tmp/readyrepo-docs
```

The prompt is `/tmp/readyrepo-docs/service/docs/onboarding/AGENT_PROMPT.md`. It provides reading paths and finding references; the coding agent reads the repository and drafts documents in its own workspace. API mode instead generates the documents under `/tmp/readyrepo-docs/service/docs/onboarding/`. Repeat without `--dry-run` to generate them, after setting the matching provider key.

Onboarding includes verified setup commands, a reading path, a local module map, and finding-backed fixes. Architecture describes components, flows, and evidence-backed external service candidates. `--decisions` requests inferred decision records in API mode.

### Generate an improvement plan

```sh
readyrepo plan /path/to/service --via agent --out /tmp/readyrepo-report

readyrepo plan /path/to/service --via api \
  --provider openai --model YOUR_MODEL_ID --dry-run \
  --out /tmp/readyrepo-report
```

Outputs go under `/tmp/readyrepo-report/service/work-plan/`. The API plan uses current findings plus selected cited files, manifests, and CI configuration. It scans again rather than loading a previous report. The standard scan summary already provides a deterministic, effort-aware work order; the AI timeline is optional.

## Understand the reports

| File                     | What it contains                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `findings.json`          | Structured findings with severity, evidence, reproduction steps, remediation, and estimates. Requires `json`. |
| `summary.md`             | Plain-language assessment, grouped work order, and quick wins. Requires `md`.                                 |
| `notes.txt`              | Review notes. Requires `notes`.                                                                               |
| `verification.md`        | Evidence rows for review and reproduction. Requires `verification`.                                           |
| `raw/harness-score.json` | Underlying scanner report; written for every normal scan.                                                     |

Reports live under `<out>/<repository>/scan-output/`. Default formats are `json,md`. Related effort estimates can overlap; grouped estimates should not be added together. Evidence is a lead for review, not proof that an agent will produce correct changes.

Findings use schema version 1.1. Each finding can include an assessment verdict: `supported`, `unverified`, `false-positive`, or `not-applicable`. Reports written before 1.1 remain readable; when assessment metadata is absent, readyrepo treats a finding as unverified. False-positive and not-applicable findings stay in `findings.json` for review, but are excluded from actionable severity counts and gates. Summaries separate those reviewed findings from open leads. Unverified findings produce review tasks; remediation requires supporting evidence.

The raw `harness-score` result remains its own scanner output and score. readyrepo uses a separate scoped file inventory for deterministic evidence; it does not claim to rerun or recompute the upstream scanner in that inventory. Static evidence can confirm repository facts, but does not show that commands execute successfully or that a team accepts a policy choice.

For a pinned public example, see [Express](examples/express/), its [summary](examples/express/summary.md), [findings](examples/express/findings.json), and [verification](examples/express/verification.md). Checked-in showcase layouts may differ from the current CLI output layout.

## Scan multiple repositories and gate CI

```sh
readyrepo scan /path/to/api /path/to/web --out /tmp/company-report
readyrepo scan --targets targets.yaml --out /tmp/company-report --fail-on high
```

A targets file can assign names, roles, and exact expected commits. Multi-repository runs add `index.json`, combined reports, and cross-repository findings; one failed target does not stop the rest. `--fail-on high` exits 1 for Critical or High repository findings. The threshold also covers cross-repository findings; current cross-repository rules emit only Medium/Low findings. See [targets, exit codes, and configuration](CLI.md).

## AI features and privacy

`agents`, `docs`, and `plan` support `--via agent` without a provider call. API delivery supports OpenAI, Anthropic, and xAI, requires an explicit model, and reads `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `XAI_API_KEY`. API dry-runs require no key and send nothing. Interactive API runs ask before sending; scripts must supply `--yes`.

Eligible provider input excludes `.env*`, credential paths, Git-ignored files, and files associated with credential findings. Binary or unreadable files are omitted, and selected text is redacted. `sendAllowlist` can narrow selection. Service discovery may use environment variable names from eligible source and documentation. API prompts are bounded to 32,000 characters for agents/docs and 48,000 for plans; token counts are estimates. The docs agent prompt contains reading references rather than inlined source, and its dry-run shows reading order rather than a token estimate.

Provider output and provider warnings are redacted before recording. Generation records describe input files, usage, provider warnings, and claims or tasks dropped during evidence review. Warnings are limited to 20 entries of at most 500 characters each; warning request bodies are not recorded. Review these records along with the drafts. See [privacy details](docs/privacy.md) and the [CLI reference](CLI.md) for delivery-specific behavior and output paths.

Output directories are configurable and can be inside a target; choose an external directory to keep it untouched. The CLI also exposes `--write` for agent/docs API drafts and deterministic agent drafts, with `--force` required for existing target files. These options modify the target; review external drafts first. Plans remain in the output directory.

## Project status and evidence

The adapter pins harness-score 1.8.3. See the historical [scanner evaluation](docs/scanner-evaluation.md), [provider run log](docs/llm-runs.md), and [before/after experiment](docs/before-after.md). The provider run log records no live runs; tests use mocked outputs. Increased scanner scores after adding agent files do not establish better agent performance.

The [command improvement review](CLI.md#command-improvement-review) records current usability and consistency gaps separately from supported functionality.

## Development

```sh
corepack pnpm install
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec node dist/cli.js scan . --fail-on high
```

Keep scans read-only, provider calls in the AI layer, and evidence independently reviewable. See [AGENTS.md](AGENTS.md) for repository boundaries.

## License

Apache-2.0. See [LICENSE](LICENSE).

Built by Cristian Calabro, Engineering & AI Advisor. [ccalabro.dev](https://ccalabro.dev).
