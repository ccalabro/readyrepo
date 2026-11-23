import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { classifyCommandReference } from "../src/normalize/commandReferences.js";
import { runSupplementaryChecks } from "../src/normalize/supplementary.js";

describe("command reference classification", () => {
  it.each([
    ["mypy.ini", "file"],
    ["ruff.toml", "file"],
    [".importlinter", "file"],
    ["This project mentions pnpm in its setup notes.", "unknown"],
    ["uv add <pkg>", "template"],
    ["uv run python scripts/<name>.py", "template"],
    ["make prod-*", "template"],
    ["pnpm run <task>", "template"],
    ["make deploy", "invocation"],
    ["uv run python scripts/report.py", "invocation"],
    ["pnpm lint", "invocation"],
    ["$ corepack pnpm lint", "invocation"],
    ["cd service && npm test", "unknown"],
    ['pnpm test -- "file name.test.ts"', "invocation"],
  ] as const)("classifies %s", (text, expected) => {
    expect(classifyCommandReference(text)).toBe(expected);
  });

  it("reports only concrete missing commands with an available manifest", async () => {
    const makeContext = (files: Record<string, string>): RepoContext => ({
      root: "/fixture",
      git: async () => "",
      listFiles: async () => Object.keys(files),
      readText: async (path) => files[path] ?? null,
    });
    const noise = await runSupplementaryChecks(
      makeContext({
        "AGENTS.md":
          "Use `mypy.ini` and see `ruff.toml`. This project mentions pnpm in prose.\n",
        "pyproject.toml": "[tool.ruff]\n",
      }),
    );
    expect(noise.map((finding) => finding.source.check)).not.toContain(
      "READY-01",
    );

    const templates = await runSupplementaryChecks(
      makeContext({
        "AGENTS.md":
          "`uv add <pkg>`\n`uv run python scripts/<name>.py`\n`make prod-*`\n`pnpm run <task>`\n`uv add requests`\n",
        "pyproject.toml": "[project]\n",
        Makefile: "deploy:\n\ttrue\n",
        "package.json": JSON.stringify({ scripts: { test: "vitest" } }),
      }),
    );
    expect(templates.map((finding) => finding.source.check)).not.toContain(
      "READY-01",
    );
  });

  it("retains missing concrete scripts, targets, and Python files when definitions are available", async () => {
    const files: Record<string, string> = {
      "AGENTS.md":
        "`pnpm missing-script`\n`make missing-target`\n`uv run python scripts/missing.py`\n",
      "package.json": JSON.stringify({ scripts: { test: "vitest" } }),
      Makefile: "test:\n\tpytest\n",
      "pyproject.toml": "[project]\nname='sample'\n",
      "scripts/existing.py": "print('ok')\n",
    };
    const context: RepoContext = {
      root: "/fixture",
      git: async () => "",
      listFiles: async () => Object.keys(files),
      readText: async (path) => files[path] ?? null,
    };
    const findings = await runSupplementaryChecks(context);
    const commands = findings.filter(
      (finding) => finding.source.check === "READY-01",
    );
    expect(commands).toHaveLength(3);
    expect(
      commands.every((finding) => finding.assessment?.verdict === "supported"),
    ).toBe(true);
  });
});

it("does not call package executors missing scripts while retaining explicit script validation", async () => {
  const files: Record<string, string> = {
    "AGENTS.md":
      "`corepack pnpm exec node dist/cli.js scan .`\n`pnpm dlx example-tool`\n`npm exec -- vitest`\n`yarn dlx example-tool`\n`bun x example-tool`\n`pnpm run exec`\n`pnpm x`\n",
    "package.json": JSON.stringify({ scripts: { test: "vitest" } }),
  };
  const context: RepoContext = {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => Object.keys(files),
    readText: async (path) => files[path] ?? null,
  };
  const findings = (await runSupplementaryChecks(context)).filter(
    (finding) => finding.source.check === "READY-01",
  );
  expect(findings).toHaveLength(2);
  expect(findings.map((finding) => finding.observation).join(" ")).toContain(
    "pnpm run exec",
  );
  expect(findings.map((finding) => finding.observation).join(" ")).toContain(
    "pnpm x",
  );
});
