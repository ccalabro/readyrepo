# readyrepo scanning readyrepo

This is a local self-scan of the readyrepo source checkout at readyrepo 0.1.2, captured on 2026-12-11. It is a snapshot, not a release certification. The recorded commit is `f2f05c02924f9c377c1c57973392665446b3eb8c`, and the report records a clean working tree.

[Open the summary](scan-output/summary.md) · [Inspect findings](scan-output/findings.json) · [Review evidence](scan-output/verification.md) · [Raw harness-score output](scan-output/raw/harness-score.json)

## Reproduce it

With readyrepo installed, run this from the readyrepo source directory:

```sh
readyrepo scan . --format json,md,verification --out /tmp/readyrepo-public-demo
```

The files are written to `/tmp/readyrepo-public-demo/readyrepo/scan-output/`. This showcase preserves that repository/scan-output layout. Your current checkout may produce different findings.

No target application code or provider requests were executed. Scanner leads remain visible for review; the scan does not establish runtime correctness. The underlying harness-score report and score are preserved; no performance improvement is claimed.

The [walkthrough video](../../docs/media/readyrepo-demo.mp4) illustrates the installed CLI workflow using example repository names and shortened output. It is not a terminal screen recording, and it does not show a live API call. The visuals and video use no private client repository material.
