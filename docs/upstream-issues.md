# Draft upstream issue: case-insensitive README detection

**Title:** Detect root README files without requiring uppercase `README.md`

**Observed in:** harness-score 1.8.3, check `CTX-07`.

**Reproduction:** place a Markdown file named `Readme.md` or `readme.md` at the repository root and run the scanner. The scanner reports that no root `README.md` is present even though the README exists on case-insensitive and case-sensitive filesystems.

**Suggested behavior:** recognize common root README casing variants while reporting the matched path exactly. Keep the check's stable ID and scoring behavior.

This is a draft only; it has not been filed.

---

# Draft upstream issue: CTX-01 failure title states the opposite of the result

**Title:** Use a missing-context title when CTX-01 fails

**Observed in:** harness-score 1.8.3, check `CTX-01`.

**Reproduction:** scan a repository without a root `AGENTS.md`, `CLAUDE.md`, or `GEMINI.md`. The check has `passed: false` and evidence that no agent context file was found, but its title remains `Agent context file present (AGENTS.md)`.

**Suggested behavior:** use a failure title such as `No root agent context file found` when the check fails, while retaining the existing title when it passes. The observation and remediation already describe the failure correctly.

This is a draft only; it has not been filed. readyrepo applies a local title correction while preserving the scanner check ID, evidence, and score.
