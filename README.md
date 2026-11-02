# readyrepo

Turn an AI coding readiness scan into findings people can verify and decisions a founder can act on. `readyrepo` wraps [harness-score](https://github.com/paladini/harness-score), then adds evidence, severity mapping, review outputs and a plain-language summary.

![CI](https://github.com/<github-username>/readyrepo/actions/workflows/ci.yml/badge.svg) ![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)

## Quick start

```sh
npx readyrepo scan . --out ./readyrepo-report
```

The scan reads the repository and writes report files to the output directory. It does not run the repository's code, install dependencies or make network requests.

## What it reports

`findings.json` is the source of truth. Each lead cites a file and line or a read-only command and its result. `summary.md` groups the most important findings into decisions and a 30/60/90-day sequence. `notes.txt` and `verification.md` make it easier to review the results with a team.

readyrepo does not create its own readiness score. It preserves the score from harness-score and adds a versioned severity mapping, evidence resolution, known-miss corrections and a few supplementary checks.

## Example output

**[PLACEHOLDER: insert measured summary.md output from a pinned fixture or example.]**

## Multiple repositories

Use `--targets targets.yaml` to scan a set of repositories. readyrepo writes per-repository reports, an `index.json`, cross-repository findings, and a combined summary. A target that cannot be scanned is recorded in the index while the other targets continue.

## Starter agent files

`readyrepo agents <target> --no-llm` creates short `AGENTS.md` and `CLAUDE.md` drafts from repository manifests and file names. By default, they are written under the output directory. `--write` copies them into the target; existing files require `--force` before replacement.

## AI features and privacy

`readyrepo agents <target> --no-llm` creates deterministic starter files locally. For provider-assisted agent files, use `readyrepo agents <target> --provider <openai|anthropic|xai> --model <model-id>`. `readyrepo docs <target> --provider <provider> --model <model-id>` creates `ARCHITECTURE.md` and `FIRST_WEEK.md`; add `--decisions` for inferred decision records. No provider model is selected automatically.

Before sending, run the command with `--dry-run` to see the exact included file list and an approximate input-token count. Without `--yes`, an interactive run asks before sending. A non-interactive run needs `--yes`. Credential files, ignored files, binaries, files with credential findings and non-allowlisted files are excluded. `.env.example` and `.env.sample` contribute key names only. Selected text passes through the redactor, and generated paths, line numbers, finding IDs and commands are checked before rendering. Unsupported claims are dropped and listed in `GENERATED.md`.

Generated files go under the output directory by default. `--write` copies them into the target and prints a diff; replacing existing files also requires `--force`. Review generated claims before adopting them. See [the privacy notes](docs/privacy.md) for details.

## Why agent files stay short

Agent instruction files are useful for concrete commands, repository-specific conventions and boundaries. A long directory tour or generic stack description can consume context without helping an agent make a change. readyrepo generates a small draft for a human to review.

## Scanner comparison

The tool credits harness-score and keeps its report intact. **[PLACEHOLDER: link the measured scanner comparison after the evaluation is included in the repository.]** See [adapter notes](docs/adapter-notes.md) for the pinned scanner version and report shape.

## Contributing

Install with `corepack pnpm install`, then run `corepack pnpm build`, `corepack pnpm lint`, `corepack pnpm typecheck` and `corepack pnpm test`. Contributions should keep scans read-only by default, avoid network access, and preserve evidence that can be checked by a reviewer.

## License

Apache-2.0. See [LICENSE](LICENSE).

Built by Cristian Calabro, Engineering & AI Advisor. [ccalabro.dev](https://ccalabro.dev).
