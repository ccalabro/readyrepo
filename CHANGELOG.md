# Changelog

All notable changes to readyrepo are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow Semantic Versioning.

## [0.1.2] - 2026-12-11

### Fixed

- Read the package version from `package.json` for `readyrepo --version` and scan report footers.
- Treat a focused test command documented in `CONTRIBUTING.md` or `CLAUDE.md` as a discoverable single-test recipe.
- Remove the remaining pre-publication note from the self-scan showcase. The package is published on npm.

## [0.1.1] - 2026-12-02

### Added

- Add CODEOWNERS and an npm trusted-publishing release workflow.

## [0.1.0]

### Added

- Add a tester-feedback issue form with optional plan feedback and privacy guidance.
- Add engineering work plans with ordered tasks, implementation steps, acceptance criteria, prerequisites, and validation commands checked against documented command provenance.
- Add `plan --from` for a matching clean saved scan, retaining finding IDs and recording input provenance without rescanning.
- Add optional finding assessments with legacy 1.0 compatibility; explicit false-positive and not-applicable verdicts are excluded from gates and actionable counts.
- Record bounded, redacted provider warnings in agent, onboarding, and plan generation records without forcing a sampling parameter.

- Read-only scans for one or more repositories using harness-score, with evidence-based findings, summaries, notes, verification rows, and cross-repository results.
- Deterministic starter agent files and optional provider-assisted onboarding docs and agent files.
- Pinned public repository examples and a script to replay their verification evidence.
- JSON Schemas for findings and multi-repository indexes.

### Changed

- Make engineering tasks the default `plan` style; use `--style roadmap` for the existing 30/60/90-day consulting format.
- Lead public documentation with npm/npx installation, a scan → explain → plan walkthrough, multi-repository examples, and a visual self-scan showcase.
- Print resolved output files and a next action after successful commands.
- Supply only supported suggested fixes to onboarding generation; retain uncertain and rejected findings as triage context.

- Standardize docs output at `<out>/<repository>/docs/onboarding/`, matching the output-root convention of other generators. Remove a manually appended repository name from docs `--out`; existing outputs are not moved.
- Reject unsupported `excludedPaths` configuration instead of silently ignoring it. `sendAllowlist` continues to restrict AI input only.

### Fixed

- Keep Windows target-error paths relative or named, and wait for all Git metadata reads before reporting a failure so cleanup does not race active processes.
- Run the package-content check through Windows' npm command shim and allow integration-fixture setup time without weakening the ten-second scan assertion.
- Use `npm run` for discovered custom package scripts so generated validation recipes do not suggest unsupported commands such as `npm build` or `npm lint`.
- Stop treating explicit package executors as missing package scripts, and keep showcase source files out of application reading context.
- Resolve checked-in CLI source for declared package binaries and treat first-run guides as orientation rather than architecture specs.

- Quote Mermaid edge labels so HTTP heuristic counts render as text instead of invalid flowchart syntax.

- Budget planning context against the final delivery prompt, including command provenance, and skip files that do not fit.
- Prefer documentation for the selected runtime and bound graph metadata so it cannot crowd out core reading files.

- Redact command-derived CI evidence and deterministic drafts before persistence.
- Keep shell text and missing nested hook scripts from incorrectly dismissing real findings.
- Discover shell-fenced commands and setup tasks, and distinguish full-suite commands from single-test recipes.
- Correct missing-CI leads when checked-in configuration exists without treating file presence as proof of test execution.

- Remove stale report files for unselected formats when refreshing repository and aggregate scan outputs; preserve unrelated files.
- Exclude generated `readyrepo-out/` reports from lint and format checks.

- Include cross-repository findings in scan severity gates.
- Reject incompatible raw-scan flags and unsupported provider/write/decisions options in coding-agent delivery.
- Allow API dry-runs without credentials while keeping key validation for live generation.
- Refresh README and CLI documentation to describe current workflows and output paths.

- Launch the CLI correctly through npm's symlinked `readyrepo` executable.
- Use a failure title for harness-score's `CTX-01` check when no root agent context file is found.

### Schema compatibility policy

`schemaVersion` follows semver: add fields only in minor schema versions; renames or removals require a major version. Every schema change is described in the changelog. The package version and `schemaVersion` are versioned independently.
