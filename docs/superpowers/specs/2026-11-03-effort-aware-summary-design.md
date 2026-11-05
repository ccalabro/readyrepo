# Effort-aware summary plan

**Status:** Approved for implementation in this conversation.

## Intent

Replace the fixed 30/60/90 calendar buckets with a suggested work order that reflects finding severity, effort, and shared implementation work. Scans do not know a team's calendar or capacity, so the summary will not assign calendar dates.

## Behavior

- Single-repository and combined multi-repository summaries use the heading `Suggested work order` instead of `30/60/90 days`.
- Order work by severity and estimated effort. Preserve each finding's ID, severity, observation, and existing effort range.
- Group the known CI checks `CI-01`, `CI-02`, and `CI-03` within a repository as one CI setup work item. Show member estimates separately and state that overlapping ranges should not be summed into a project total.
- Group repeated `READY-01` findings within a repository as one agent-instruction cleanup item; retain each finding and estimate under the group.
- List findings estimated at no more than 0.5 engineer-days under `Quick wins`; do not imply that they should wait for a later calendar period.
- Leave all detailed findings and verification evidence unchanged.

## Scope

Update the shared action-plan renderer, the single- and multi-repository summary renderers, their tests, the README description, and generated summary examples. Do not change finding severities, IDs, schema, effort estimates, or scanner behavior.

## Validation

Tests will cover stable ordering, grouping boundaries, per-finding estimates, quick-win placement, and the absence of fixed calendar horizons in both summary formats. The report supplied by the maintainer will be rescanned into a separate output directory for a concrete review.
