# Privacy and repository access

The local commands `scan`, `explain` and `agents --no-llm` do not make network requests. They read repository files and metadata to produce reports. readyrepo does not execute target code, tests, package-manager scripts or install hooks. By default, output is written outside the target repository.

## Provider-assisted commands

`agents`, `docs` and `plan` send selected, redacted repository text to the chosen OpenAI, Anthropic or xAI model. The plan command also sends the current findings, including their observations, remediation, estimates and evidence. The CLI requires a provider and model ID. It reads the matching API key from the standard environment variable and never prints it. It does not choose a model automatically.

Run with `--dry-run` first to see the exact file list, findings included and an approximate input-token count; no provider call is made. The planning command selects cited files, manifests and CI configuration, truncates oversized files, and caps its prompt at about 12,000 input tokens. Without `--yes`, the CLI asks for confirmation in an interactive terminal. A non-interactive run without `--yes` stops without sending. `sendAllowlist` restricts the eligible paths further.

The input policy excludes every `.env*` path before reading its contents, along with git-ignored paths, key/certificate/credential files, `.aws/`, `.ssh/`, files with credential findings, and binary or unreadable files. Service discovery may still find environment variable names in eligible source, configuration, and documentation files. Remaining text passes through the credential redactor before it is sent. Generated output is also redacted before it is written.

## Generated content and writes

The model returns structured data validated with Zod. readyrepo checks cited paths and line numbers against the target, finding IDs against the current scan, and commands against documented project scripts and targets. Unsupported plan tasks are dropped when their cited evidence cannot be verified; unknown finding IDs fail plan generation. The Mermaid module diagram and command list are built locally.

Generated files and the `GENERATED.md` audit record go under the output directory. AI-assisted `work-plan.md` includes a `WORK_PLAN_GENERATED.md` audit record and is never written to the target. The target stays read-only unless `--write` is supplied for agent or onboarding files. That option prints a diff for each file; readyrepo refuses to replace existing files unless `--force` is also supplied. Review generated claims, estimates, and provider terms before adopting or sharing output.

The scan cannot tell whether agents will produce correct changes on real tasks, whether a team reviews agent-written changes well, or which data a company permits its staff to send to a provider. Findings and generated documents are leads for human review, not a security audit.
