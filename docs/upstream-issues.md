# Draft upstream issue: case-insensitive README detection

**Title:** Detect root README files without requiring uppercase `README.md`

**Observed in:** harness-score 1.8.3, check `CTX-07`.

**Reproduction:** place a Markdown file named `Readme.md` or `readme.md` at the repository root and run the scanner. The scanner reports that no root `README.md` is present even though the README exists on case-insensitive and case-sensitive filesystems.

**Suggested behavior:** recognize common root README casing variants while reporting the matched path exactly. Keep the check's stable ID and scoring behavior.

This is a draft only; it has not been filed.
