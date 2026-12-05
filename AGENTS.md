# Agent instructions

## Commands

- Install: `corepack pnpm install`
- Build: `corepack pnpm build`
- Test: `corepack pnpm test`
- Lint and format check: `corepack pnpm lint`
- Typecheck: `corepack pnpm typecheck`

## Conventions that differ from defaults

- TypeScript is strict, ESM, and uses explicit `.js` import extensions.
- Keep harness-score's output as the scanner's source data; do not add a readyrepo score.
- Keep changes within the active delivery phase.

## Boundaries

- Never execute code from a scanned repository or write into it.
- readyrepo's own git calls on scanned repositories are limited to `rev-parse`, `ls-files`, `log`, and `status --porcelain`.
- Agents working on this repository may stage and commit their changes on the current branch. Never push, force-push, rewrite published history, merge, or create tags.
- Keep provider calls within the AI layer; tests use recorded outputs and never call real providers.
- Never print or store matched secret values. Keep private review material out of this repo.
- Do not publish packages, create release tags, or make this repository public.

## Before you finish

- Run `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`.
- Run `corepack pnpm exec node dist/cli.js scan . --fail-on high`.
- Check `git status` for generated files and secrets.
- Confirm scanner output contains no absolute target paths.
