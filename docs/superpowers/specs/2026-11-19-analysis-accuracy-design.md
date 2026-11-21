# Analysis accuracy correction scope

## Intent

Correct readyrepo's interpretation, evidence, and generated guidance without changing harness-score's report or score. This is maintenance of existing scan/explain/agents/docs/plan functionality, not a new delivery phase or CLI product expansion.

The acceptance exercise established that execution and guardrails work, but analysis contains false CI failures, invalid directory rejection, nested-checkout contamination, command/hook parsing errors, poor context ranking, and overconfident plans. Public regression fixtures must be invented minimal examples. Do not copy private repositories, filenames unique to them, reports, credentials, or generated responses into this repo.

## Chosen approach

Use shared, deterministic repository facts and explicit assessment metadata. Correct known facts locally; preserve uncertainty for everything else. Generated content stays a reviewed draft. Do not add an extra model-based fact-check call, replace the scanner, introduce a readyrepo score, expand provider support, or redesign all CLI commands.

Alternatives rejected: patching upstream raw reports hides provenance; relying only on stronger prompts leaves false-positive gates and directory validation broken; a second AI reviewer adds cost without establishing truth.

## Contracts

1. Preserve sanitized `raw/harness-score.json` and scanner scores. Existing redaction and absolute-target-path sanitization remain in force.
2. Normalize against an inventory that excludes nested repositories/worktrees, symlinks, and known generated/cache directories. Keep root metadata discovery working. Do not execute target commands, scripts, hooks, imports, tests, or installers.
3. Add optional finding `assessment` metadata with verdict `supported`, `unverified`, `false-positive`, or `not-applicable`, a bounded explanation, and repository-safe evidence. Absent assessment means unverified. Supported means corroborated by static repository evidence, not executed successfully.
4. Retain rejected findings in JSON/explain/verification for provenance. Exclude only explicit false-positive/not-applicable findings from actionable counts and severity gates. Unverified findings still gate, including all unresolved credential warnings. Legacy `contested` without an explicit verdict must not silently disable gating.
5. Remediation tasks require supported findings. Unverified findings may produce verification-only tasks. False-positive/not-applicable findings produce triage entries, never remediation. An AI verdict cannot relax a deterministic gate.
6. Additive schema fields ship as schemaVersion `1.1`; readers accept existing `1.0` documents without assessments. Mapping version becomes `3` once for this correction batch. Package version remains unchanged until separately authorized.
7. Normalize supported Bitbucket YAML anchors/aliases and follow active pipeline scripts. Test definitions, comments, or strings that merely contain “test” are not proof tests execute. Ambiguous/invalid configurations remain unverified, never auto-dismissed.
8. Allow in-scope directory paths only in onboarding `components[*].path`. File citations and reading paths remain files; line references require real files and valid lines. Reject escaping, symlink, nested-checkout, and nonexistent paths.
9. Commands have source provenance, working directory, purpose, and documented/inferred classification. Do not equate installed tooling with a complete documented verification command. Never label static discovery “execution verified.”
10. Runtime selection excludes tests/fixtures. Find service-local docs, manifests, tests, and real entrypoints. Both documentation modes use the same deterministic reading selection. Keep bounded prompt limits: API agents/docs 32,000 characters, work plan 48,000; agent-additions context 20,000. Never bypass the send allowlist, environment/credential denial, or redactor to improve coverage.
11. Remove unsupported forced temperature from provider calls. Persist bounded, redacted provider warnings alongside usage. Tests never call real providers.
12. Render findings as observations, not affirmative strengths. Dependent rule-validity/scope/size checks are not applicable when no scoped rules exist. License absence and length thresholds remain policy/heuristic observations; do not silently suppress credential/security checks.

## Cross-cutting behavior

- Metadata and verdicts are deterministic; no model can declare a scanner finding false-positive for gate purposes.
- A default path policy is internal. Do not revive the unused `excludedPaths` config or introduce a broad new option surface.
- Do not claim the upstream raw score was recalculated on the filtered inventory. It remains the adapter output. Explain the distinction in report observations.
- For grouped checks, assess children before grouping. Group only active children. Preserve dismissed-child evidence in review output. A genuinely missing script must not disappear because another child is a redirection false positive.
- Do not infer runtime truth, live environment state, private-repository licensing intent, or successful test execution from file existence.
- Existing files are not adopted automatically. Keep reviewed drafts and existing overwrite safeguards.

## Completion

All work is complete only when the implementation plan's focused tests and the full lint/typecheck/test/build/self-scan pass, a locally packed consumer smoke test passes, generated schemas/documentation describe the new metadata, and an external report records any remaining uncertainty. Live revalidation on private samples is optional and requires the user's authorization and credentials; keep it outside the repo and normal tests.
