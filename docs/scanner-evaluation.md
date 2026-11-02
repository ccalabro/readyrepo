# Scanner evaluation

Evaluation date: 2026-11-02. The runs used separate throwaway clones of the same two public repositories. The exact pins, commands and limitations are in [the evaluation procedure](SCANNER_EVAL.md).

## Current runs

| Scanner                  | Version             | Express: 1c6f1b0…                           | FastAPI: 79cab5b…                | Notes                                                                                             |
| ------------------------ | ------------------- | ------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------- |
| **harness-score**        | 1.8.3               | 39/105 (37%), L0 Unharnessed                | 59/105 (56%), L0 Unharnessed     | TypeScript library API; deterministic local scan; readyrepo's adapter.                            |
| Microsoft AgentRC        | 2.1.0 (`7003319…`)  | Level 0; 25 criteria                        | Level 0; 25 criteria             | Current CLI now includes a readiness score across nine pillars; different rubric and level scale. |
| `@kodus/agent-readiness` | 0.1.3               | Level 1                                     | Level 1                          | Seven pillars; different maturity scale. `--no-web` used.                                         |
| AgentReady               | 2.52.3 (`3bbb30e…`) | 37.8/100, Needs Improvement; 24/34 assessed | 57.5/100, Bronze; 28/34 assessed | Python tool; report written outside the checkout; assessment may use the GitHub API.              |
| Charter                  | 1.0.0               | 59 final (71 base); 4 findings              | 59 final (75 base); 3 findings   | Go binary; JSON output directed outside the checkout.                                             |

These scores cannot be ranked directly: the scanners use different checks, weights, applicability rules and level names. The current run does not reproduce the earlier error counts because the draft's nine manually checked facts and per-fact records were not saved. Those historical numbers are preserved below only as context, not as current results.

## Historical comparison from the 2026-10-30 draft

| Scanner                  | Version in draft           | Reported wrong results out of 9 | Draft note                                                                       |
| ------------------------ | -------------------------- | ------------------------------: | -------------------------------------------------------------------------------- |
| harness-score            | 1.8.3                      |                               1 | Missed `Readme.md` casing.                                                       |
| Microsoft AgentRC        | Draft version not recorded |                               2 | Ruff in `pyproject.toml`; `uv.lock`.                                             |
| `@kodus/agent-readiness` | 0.1.3                      |                               5 | npm release was reported as several months behind its source at that time.       |
| ambient-code/agentready  | Version not recorded       |                               3 | Python runtime; draft reported GitHub API use during scanning.                   |
| use-charter/charter      | Version not recorded       |                0 of a small set | Draft noted target writes by default and a rubric that asks for its own CI gate. |

The historical table is copied from the project spec's original comparison. The fact inventory and evidence were not included, so the wrong-result counts are not independently verifiable here.

## Conclusion

harness-score remains the chosen adapter because readyrepo can call its typed TypeScript API in-process, preserve stable check IDs, and run the scan locally without another runtime dependency. This is an integration choice, not a claim that its score is more accurate than other scanners. The updated runs do not establish an accuracy winner.

## Re-run

At the next release review, follow [`SCANNER_EVAL.md`](SCANNER_EVAL.md) in fresh clones at the same target commits. Update the version, date, score and findings count columns above. If the code or facts change, record a new manually verified fact inventory before reporting an accuracy/error count.
