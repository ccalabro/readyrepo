# Docs delivery choice design

## Intent

`readyrepo docs` should ask whether to draft onboarding files through a provider API or prepare a prompt for a coding agent. File selection stays local. The API path sends a small complete pack in one call. The agent path does not call a provider.

## Goals

- Ask the user to choose an API draft or a coding-agent prompt.
- Build that choice from a deterministic local reading pack.
- Send the API pack whole, up to the existing 32,000-character limit.
- Write a pasteable agent prompt that names the repository path and reading order without pasting file bodies.
- Keep citation verification, dry-run review, and the rule that detected services are candidates rather than proof of production use.

## Non-goals

- Add a second prose call or an open-ended provider loop.
- Execute repository code, install packages, or write generated docs into the target.
- Change the `agents` or `plan` commands.
- Teach the agent prompt to operate a specific coding-agent CLI.

## Approaches

1. Always call the provider. This keeps one implementation, but it cannot use a local coding agent and keeps spending the prompt budget on partial files.
2. Always emit an agent prompt. This avoids provider keys and truncation, but removes the current citation-checked draft for users who want it.
3. The selected design asks. The API path drafts from a complete local pack. The agent path writes instructions and a prompt for Claude Code, Codex, Grok, or Copilot.

## Design

1. `readyrepo docs <target>` asks whether to use a provider API or prepare a coding-agent prompt. `--via api` and `--via agent` answer that choice for scripts. A non-interactive run without one of those flags exits 2 and writes nothing.
2. The API path asks for the provider and model when flags omit them. It checks that provider's key variable before scanning or sending. A missing key exits 2 and names the variable. It then makes one prose call. `--decisions` stays on that same call. Dry-run, confirmation, and citation checks remain. Failed citation verification writes nothing.
3. The agent path makes no network call and does not require a provider key. It writes `AGENT_PROMPT.md` under `docs/onboarding/` in the output directory. The file tells the user to open Claude Code, Codex, Grok, or Copilot at the given repository path and paste the prompt. The prompt lists the reading order and finding IDs as paths. It does not paste file bodies, and it does not write docs into the target.
4. Both paths share one local walk over eligible, redacted, non-credential files. Seat the root guide (`README.md`, otherwise `AGENTS.md`, `CLAUDE.md`, or `GEMINI.md`), the docs entry (`docs/README.md`, `docs/index.md`, or the first relative `docs/` link from the root guide), and one runtime entry (`handler`, composition root, or `main`/`index`/`app`, otherwise the most-imported source file).
5. Add one optional spec when a real document exists: `specs/**/spec.md` excluding archive, otherwise a linked architecture or getting-started document, otherwise one `docs/adr/*.md` file. If none exist, omit it and report that no primary spec was found. Classify `specs/**/spec.md` as documentation. Keep code specs such as `*.spec.ts` as tests.
6. The API call sends that pack whole, plus the existing bounded graph summary and findings. If the call exceeds 32,000 characters, shorten the spec, then the runtime entry, and the root guide last. Do not shrink the graph summary ahead of those files, and do not add CI, service, or review-tooling files when that would truncate the pack. Those candidates remain in the graph summary.
7. Dry-run for the API path lists each pack file, its role, and whether it is complete or truncated, without sending. Dry-run for the agent path prints the reading order and prompt destination without writing the prompt file.

## Constraints and trade-offs

- One prose call cannot also carry deep service implementations. The graph summary covers those candidates; the agent can open them itself.
- A repository may have no spec and no docs entry. The walk reports the gap instead of substituting Speckit or review-bot files.
- The agent prompt cannot be citation-checked by readyrepo because the agent writes the docs later.

## Tests

- A repository with no spec still selects the root guide and runtime entry, and reports that no primary spec was found.
- A `docs/README.md` entry point is selected without a provider call.
- `specs/**/spec.md` is documentation, while `*.spec.ts` remains a test.
- The API pack stays whole unless it exceeds the prompt limit, and truncation follows spec, runtime entry, then root guide.
- The agent prompt contains the repository path, reading-order paths, and finding IDs, and does not contain file bodies.
- Provider tests use recorded outputs and do not call a real provider.

## Open to the builder

- Choose the exact interactive prompt wording and the flag parser details.
- Choose how the runtime entry is identified from the existing graph when several entry names match, as long as the result is deterministic.
