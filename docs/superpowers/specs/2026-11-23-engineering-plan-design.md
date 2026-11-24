# Engineering work plans

Implement the engineering-first scope approved in the conversation: a practical default plan and saved-scan input, followed by a launch playbook. Combined multi-repository plans remain a later feature.

## Approaches

Keep the existing calendar roadmap as the default, replace it entirely, or add an engineering default with an explicit roadmap option. Use the third approach: `--style engineering` (default) and `--style roadmap` preserve the consulting workflow while giving engineers ordered, independently usable tasks.

## Behavior

- Engineering plans contain a summary and at most 20 tasks. Each task has an ID, finding references, verify/remediate kind, outcome, ordered implementation steps, acceptance criteria, effort range, source citations, dependencies, and optional validation commands.
- Validate IDs and dependency graphs; order dependencies first, then severity and effort. Show up to three starting tasks, followed by the full backlog. Never schedule rejected findings or remediate unverified ones. Drop tasks blocked by a dropped prerequisite and disclose the drops.
- Validation commands must exactly match the selected documented command inventory, including working directory. Show provenance and label execution unverified. Reject invented commands rather than presenting them as checked.
- Both API and agent delivery use the same task requirements. Agent delivery writes only a prompt; API delivery renders structured, validated output. Targets remain read-only.
- `plan <target> --from <findings.json-or-scan-output-directory>` reads the saved per-repository document without running the scanner. Require matching repository name and commit and clean recorded/current checkouts, since older scans do not fingerprint dirty contents. Explain mismatches and require a fresh clean scan. Record scan timestamp and content digest, retaining exact finding IDs and assessments; current send policy still governs included evidence.
- Invalid input and dry-run must not call providers or write output. Output remains `<out>/<repo>/work-plan/`.

## Constraints and launch

Keep harness-score as source data; add no score. No code execution in scanned repositories, real provider calls in tests, publishing, repository visibility changes, release tags, or posting. Update README, CLI reference, first-run guide and changelog. Prepare a personal launch plan outside this repository with owner-run release steps, current community rules/links, dated post drafts, feedback prompts and follow-up measures. Claims must describe shipped functionality and limitations.
