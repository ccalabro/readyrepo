# Public onboarding and showcase implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan continuously in the existing workspace. The user authorized all six recommendations and the checkpoint commit before this work.

**Goal:** Make readyrepo understandable on first visit and straightforward to try, with accurate docs, explicit artifact paths, and a shareable local video.

**Architecture:** Keep the five commands and evidence model. Add consistent completion guidance, narrow onboarding task suggestions at prompt construction, and present a checked-in synthetic demonstration through SVG and local MP4 media. Keep CLI.md as the detailed reference.

**Tech stack:** TypeScript, Vitest, Markdown, SVG, explainroo local voice/renderer, diagram-design.

## Constraints

- Preserve raw harness-score data and score. No target code execution, provider calls, publishing, or private sample material.
- Keep existing output layouts and flags. Use checkout commands until an npm release exists.
- User approved the six-point scope in the preceding conversation; proceed without additional approval gates.

## Review focus

- Partial multi-scans must list only artifacts actually written, including the index and successful target reports.
- Dry-runs must not claim output files were written; raw JSON stdout stays machine-readable.
- API generation must report its generation record outside the docs folder accurately.
- Empty actionable fix sets must explicitly allow empty suggestions; uncertain/rejected findings remain available for triage.
- Demo labels must distinguish executed local commands from illustrative API outputs and avoid implying improved agent performance.

## Task 1: Explicit completion guidance

- [x] Add failing CLI assertions for real paths and next steps across scan, local/agent/API generation, and plan.
- [x] Implement a small completion helper and call it after successful writes only; enumerate generated files/records and optional target writes. Preview paths remain previews.
- [x] Verify focused CLI tests and unchanged raw output/expected error behavior.

## Task 2: Better supported suggestions

- [x] Reproduce the prompt problem: all findings currently carry remediations into onboarding context, including rejected/unverified leads.
- [x] Add tests for a dedicated supported-fix allowlist, explicit empty suggestions, and retention of triage metadata without unsupported remediation copy.
- [x] Split prompt findings into allowed fixes and triage. Preserve the final filter and existing assessment semantics. Check prompt-budget regressions.

## Task 3: Public documentation and visual showcase

- [x] Rewrite README around one promise, visual demonstration, checkout quickstart, mode comparison, and clear next steps.
- [x] Add a focused first-run guide, accurate output tree, and a reusable synthetic/public showcase with factual provenance.
- [x] Correct CLI/privacy/provider-run drift and move internal improvement-review content out of the user reference.
- [x] Create an editorial SVG workflow/preview using diagram-design and a short English local explainroo MP4, captions, and reproducible sources. Inspect frames and verification results; do not upload or post.

## Task 4: Verification and review

- [x] Exercise the quickstart and generation modes locally with recorded outputs; inspect all linked artifacts and public media for private paths/secrets.
- [x] Run lint, typecheck, all tests, build, self-scan, and inspect git status. Verify no absolute target paths in scan artifacts.
- [x] Request an independent review if the available reviewer runtime works; otherwise document that limitation and perform a direct final review.

Only the pre-existing changes are committed by the initial user-requested checkpoint. Leave this new pass reviewable and uncommitted unless requested otherwise.


## Completion evidence

- Initial checkpoint committed as `43eb08c` before this pass.
- Completion and prompt-boundary regressions observed failing before implementation; empty-format follow-up observed failing before its fix.
- Final verification: 311 tests in 43 files passed; lint, typecheck, build, and required self-scan passed. Self-scan: zero actionable High/Critical findings.
- Documentation local links all resolve. Self-scan/example artifacts contain no absolute local target paths. Changed files contain no supplied API key or private sample-repository paths.
- Diagram: accessibility/self-check and geometry check pass; PNG inspected at actual size. User selected ccalabro.dev branding: white/slate/blue and Geist. PNG/video preserve the exact rendered type; portable SVG fallback is disclosed.
- Video: explainroo 0.6.1, 63.23 seconds, 1920 × 1080, captions and external subtitle files, check at 854px clean, verify passed with 100% narration understood. The final three-second outro hold is reported as near silence by verify and intentionally leaves time to read the project URL.
- Independent review runtime could not read the filesystem (missing code-mode host). A reviewer inspected relayed code/context instead, caught the empty-format next-path edge case, and verified the fix description. Root performed the full file, artifact, and test review.
- No paid provider calls, uploads, publishing, or changes to the two private sample targets. The new pass remains uncommitted for review.

## Decisions made during execution

- Kept the user-authorized existing workspace and made only the requested initial checkpoint commit; no branch/worktree mutations.
- User selected ccalabro.dev branding. Restyled the diagram, social image, and video to the website's actual light palette and Geist typography. Kept project style local instead of changing installed skill defaults.
- Used an actual self-scan and an illustrated video with shortened output, explicitly labeled. No private client examples, fabricated scores, or implied live API screen recording.
- Preserved the accepted empty-format behavior and opened raw JSON when no human report is requested.

- Quickstart follow-up: explicit package executors are not package scripts; skip that unsupported absence inference. Select the declared package CLI source, exclude documentation media from app context, and keep first-run guides in orientation rather than architecture specs. Each regression was observed failing before its fix.


## 2026-11-22 user-directed revision

The user requested a command-first walkthrough and npm-first usage. This supersedes the original checkout-first onboarding constraint: published-package usage leads the README and first-run guide, with an explicit npm-release-pending note until publication. Source build steps live in CONTRIBUTING.md. No package publication is authorized or performed.

- Video order: scan, multi-repository scan/targets, explain, plan with a coding agent, plan through the API, agents, docs, npm/npx installation.
- Emphasize scan and plan; distinguish combined scan reports from one-plan-per-target generation.
- Use installed `readyrepo` commands everywhere in the user-facing examples; preserve developer source commands in CONTRIBUTING.md.
- Refocus the diagram on scan → explain → plan, with agents/docs as optional follow-ups, keeping ccalabro.dev branding.
- Add package repository/homepage/issue metadata for the intended npm distribution.
- Locally pack/install the build and verify the installed bin and npx interface. Do not run the unpublished registry package or make provider calls.

Revision verification: nine isolated installed-package/npx checks passed; 311 source tests and typecheck passed. The new eight-scene, 107.47-second video passed its small-player layout and final audio/speech checks. The diagram and user-facing docs use the command-first workflow; README/CLI/first-run guide contain no source-build invocation examples.


## 2026-11-23 product-first video revision

The user requested a sales-oriented introduction before the command tutorial. The video now defines readyrepo, presents the value for engineering teams and consultants, states the walkthrough roadmap, and shows npm/npx installation before scan/explain/plan/agents/docs. The conclusion invites a first repository review and reinforces evidence, a discussable plan, and usable guidance. Claims remain limited to implemented capabilities; no performance, time-saving, or ROI figures are invented.

The commands retain multi-repository scans, targets files, per-target planning, and explicit agent/API delivery distinctions. The product story uses the approved ccalabro.dev branding and no private sample material. This supersedes the prior requirement to start directly with the scan command.
