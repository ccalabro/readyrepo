# Privacy and repository access

The local commands `scan`, `explain` and `agents --no-llm` do not make network requests. They read repository files and metadata to produce reports. readyrepo does not execute target code, tests, package-manager scripts or install hooks. The default output root is `readyrepo-out` in the invocation directory, which may be inside the target. Choose an external `--out` to keep all output outside it.

## Provider-assisted commands

Coding-agent delivery (`--via agent`) writes a prompt without a provider request. Using that prompt with another agent is a separate action governed by that agent's permissions and terms. API previews (`--dry-run`) send nothing.

With `--via api`, `agents`, `docs` and `plan` send selected, redacted repository text to the chosen OpenAI, Anthropic or xAI model. The plan command also sends the current findings, including their observations, remediation, estimates and evidence. The CLI requires a provider and model ID. It reads the matching API key from the standard environment variable and never prints it. It does not choose a model automatically.

Run with `--dry-run` first to see the exact file list, findings included and an approximate input-token count; no provider call is made. Agents/docs prompts are capped at 32,000 characters and plan prompts at 48,000 characters. The planning command selects cited files, manifests and CI configuration and bounds file excerpts, skipping candidates that do not fit the final delivery prompt. Without `--yes`, the CLI asks for confirmation in an interactive terminal. A non-interactive run without `--yes` stops without sending. `sendAllowlist` restricts the eligible paths further.

The input policy excludes every `.env*` path before reading its contents, along with git-ignored paths, key/certificate/credential files, `.aws/`, `.ssh/`, files with credential findings, and binary or unreadable files. Service discovery may still find environment variable names in eligible source, configuration, and documentation files. Remaining text passes through the credential redactor before it is sent. Generated output is also redacted before it is written.

## Generated content and writes

The model returns structured data validated with Zod. readyrepo checks cited paths and line numbers against the scoped target inventory, finding IDs against the current scan, and commands against documented project scripts and targets. Unsupported plan tasks are dropped when their cited evidence cannot be verified; false-positive and not-applicable findings cannot become tasks, and remediation requires a supported finding. Unknown finding IDs fail plan generation. The Mermaid module diagram and command list are built locally. These checks validate citations and static facts; they do not execute commands or prove semantic correctness.

Generated files and the `GENERATED.md` audit record go under the output directory. AI-assisted `work-plan.md` includes a `WORK_PLAN_GENERATED.md` audit record and is never written to the target. Generation records distinguish dropped claims/tasks from provider warnings. Warning records include only a normalized type and message, are redacted, and are limited to 20 warnings of at most 500 characters each; arbitrary warning values, request bodies, and response metadata are not serialized. With an external output directory, the target stays read-only unless `--write` is supplied for agent or onboarding files. That option prints a diff for each file; readyrepo refuses to replace existing files unless `--force` is also supplied. Review generated claims, estimates, warnings, and provider terms before adopting or sharing output.

The scan cannot tell whether agents will produce correct changes on real tasks, whether a team reviews agent-written changes well, or which data a company permits its staff to send to a provider. Findings and generated documents are leads for human review, not a security audit.

Readyrepo's repository context omits generated/cache directories (`.git`, `node_modules`, `dist`, `coverage`, `.venv`, `build`, `out`, `target`, `vendor`, `.next`, `.nuxt`, `.output`, `.svelte-kit`, `.turbo`, `generated`, `__pycache__`, and `readyrepo-out`) and nested checkouts or `.claude/worktrees`. The independent harness-score report retains its own scan scope; raw output and score are not recalculated from this inventory. Older 1.0 findings without assessments remain compatible and default to unverified for review and gating.
