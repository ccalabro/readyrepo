# Privacy and repository access

readyrepo scans files on your machine and creates reports in the output directory you choose. It does not upload scan results or make network requests during `scan`, `explain`, or `agents --no-llm`.

## What a scan reads

The scanner reads repository files and asks Git for the repository root, current commit, shallow status and working-tree status. It does not run the repository's code, tests, package manager, build scripts or install hooks. A normal scan does not modify the target repository. Report output is written outside the target by default.

The raw harness-score report is retained under `raw/`. readyrepo removes the absolute repository root from that report and redacts recognized credential patterns. Evidence excerpts and command results are also redacted when they contain a recognized match. A redaction marker names the rule, never the matched value.

## Deterministic agent files

`agents --no-llm` reads file names, project manifests and agent instructions to identify existing commands and generated/vendor folders. It writes drafts to `<out>/agents/`. It does not call an AI provider or send repository contents anywhere. It only copies files into the target when `--write` is supplied. Existing target files are protected unless `--force` is also supplied; the command prints a diff before writing.

## Reports and limits

Reports may contain repository-relative paths, commit identifiers, scanner findings, excerpts and read-only verification commands. Review the output before sharing it. A static scan cannot tell whether a real agent will make correct changes, whether a team reviews agent-written pull requests well, or which information a company permits its staff to send to an AI provider. The scan is a set of leads, not a security audit.

Phase 3 provider features are not included yet. No file is sent to an AI service by the current commands.
