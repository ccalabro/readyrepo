# Contributing to readyrepo

Bug reports, clearer examples, and small fixes are welcome. For scanner findings, include a minimal public or synthetic reproduction and say what you expected. Keep client code, credentials, and private reports out of issues and pull requests.

## Develop locally

Requires Node.js 20+ and Corepack with pnpm:

```sh
git clone https://github.com/ccalabro/readyrepo.git
cd readyrepo
corepack pnpm install
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec node dist/cli.js scan . --fail-on high
```

From a built checkout, use `node dist/cli.js` wherever the user guides show the installed `readyrepo` command. For example, `node dist/cli.js scan . --out /tmp/readyrepo-review`.

Run one test file with `corepack pnpm exec vitest run test/docs-context.test.ts`. Tests use synthetic repositories and recorded provider responses; they do not need keys or call real providers.

## Keep changes focused

- Read [AGENTS.md](AGENTS.md) for repository boundaries.
- Use strict TypeScript, ESM, and explicit `.js` import extensions.
- Preserve harness-score's raw report and score; readyrepo does not add another readiness score.
- Keep provider calls inside the AI layer. Never execute scanned project code or add a real-provider test.
- For behavior changes, include a regression demonstrating the user-visible problem. Describe what changed and how you verified it.
- Keep generated drafts and estimates honest about what static evidence can establish.

Useful starting points: improve a confusing error message, document a reproducible workflow, or add a small synthetic case for a false-positive finding.

See [CLI.md](CLI.md) for the command contract and [docs/privacy.md](docs/privacy.md) for data handling.
