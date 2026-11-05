# readyrepo

Turn an AI coding readiness scan into findings people can verify and decisions a founder can act on. `readyrepo` wraps [harness-score](https://github.com/paladini/harness-score), then adds evidence, severity mapping, review outputs and a plain-language summary.

![CI](https://github.com/ccalabro/readyrepo/actions/workflows/ci.yml/badge.svg) ![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)

## How to use

### Install from npm

After the package is published, install the command globally:

```sh
npm install --global readyrepo
readyrepo --version
```

To run it once without a global install, use `npx readyrepo@latest` instead of `readyrepo` in the commands below.

### Scan a repository

```sh
readyrepo scan /path/to/your/repository \
  --format json,md,verification \
  --out /tmp/readyrepo-report
```

The scan reads repository files and Git metadata. It does not run the repository's code or tests, install dependencies, or make network requests. Keeping `--out` outside the target leaves the repository unchanged.

### Review the results

Open `/tmp/readyrepo-report/summary.md` for the main decisions. Use `findings.json` as the detailed source of truth; `verification.md` and `notes.txt` provide evidence for review. To inspect one finding, use its ID from `findings.json`:

```sh
readyrepo explain AIR-M1 --out /tmp/readyrepo-report
```

Replace `AIR-M1` with an ID from your scan. readyrepo preserves harness-score's score and adds its evidence, severity mapping and summary; it does not calculate a separate readiness score.

### Create an optional AI-assisted 30/60/90 plan

The standard summary uses a deterministic, effort-aware work order. To generate a repository-specific timeline, run the optional `plan` command with a provider, model and matching API key:

```sh
readyrepo plan /path/to/your/repository \
  --via api \
  --provider openai \
  --model <model-id> \
  --dry-run \
  --out /tmp/readyrepo-report
```

Review the listed files, findings and token estimate. readyrepo selects cited files, project manifests and CI configuration, and caps the prompt at 48,000 characters. Token estimates are approximate; the generation record shows actual provider usage. Then repeat the command without `--dry-run`; readyrepo asks before sending in an interactive terminal. Add `--yes` to confirm explicitly in scripts. Use `--via agent` to write `work-plan/AGENT_PROMPT.md` for a coding agent instead. All work-plan outputs go under `<out>/<repository>/work-plan/`. This command scans the repository again and leaves it unchanged.

For every command, option, output file and provider environment variable, see the [CLI reference](CLI.md). The installed CLI also provides `readyrepo --help` and `readyrepo <command> --help`.

### Create local agent-file drafts

```sh
readyrepo agents /path/to/your/repository \
  --no-llm \
  --out /tmp/readyrepo-drafts
```

This creates deterministic `AGENTS.md` and `CLAUDE.md` drafts under `/tmp/readyrepo-drafts/agents/`. It makes no provider call and leaves the target unchanged. Review the drafts before copying them into the repository.

For provider-assisted docs or agent files, run the relevant command with `--dry-run` first. It lists the prioritized files selected for input, shows the bounded prompt size, and estimates tokens without sending content. Each request is capped at 32,000 prompt characters. See [AI features and privacy](#ai-features-and-privacy) before making a live provider call.

## What it reports

`findings.json` is the source of truth. Each lead cites a file and line or a read-only command and its result. `summary.md` groups related work into a suggested work order, keeps estimates attached to each finding, and calls out quick wins. Related estimates can overlap, so grouped estimates are not meant to be added together. `notes.txt` and `verification.md` make it easier to review the results with a team.

readyrepo does not create its own readiness score. It preserves the score from harness-score and adds a versioned severity mapping, evidence resolution, known-miss corrections and a few supplementary checks.

## Example output

Pinned public sample: [Express at `1c6f1b0fe4000977b9a7b4f34097e4d527dd9824`](examples/express/). The scan headline is **Ready for coding agents** with 0 Critical, 0 High, 6 Medium and 8 Low findings. For example, `AIR-M1` records the missing root `AGENTS.md` and includes a command that can be rerun from that commit. See the full [summary](examples/express/summary.md), [findings](examples/express/findings.json) and [verification rows](examples/express/verification.md).

## Multiple repositories

Use `--targets targets.yaml` to scan a set of repositories. readyrepo writes per-repository reports, an `index.json`, cross-repository findings, and a combined summary. A target that cannot be scanned is recorded in the index while the other targets continue.

## Starter agent files

`readyrepo agents <target> --no-llm` creates short `AGENTS.md` and `CLAUDE.md` drafts from repository manifests and file names. All agent outputs are written under `<out>/<repository>/agents/`. `--write` copies generated agent files into the target; existing files require `--force` before replacement.

## AI features and privacy

`readyrepo agents <target> --no-llm` creates deterministic starter files locally. For provider-assisted agent files, use `readyrepo agents <target> --via api --provider <provider> --model <model-id>`. `readyrepo agents <target> --via agent` writes a prompt for a coding agent. `readyrepo docs <target> --via api --provider <provider> --model <model-id>` creates `ONBOARDING.md` and `ARCHITECTURE.md`; the Mermaid module map is in onboarding. Add `--decisions` for inferred decision records. `readyrepo docs <target> --via agent` writes a prompt asking a coding agent to draft the same two files in its own workspace. `readyrepo plan <target> --via api --provider <provider> --model <model-id>` creates an AI-assisted 30/60/90 work plan; `--via agent` writes a prompt for a coding agent. No provider model is selected automatically.

Before sending, run the command with `--dry-run` to see the exact included file list and an approximate input-token count. Without `--yes`, an interactive run asks before sending. A non-interactive run needs `--yes`. All `.env*` files, credential files, ignored files, binaries, files with credential findings and non-allowlisted files are excluded before their contents are read. Service discovery can still use environment variable names found in eligible source, config, and documentation files. Selected text passes through the redactor, and generated paths, line numbers, finding IDs and commands are checked before rendering. Unsupported claims are dropped and listed in `GENERATED.md`.

Generated files go under the output directory by default. `--write` copies agent and onboarding files into the target and prints a diff; replacing existing files also requires `--force`. Work plans are written only to the output directory. Review generated claims and estimates before adopting or scheduling them. See [the privacy notes](docs/privacy.md) for details.

## Why agent files stay short

Agent instruction files are useful for concrete commands, repository-specific conventions and boundaries. A long directory tour or generic stack description can consume context without helping an agent make a change. readyrepo generates a small draft for a human to review.

## Scanner comparison

The tool credits harness-score and keeps its report intact. The initial scanner comparison was recorded on 2026-10-30. Scanner features and releases have since changed, so that comparison is historical rather than a current ranking. See the [scanner evaluation](docs/scanner-evaluation.md) for the versions, limits and re-run status. readyrepo continues to use harness-score 1.8.3 as its adapter.

No live provider runs have been recorded yet; implementation tests use mocked responses. See [the provider run log](docs/llm-runs.md) for the details to record after a maintainer runs one.

A disposable before/after scan on pinned Express moved harness-score from 39/105 (37%, L0) to 46/105 (44%, L1) after adding edited agent files; the Critical and High counts remained zero. This change raises checks for those files by construction and does not show that agents produce better code. See the [before/after results and reproduction steps](docs/before-after.md).

## Contributing

Install with `corepack pnpm install`, then run `corepack pnpm build`, `corepack pnpm lint`, `corepack pnpm typecheck` and `corepack pnpm test`. Contributions should keep scans read-only by default, avoid network access, and preserve evidence that can be checked by a reviewer.

## License

Apache-2.0. See [LICENSE](LICENSE).

Built by Cristian Calabro, Engineering & AI Advisor. [ccalabro.dev](https://ccalabro.dev).
