# readyrepo

**Scan your repositories. Understand the gaps. Plan the work.**

readyrepo checks Git repositories for AI coding readiness and turns findings into evidence you can review and a proposed work plan. Use it for a single project or a review across several repositories, then draft agent instructions and onboarding docs when you need them.

[![CI](https://github.com/ccalabro/readyrepo/actions/workflows/ci.yml/badge.svg)](https://github.com/ccalabro/readyrepo/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

[![Scan one or several repositories, explain findings, and generate a work plan](docs/media/readyrepo-social.png)](docs/media/readyrepo-demo.mp4)

[Watch the walkthrough](docs/media/readyrepo-demo.mp4) · [First-run guide](docs/getting-started.md) · [Example report](examples/readyrepo/scan-output/summary.md) · [CLI reference](CLI.md)

## Install

Requires Node.js 20 or newer.

```sh
npm install --global readyrepo
readyrepo --help
```

Or run a command without a global installation:

```sh
npx readyrepo scan ./my-service --out /tmp/readyrepo-review
```

> **npm release pending:** these installation commands apply once the package is published. To try the current checkout before release, see [source setup](CONTRIBUTING.md#develop-locally).

The examples below use the globally installed `readyrepo` command. With npx, replace `readyrepo` with `npx readyrepo`. Replace the example repository paths with your own.

## 1. Scan one repository or several

```sh
# One repository.
readyrepo scan ./api --out /tmp/readyrepo-review

# Several repositories in one review.
readyrepo scan ./api ./web ./worker --out /tmp/readyrepo-review

# A saved list with repository names, roles, and optional commit pins.
readyrepo scan --targets targets.yaml --out /tmp/readyrepo-review
```

A scan checks repository guidance, documented commands, test and CI configuration, and other readiness signals. It produces findings with evidence, severity, and suggested actions.

For one repository, open **`/tmp/readyrepo-review/api/scan-output/summary.md`**. For several repositories, start with **`/tmp/readyrepo-review/summary.md`** and `index.json`: they bring the per-repository results and cross-repository findings together. The CLI prints the files and what to open next.

Scanning makes no AI provider request and does not execute target code or install dependencies. Keep `--out` outside the target to keep all output external. [Targets-file example and report layout →](docs/getting-started.md#2-scan-one-repository-or-several)

## 2. Explain a finding

Copy a finding ID from your scan report:

```sh
readyrepo explain AIR-M1 --out /tmp/readyrepo-review/api/scan-output
```

Read the observation, assessment, source evidence, reproduction steps, and remediation before deciding what to fix. `explain` reads the saved `findings.json`; it does not rescan. IDs belong to that report and may change on the next scan.

## 3. Turn findings into a work plan

Choose how you want the plan generated:

```sh
# Create a prompt for your existing coding agent; no provider key needed by readyrepo.
readyrepo plan ./api --via agent --out /tmp/readyrepo-review

# Preview direct API generation without sending anything or requiring a key.
readyrepo plan ./api --via api \
  --provider openai --model YOUR_MODEL_ID --dry-run \
  --out /tmp/readyrepo-review
```

**Coding-agent mode creates only `api/work-plan/AGENT_PROMPT.md`.** Give that prompt to your coding agent to produce the finished plan. **API mode generates `api/work-plan/work-plan.md` directly**, alongside a generation record. Configure the provider key, remove `--dry-run`, and approve the confirmation; scripts must add `--yes`.

The default **engineering plan** starts with up to three recommended tasks, then an ordered backlog. Each task includes finding references, source evidence, implementation steps, acceptance criteria, prerequisites, and an effort range. Validation commands must match documented commands and working directories; execution remains unverified. Supported findings can become remediation; unresolved leads become verification work.

To plan from the exact findings you already reviewed, use a saved scan from the same clean checkout. To prepare a consulting roadmap, choose `--style roadmap`:

```sh
readyrepo plan ./api --from /tmp/readyrepo-review/api/scan-output \
  --via agent --out /tmp/readyrepo-review

readyrepo plan ./api --style roadmap --via agent --out /tmp/readyrepo-review
```

`--from` accepts the per-repository `findings.json` or its folder and skips rescanning. Both the saved scan and current checkout must be clean, with matching repository name and commit. Otherwise, omit `--from` for a fresh scan. The roadmap uses justified 30/60/90-day windows; later windows can stay empty. Review all generated recommendations before implementation.

**Plan one repository at a time.** After a multi-repository scan, generate a plan for each target you want to work on:

```sh
readyrepo plan ./api --via agent --out /tmp/readyrepo-review
readyrepo plan ./web --via agent --out /tmp/readyrepo-review
```

Plans rescan their target unless `--from` selects its saved report. They do not create one combined multi-repository plan. The scan summary also provides a deterministic work order without AI. [Complete API example →](docs/getting-started.md#3-explain-findings-and-plan-the-work)

## 4. Draft agent instructions

```sh
readyrepo agents ./api --no-llm --out /tmp/readyrepo-review
```

Review `api/agents/AGENTS.md` and `CLAUDE.md` before adopting them. Local mode uses repository facts and documented commands without an AI provider. `--via agent` and `--via api` are also available for assisted drafts.

## 5. Generate onboarding and architecture docs

```sh
readyrepo docs ./api --via agent --out /tmp/readyrepo-review
```

Give `api/docs/onboarding/AGENT_PROMPT.md` to your coding agent to draft `ONBOARDING.md` and `ARCHITECTURE.md`. To have readyrepo write the documents directly, use `--via api` with a provider and model. The docs include a reading path, documented setup commands, source references, and a Mermaid map. [Generation modes and exact output paths →](docs/getting-started.md#4-draft-agent-instructions-and-documentation)

## Generation modes at a glance

| Mode              | What readyrepo writes                                        | Provider key?              |
| ----------------- | ------------------------------------------------------------ | -------------------------- |
| `agents --no-llm` | Local `AGENTS.md` and `CLAUDE.md` drafts                     | No                         |
| `--via agent`     | Only `AGENT_PROMPT.md`; your coding agent completes the work | No key needed by readyrepo |
| `--via api`       | Generated drafts and an audit record                         | Yes, except for previews   |

API mode supports OpenAI, Anthropic, and xAI with an explicit model ID. Selected repository text is redacted before sending. Preview it with `--dry-run`; provider charges and terms apply to live generation. [Privacy details](docs/privacy.md)

## What the evidence means

readyrepo wraps [harness-score](https://github.com/paladini/harness-score), preserving its original report and score. It adds evidence, assessment, remediation, and effort estimates without creating a second readiness score.

- **Supported:** static repository evidence corroborates the finding.
- **Unverified:** review the lead before proposing a fix.
- **False positive / not applicable:** retained for transparency, excluded from actionable counts and gates.

Static checks do not prove commands execute successfully or that an agent will make correct changes. Generated docs and estimates are drafts. To gate CI on actionable High or Critical findings, add `--fail-on high` to `scan`; reaching the threshold returns 1. [Full CLI reference](CLI.md)

## Explore and contribute

- [First-run guide](docs/getting-started.md): installation, multi-repository reviews, plans, and output paths.
- [Self-scan showcase](examples/readyrepo/): actual output from readyrepo scanning its own source.
- [CLI reference](CLI.md): all flags, formats, configuration, targets files, and exit codes.
- [Development and contributions](CONTRIBUTING.md): source setup, checks, and focused changes.
- [Validation methodology](docs/llm-runs.md): recorded provider tests and live-validation limits.

## License and author

Apache-2.0. See [LICENSE](LICENSE).

Built by [Cristian Calabro](https://www.ccalabro.dev/), a software engineer with 15+ years of experience.
