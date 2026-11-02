# Changelog

All notable changes to readyrepo are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow Semantic Versioning.

## [0.1.0] - Unreleased

### Added

- Read-only scans for one or more repositories using harness-score, with evidence-based findings, summaries, notes, verification rows, and cross-repository results.
- Deterministic starter agent files and optional provider-assisted onboarding docs and agent files.
- Pinned public repository examples and a script to replay their verification evidence.
- JSON Schemas for findings and multi-repository indexes.

### Schema compatibility policy

`schemaVersion` follows semver: add fields only in minor schema versions; renames or removals require a major version. Every schema change is described in the changelog. The package version and `schemaVersion` are versioned independently.
