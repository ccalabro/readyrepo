# Saleor multi-repository sample scan

This is a sample run on public repositories, not client work.

| Target | Upstream                                   | Role | License      | Commit                                     | Commit date |
| ------ | ------------------------------------------ | ---- | ------------ | ------------------------------------------ | ----------- |
| api    | https://github.com/saleor/saleor           | api  | BSD-3-Clause | `dfbf13948fa0f71094555fcbbbe4ceccf9ce4eff` | 2026-11-02  |
| web    | https://github.com/saleor/saleor-dashboard | web  | BSD-3-Clause | `9dc500a81983ab0d5718c79ba7d7c84caf08acf1` | 2026-11-02  |

- Commit: `dfbf13948fa0f71094555fcbbbe4ceccf9ce4eff` (api)
- readyrepo version: `0.1.0`
- harness-score version: `1.8.3`
- Command used: `node dist/cli.js scan --targets <targets.yaml> --format json,md,verification --out <output-dir>/saleor-multi`

Both BSD-3-Clause licenses were checked in the pinned upstream `LICENSE` files. To rerun locally, check out each commit into `api/` and `web/` beside `targets.yaml`, then run the listed command with paths adjusted to your checkout location. Findings are leads for review.
