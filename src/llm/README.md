# AI layer

The AI layer uses the Vercel AI SDK with exact Node 20-compatible package pins: `ai` 6.0.321, `@ai-sdk/openai` 3.0.135, `@ai-sdk/anthropic` 3.0.137 and `@ai-sdk/xai` 3.0.148. Provider keys are read only from `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` and `XAI_API_KEY`. The model ID is required; no default model is configured.

Provider responses use Zod structured output. Deterministic repository commands, generated-folder boundaries and the Mermaid module graph remain local. Model-generated docs, agent additions and the optional `plan` command are rendered from structured, citation-verified data. Plan generation creates a 30/60/90 work plan using current findings and a bounded selection of relevant repository files; unknown finding IDs fail validation, and tasks with unsupported citations are dropped and recorded in `WORK_PLAN_GENERATED.md`.

The input policy excludes every `.env*` path before reading its contents, along with git-ignored paths, credentials, binaries and files with credential findings. Service discovery can still use environment variable names found in eligible source, configuration and documentation files. `sendAllowlist` can narrow the file set. Run `--dry-run` to see included files and an approximate token count without provider calls. Interactive runs ask before sending unless `--yes` is supplied. Never put a provider key in the target repository or prompt text.

The project tests providers with the AI SDK v3 mock model and recorded responses; tests do not use real keys or make provider calls. Real usage runs are recorded manually in [docs/llm-runs.md](../../docs/llm-runs.md).
