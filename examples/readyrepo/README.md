# readyrepo scanning readyrepo

This is an actual local self-scan of the readyrepo source checkout, captured on 2026-11-21 during the public-onboarding changes. It is a snapshot, not a release certification. The commit recorded by Git predates the uncommitted onboarding changes; the report records that the working tree was dirty.

[Open the summary](scan-output/summary.md) · [Inspect findings](scan-output/findings.json) · [Review evidence](scan-output/verification.md) · [Raw harness-score output](scan-output/raw/harness-score.json)

## Reproduce it

With readyrepo installed, run this from the readyrepo source directory:

```sh
readyrepo scan . --format json,md,verification --out /tmp/readyrepo-public-demo
```

The files are written to `/tmp/readyrepo-public-demo/readyrepo/scan-output/`. This showcase preserves that repository/scan-output layout. Your current checkout may produce different findings.

No target application code or provider requests were executed. Scanner leads remain visible for review; the scan does not establish runtime correctness. The underlying harness-score report and score are preserved; no performance improvement is claimed.

The [walkthrough video](../../docs/media/readyrepo-demo.mp4) illustrates the installed CLI workflow using example repository names and shortened output. It is not a terminal screen recording, and it does not show a live API call. Local commands are checked using an installed tarball before the npm release. The visuals and video use no private client repository material.
