# Privacy and repository access

The local commands `scan`, `explain` and `agents --no-llm` do not make network requests. They read repository files and metadata to produce reports. readyrepo does not execute target code, tests, package-manager scripts or install hooks. By default, output is written outside the target repository.

## Provider-assisted commands

`agents` and `docs` send selected, redacted repository text and a limited list of finding IDs, titles and severities to the chosen OpenAI, Anthropic or xAI model. The CLI requires a provider and model ID. It reads the matching API key from the standard environment variable and never prints it. It does not choose a model automatically.

Run with `--dry-run` first to see the exact file list and an approximate input-token count; no provider call is made. Without `--yes`, the CLI asks for confirmation in an interactive terminal. A non-interactive run without `--yes` stops without sending. `sendAllowlist` restricts the eligible paths further.

The input policy excludes git-ignored paths; `.env*` except `.env.example` and `.env.sample`; key, certificate and credential files; `.aws/` and `.ssh/`; files with credential findings; and binary or unreadable files. Environment example files contribute variable names only. Remaining text passes through the credential redactor before it is sent. Generated output is also redacted before it is written.

## Generated content and writes

The model returns structured data validated with Zod. readyrepo checks cited paths and line numbers against the target, finding IDs against the current scan, and commands against documented project scripts and targets. Claims that fail verification are dropped and listed with reasons in `GENERATED.md`. The Mermaid module diagram and command list are built locally.

Generated files and the `GENERATED.md` audit record go under the output directory. The target stays read-only unless `--write` is supplied. That option prints a diff for each file; readyrepo refuses to replace existing files unless `--force` is also supplied. Review generated claims and provider terms before adopting or sharing output.

The scan cannot tell whether agents will produce correct changes on real tasks, whether a team reviews agent-written changes well, or which data a company permits its staff to send to a provider. Findings and generated documents are leads for human review, not a security audit.
