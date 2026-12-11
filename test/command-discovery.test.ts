import { describe, expect, it } from "vitest";
import { discoverCommands } from "../src/facts/commands.js";
import type { RepoContext } from "../src/facts/repoContext.js";
import {
  isDocumentedCommand,
  runSupplementaryChecks,
} from "../src/normalize/supplementary.js";

function context(files: Record<string, string>): RepoContext {
  return {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => Object.keys(files).sort(),
    readText: async (path) => files[path] ?? null,
  };
}

describe("documented command discovery", () => {
  it("uses npm run for custom scripts while preserving the npm test shortcut", async () => {
    const found = await discoverCommands(
      context({
        "package.json": JSON.stringify({
          scripts: {
            test: "vitest run",
            build: "vite build",
            lint: "eslint .",
            format: "prettier --check .",
            typecheck: "tsc --noEmit",
          },
        }),
      }),
    );
    expect(found.map(({ command }) => command).sort()).toEqual(
      [
        "npm test",
        "npm run build",
        "npm run lint",
        "npm run format",
        "npm run typecheck",
      ].sort(),
    );
  });

  it("preserves scoped Python tasks from mise and active CI without inventing broad checks", async () => {
    const found = await discoverCommands(
      context({
        "pyproject.toml": "[project]\ndependencies=['ruff','mypy','pytest']\n",
        "mise.toml":
          "[tasks.test]\nrun = 'uv run pytest tests'\n\n[tasks.lint]\nrun = 'uv run ruff format --check .'\n\n[tasks.typecheck]\nrun = 'uv run mypy src/domain src/application'\n",
        "bitbucket-pipelines.yml":
          "pipelines:\n  default:\n    - step:\n        script:\n          - uv sync --extra dev\n          - uv run pytest tests\n          - uv run ruff format --check .\n          - uv run mypy src/domain src/application\n",
        "AGENTS.md": "Use `mise run test`.\n",
      }),
    );
    expect(found).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          command: "mise run test",
          purpose: "test",
          cwd: ".",
          provenance: "documented",
          source: { kind: "file", path: "mise.toml", line: 1 },
        }),
        expect.objectContaining({
          command: "uv run ruff format --check .",
          purpose: "format",
        }),
        expect.objectContaining({
          command: "uv run mypy src/domain src/application",
          purpose: "typecheck",
        }),
      ]),
    );
    expect(found.some((item) => item.command === "uv run mypy .")).toBe(false);
    expect(found.some((item) => item.command === "uv sync --extra dev")).toBe(
      true,
    );
  });

  it("tracks root and service commands with cwd and test file presence separately", async () => {
    const found = await discoverCommands(
      context({
        Makefile:
          "test:\n\tcd backend && python manage.py test\n\tcd frontend && pnpm test\n",
        "frontend/package.json": JSON.stringify({
          scripts: { test: "vitest run" },
        }),
        "frontend/pnpm-lock.yaml": "lockfileVersion: '9.0'\n",
        "frontend/tests/widget.test.ts": "it('works', () => {});\n",
        "backend/tests/test_widget.py": "def test_widget(): pass\n",
      }),
    );
    expect(found).toContainEqual(
      expect.objectContaining({
        command: "make test",
        cwd: ".",
        purpose: "test",
      }),
    );
    expect(found).toContainEqual(
      expect.objectContaining({
        command: "pnpm test",
        cwd: "frontend",
        purpose: "test",
      }),
    );
    expect(found.some((item) => item.command.includes("npm ci"))).toBe(false);
  });

  it("does not infer npm ci or resolve environment based dependencies", async () => {
    const found = await discoverCommands(
      context({
        "package.json": JSON.stringify({
          scripts: { test: "vitest run" },
          dependencies: { privatePackage: "$" + "{PRIVATE_PACKAGE}" },
        }),
        "src/index.ts": "export {};",
      }),
    );
    expect(found.map(({ command }) => command)).toEqual(["npm test"]);
    expect(JSON.stringify(found)).not.toContain("$" + "{PRIVATE_PACKAGE}");
  });

  it("reports test-file presence separately from a documented single-test recipe", async () => {
    const repo = context({
      "package.json": JSON.stringify({ scripts: { test: "vitest run" } }),
      "test/widget.test.ts": "it('works', () => {});\n",
    });
    const findings = await runSupplementaryChecks(repo);
    const recipe = findings.find(
      (finding) => finding.source.check === "READY-03",
    );
    expect(recipe?.observation).toBe(
      "Test files exist, but no documented single-test command was found.",
    );
    expect(recipe?.evidence[0]).toMatchObject({
      kind: "file",
      path: "test/widget.test.ts",
      line: 1,
    });
    expect(await isDocumentedCommand(repo, "npm test")).toBe(true);
    expect(
      await isDocumentedCommand(repo, "npm test -- test/widget.test.ts"),
    ).toBe(true);
  });

  it("accepts a focused test command documented in CONTRIBUTING.md or CLAUDE.md", async () => {
    const contributing = context({
      "package.json": JSON.stringify({ scripts: { test: "vitest run" } }),
      "test/docs-context.test.ts": "it('works', () => {});\n",
      "CONTRIBUTING.md":
        "Run one test file with `corepack pnpm exec vitest run test/docs-context.test.ts`. Tests use synthetic repositories.\n",
    });
    expect(await discoverCommands(contributing)).toContainEqual(
      expect.objectContaining({
        command: "corepack pnpm exec vitest run test/docs-context.test.ts",
        purpose: "single-test",
        provenance: "documented",
        cwd: ".",
        source: { kind: "file", path: "CONTRIBUTING.md", line: 1 },
      }),
    );
    expect(
      (await runSupplementaryChecks(contributing)).map(
        (finding) => finding.source.check,
      ),
    ).not.toContain("READY-03");

    const claude = context({
      "tests/test_widget.py": "def test_widget(): pass\n",
      "CLAUDE.md": "Run one test with `uv run pytest tests/test_widget.py`.\n",
    });
    expect(await discoverCommands(claude)).toContainEqual(
      expect.objectContaining({
        command: "uv run pytest tests/test_widget.py",
        purpose: "single-test",
        provenance: "documented",
        source: { kind: "file", path: "CLAUDE.md", line: 1 },
      }),
    );
    expect(
      (await runSupplementaryChecks(claude)).map(
        (finding) => finding.source.check,
      ),
    ).not.toContain("READY-03");
  });

  it("does not treat a suite command, a script body, or a plan note as a single-test recipe", async () => {
    const hidden = context({
      "package.json": JSON.stringify({
        scripts: { test: "vitest run test/widget.test.ts" },
      }),
      "test/widget.test.ts": "it('works', () => {});\n",
      "CONTRIBUTING.md": "Run the suite with `corepack pnpm test`.\n",
      "docs/superpowers/plans/note.md":
        "Run `corepack pnpm exec vitest run test/widget.test.ts`.\n",
      "CHANGELOG.md":
        "Try `corepack pnpm exec vitest run test/widget.test.ts`.\n",
    });
    expect(
      (await runSupplementaryChecks(hidden)).find(
        (finding) => finding.source.check === "READY-03",
      )?.observation,
    ).toBe(
      "Test files exist, but no documented single-test command was found.",
    );

    const readme = context({
      "README.md":
        "Run one test file with `corepack pnpm exec vitest run test/widget.test.ts`.\n",
      "test/widget.test.ts": "it('works', () => {});\n",
    });
    expect(
      (await runSupplementaryChecks(readme)).map(
        (finding) => finding.source.check,
      ),
    ).not.toContain("READY-03");
  });
});
