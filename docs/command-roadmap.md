# Command roadmap

Maintainer notes; these items are not promises of current behavior.


The following issues from the original review have been fixed:

| Area                | Current behavior                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| Output layout       | All generators append the repository name to the output root, including docs. See migration note above.         |
| Severity gates      | `scan --fail-on` evaluates repository and cross-repository findings.                                            |
| Ignored flags       | Raw scans and agent delivery reject incompatible options before scanning.                                       |
| Unused exclusions   | Configuration rejects unsupported `excludedPaths`.                                                              |
| Dry-run credentials | API previews require a provider/model but no API key. Live generation still checks credentials before scanning. |

Remaining recommendations are separate follow-up work:

| Priority | Command                   | Improvement                                                                                            |
| -------- | ------------------------- | ------------------------------------------------------------------------------------------------------ |
| Done     | Output-producing commands | Successful writes enumerate resolved artifact paths and a next action.                                 |
| Medium   | `explain`                 | Support a report root plus repository selector and structured JSON output.                             |
| Medium   | `plan`                    | Consider consuming saved findings with commit validation to prevent drift between review and planning. |
| Medium   | All commands              | Normalize parse/runtime exit codes and define a machine-readable error contract.                       |
| Ongoing  | API generation            | Keep automated tests offline; private live smoke-run artifacts remain outside this repository.         |
