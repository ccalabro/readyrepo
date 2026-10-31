# harness-score adapter notes

Pinned harness-score version: `1.8.3`. readyrepo calls the exported `buildReport(root)` API in-process. The adapter preserves the complete JSON report and replaces the scanned root path with `.`.

## Report shape

The top-level report has `tool`, `root`, `truncated`, optional completeness `verdicts`, `scopes`, `gate`, optional `resolvedRoots`, `detectedHarnesses`, `level`, `score`, `dimensions`, `checks`, `effective`, `preset`, and optional `scan`. Each check contains `id`, `dimension`, `title`, `points`, `earned`, `passed`, `evidence`, `remediation`, `docsUrl`, `severity`, `applicable`, and optional `warnings`. The same catalog checks are included regardless of whether they apply; applicability is explicit.

`evidence` is a human-readable string from the scanner, not a structured list of file locations. The findings engine must resolve evidence in a later phase. Reports include maturity and effective score snapshots; readyrepo preserves both without claiming its own score.

## Check catalog

| ID     | Title                                             | Phase 1 severity mapping |
| ------ | ------------------------------------------------- | ------------------------ |
| CTX-01 | Agent context file present (AGENTS.md)            | Medium                   |
| CTX-02 | Agent context file is substantive                 | Medium                   |
| CTX-03 | Scoped rules in use                               | Low                      |
| CTX-04 | Rules have valid frontmatter                      | Low                      |
| CTX-05 | Rules are scoped, not all always-on               | Low                      |
| CTX-06 | No bloated rules (≤500 lines each)                | Low                      |
| CTX-07 | README present                                    | Low                      |
| CTX-08 | No legacy .cursorrules file                       | Low                      |
| SKL-01 | At least one agent skill defined                  | Low (grouped)            |
| SKL-02 | Skills declare name and description               | Low (grouped)            |
| SKL-03 | Explicit workflows/commands defined               | Low (grouped)            |
| SKL-04 | Skill descriptions are trigger-worthy             | Low (grouped)            |
| AGT-01 | Custom subagent defined                           | Low (grouped)            |
| AGT-02 | Subagents declare name and description            | Low (grouped)            |
| HKS-01 | Hooks configuration present and valid JSON        | Low (grouped)            |
| HKS-02 | Hook events and handlers are structurally valid   | Low (grouped)            |
| HKS-03 | Gate hook guards risky operations                 | Low (grouped)            |
| HKS-04 | Feedback hook observes agent output               | Low (grouped)            |
| HKS-05 | Hook scripts exist in the repository              | Low (grouped)            |
| SNS-01 | Test runner configured                            | High                     |
| SNS-02 | Linter configured                                 | Medium                   |
| SNS-03 | Type checking in place                            | Medium                   |
| SNS-04 | Formatter configured                              | Low                      |
| SNS-05 | Test files actually exist                         | High                     |
| CI-01  | CI pipeline configured                            | Medium                   |
| CI-02  | CI runs the test suite                            | High                     |
| CI-03  | CI runs lint / type checks                        | Medium                   |
| CI-04  | Pre-commit checks installed                       | Low                      |
| HYG-01 | .gitignore present                                | Low                      |
| HYG-02 | .gitignore covers environment files               | Medium                   |
| HYG-03 | No unprotected .env files in the tree             | Critical                 |
| HYG-04 | MCP configuration free of credentials             | Critical                 |
| HYG-05 | License present                                   | Low                      |
| HYG-06 | No credential signatures in harness files         | Critical                 |
| HYG-07 | Dependency lockfile committed                     | Medium                   |
| HYG-08 | MCP config uses env interpolation for credentials | Critical                 |

The severity labels above follow SPEC §7.3. No catalog id is unmapped. SPEC §7.3 lists `CTX-07` both in the broad `CTX-03…CTX-08` Low range and again with the README check; this is a duplicate mention with the same Low result, so there is no behavior change to resolve in Phase 0.
