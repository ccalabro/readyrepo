<!-- Drafted by readyrepo v0.1.0 on 2026-11-21. Review and edit before committing. -->

## Commands
- Setup (cwd `.`): `corepack pnpm install` — source `AGENTS.md:5`.
- Setup (cwd `test/fixtures/py-strong`): `uv sync --locked` — source `test/fixtures/py-strong/AGENTS.md:5`.
- Setup (cwd `test/fixtures/py-strong`): `uv sync` — source `test/fixtures/py-strong/AGENTS.md:5`.
- Setup (cwd `test/fixtures/ts-strong`): `pnpm install` — source `test/fixtures/ts-strong/AGENTS.md:5`.
- Test (cwd `.`): `pnpm test` — source `package.json:28`.
- Test (cwd `.`): `corepack pnpm test` — source `AGENTS.md:7`.
- Test (cwd `test/fixtures/accuracy/multi-service`): `make test` — source `test/fixtures/accuracy/multi-service/Makefile:1`.
- Test (cwd `test/fixtures/accuracy/multi-service/frontend`): `pnpm test` — source `test/fixtures/accuracy/multi-service/frontend/package.json:4`.
- Test (cwd `test/fixtures/accuracy/python-pipeline`): `mise run test` — source `test/fixtures/accuracy/python-pipeline/mise.toml:1`.
- Test (cwd `test/fixtures/agent-file-drift`): `npm test` — source `test/fixtures/agent-file-drift/package.json:4`.
- Test (cwd `test/fixtures/agent-file-drift`): `pnpm test` — source `test/fixtures/agent-file-drift/AGENTS.md:5`.
- Test (cwd `test/fixtures/js-minimal`): `npm test` — source `test/fixtures/js-minimal/package.json:5`.
- Test (cwd `test/fixtures/py-strong`): `uv run pytest` — source `test/fixtures/py-strong/AGENTS.md:6`.
- Test (cwd `test/fixtures/ts-strong`): `npm test` — source `test/fixtures/ts-strong/package.json:4`.
- Test (cwd `test/fixtures/ts-strong`): `pnpm test` — source `test/fixtures/ts-strong/AGENTS.md:6`.
- Test (cwd `test/goldens/phase3/agents`): `pnpm test` — source `test/goldens/phase3/agents/AGENTS.md:4`.
- Lint (cwd `.`): `pnpm lint` — source `package.json:25`.
- Lint (cwd `.`): `corepack pnpm lint` — source `AGENTS.md:8`.
- Lint (cwd `test/fixtures/accuracy/python-pipeline`): `mise run lint` — source `test/fixtures/accuracy/python-pipeline/mise.toml:4`.
- Lint (cwd `test/fixtures/agent-file-drift`): `pnpm lint:missing` — source `test/fixtures/agent-file-drift/AGENTS.md:6`.
- Lint (cwd `test/fixtures/py-strong`): `uv run ruff check .` — source `test/fixtures/py-strong/AGENTS.md:7`.
- Lint (cwd `test/fixtures/ts-strong`): `npm lint` — source `test/fixtures/ts-strong/package.json:5`.
- Lint (cwd `test/fixtures/ts-strong`): `pnpm lint` — source `test/fixtures/ts-strong/AGENTS.md:7`.
- Format (cwd `.`): `pnpm format` — source `package.json:26`.
- Type check (cwd `.`): `pnpm typecheck` — source `package.json:27`.
- Type check (cwd `.`): `corepack pnpm typecheck` — source `AGENTS.md:9`.
- Type check (cwd `test/fixtures/accuracy/python-pipeline`): `mise run typecheck` — source `test/fixtures/accuracy/python-pipeline/mise.toml:7`.
- Type check (cwd `test/fixtures/py-strong`): `uv run mypy .` — source `test/fixtures/py-strong/AGENTS.md:8`.
- Type check (cwd `test/fixtures/ts-strong`): `npm typecheck` — source `test/fixtures/ts-strong/package.json:6`.
- Type check (cwd `test/fixtures/ts-strong`): `pnpm typecheck` — source `test/fixtures/ts-strong/AGENTS.md:8`.
- Build (cwd `.`): `pnpm build` — source `package.json:24`.
- Build (cwd `.`): `corepack pnpm build` — source `AGENTS.md:6`.
- Build (cwd `test/fixtures/agent-file-drift`): `make build-missing` — source `test/fixtures/agent-file-drift/AGENTS.md:7`.

