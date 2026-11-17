# Changelog

All notable changes to readyrepo are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow Semantic Versioning.

## [0.1.0] - Unreleased

### Added

- Read-only scans for one or more repositories using harness-score, with evidence-based findings, summaries, notes, verification rows, and cross-repository results.
- Deterministic starter agent files and optional provider-assisted onboarding docs and agent files.
- Pinned public repository examples and a script to replay their verification evidence.
- JSON Schemas for findings and multi-repository indexes.

### Changed

- Standardize docs output at `<out>/<repository>/docs/onboarding/`, matching the output-root convention of other generators. Remove a manually appended repository name from docs `--out`; existing outputs are not moved.
- Reject unsupported `excludedPaths` configuration instead of silently ignoring it. `sendAllowlist` continues to restrict AI input only.

### Fixed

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