## Candidate commands — confirm before use
- Candidate: `pnpm install` from `.` (inferred from `pnpm-lock.yaml`).
- Candidate: `pnpm install` from `test/fixtures/accuracy/multi-service/frontend` (inferred from `test/fixtures/accuracy/multi-service/frontend/pnpm-lock.yaml`).

## Conventions that differ from defaults
<!-- Add only concrete repository rules that differ from common defaults. -->

## Boundaries
- Avoid editing generated or vendored files under: `dist/`, `node_modules/`.

## Before you finish
- Run `pnpm test` from `.` (source `package.json:28`).
- Run `corepack pnpm test` from `.` (source `AGENTS.md:7`).
- Run `make test` from `test/fixtures/accuracy/multi-service` (source `test/fixtures/accuracy/multi-service/Makefile:1`).
- Run `pnpm test` from `test/fixtures/accuracy/multi-service/frontend` (source `test/fixtures/accuracy/multi-service/frontend/package.json:4`).
- Run `mise run test` from `test/fixtures/accuracy/python-pipeline` (source `test/fixtures/accuracy/python-pipeline/mise.toml:1`).
- Run `npm test` from `test/fixtures/agent-file-drift` (source `test/fixtures/agent-file-drift/package.json:4`).
- Run `pnpm test` from `test/fixtures/agent-file-drift` (source `test/fixtures/agent-file-drift/AGENTS.md:5`).
- Run `npm test` from `test/fixtures/js-minimal` (source `test/fixtures/js-minimal/package.json:5`).
- Run `uv run pytest` from `test/fixtures/py-strong` (source `test/fixtures/py-strong/AGENTS.md:6`).
- Run `npm test` from `test/fixtures/ts-strong` (source `test/fixtures/ts-strong/package.json:4`).
- Run `pnpm test` from `test/fixtures/ts-strong` (source `test/fixtures/ts-strong/AGENTS.md:6`).
- Run `pnpm test` from `test/goldens/phase3/agents` (source `test/goldens/phase3/agents/AGENTS.md:4`).
- Run `pnpm lint` from `.` (source `package.json:25`).
- Run `corepack pnpm lint` from `.` (source `AGENTS.md:8`).
- Run `mise run lint` from `test/fixtures/accuracy/python-pipeline` (source `test/fixtures/accuracy/python-pipeline/mise.toml:4`).
- Run `pnpm lint:missing` from `test/fixtures/agent-file-drift` (source `test/fixtures/agent-file-drift/AGENTS.md:6`).
- Run `uv run ruff check .` from `test/fixtures/py-strong` (source `test/fixtures/py-strong/AGENTS.md:7`).
- Run `npm lint` from `test/fixtures/ts-strong` (source `test/fixtures/ts-strong/package.json:5`).
- Run `pnpm lint` from `test/fixtures/ts-strong` (source `test/fixtures/ts-strong/AGENTS.md:7`).
- Run `pnpm typecheck` from `.` (source `package.json:27`).
- Run `corepack pnpm typecheck` from `.` (source `AGENTS.md:9`).
- Run `mise run typecheck` from `test/fixtures/accuracy/python-pipeline` (source `test/fixtures/accuracy/python-pipeline/mise.toml:7`).
- Run `uv run mypy .` from `test/fixtures/py-strong` (source `test/fixtures/py-strong/AGENTS.md:8`).
- Run `npm typecheck` from `test/fixtures/ts-strong` (source `test/fixtures/ts-strong/package.json:6`).
- Run `pnpm typecheck` from `test/fixtures/ts-strong` (source `test/fixtures/ts-strong/AGENTS.md:8`).
