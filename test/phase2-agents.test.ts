import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { createRepoContext } from "../src/facts/repoContext.js";
import { generateAgentFiles } from "../src/llm/agents.js";
import { runSupplementaryChecks } from "../src/normalize/supplementary.js";

function context(files: Record<string, string>): RepoContext {
  return {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => Object.keys(files).sort(),
    readText: async (path) => files[path] ?? null,
  };
}

describe("deterministic starter agent files", () => {
  it("generates short verified command sections and Claude's shared-file reference", async () => {
    const repo = context({
      "package.json": JSON.stringify({
        scripts: {
          test: "vitest run",
          lint: "biome check",
          typecheck: "tsc --noEmit",
          build: "tsup",
        },
      }),
      "pnpm-lock.yaml": "lockfileVersion: '9.0'\n",
      "AGENTS.md": "# Existing instructions\n",
      "src/index.ts": "export {};\n",
      "test/example.test.ts": "it('works', () => {});\n",
      "dist/index.js": "generated\n",
    });
    const output = await generateAgentFiles(repo, {
      version: "0.1.0",
      date: "2026-10-31",
    });
    const agents = output.get("AGENTS.md");
    expect(agents).toBeDefined();
    expect(agents?.split("\n").length).toBeLessThanOrEqual(60);
    expect(agents).toContain("## Commands");
    expect(agents).toContain("pnpm install");
    expect(agents).not.toContain("pnpm test -- test/example.test.ts");
    expect(agents).toContain("## Before you finish");
    expect(agents).toContain("dist/");
    expect(output.get("CLAUDE.md")?.split("\n")[0]).toBe("@AGENTS.md");
    expect(output.get("CLAUDE.md")).toContain(
      "Drafted by readyrepo v0.1.0 on 2026-10-31",
    );
    expect(output.has(".cursor/rules/tests.mdc")).toBe(false);
    const augmented = {
      ...repo,
      listFiles: async () => [...(await repo.listFiles()), "CLAUDE.md"],
      readText: async (path: string) =>
        output.get(path) ?? (await repo.readText(path)),
    };
    const generatedFindings = await runSupplementaryChecks(augmented);
    expect(generatedFindings.map((item) => item.source.check)).not.toContain(
      "READY-01",
    );
    expect(generatedFindings.map((item) => item.source.check)).not.toContain(
      "READY-05",
    );
  });

  it("omits empty sections when there are no detectable commands or boundaries", async () => {
    const output = await generateAgentFiles(
      context({ "src/index.ts": "export {};\n" }),
      { version: "0.1.0", date: "2026-10-31" },
    );
    expect(output.get("AGENTS.md")).toContain(
      "No documented command sequence was found.",
    );
    expect(output.get("AGENTS.md")).not.toContain("## Boundaries");
    expect(output.get("AGENTS.md")).toContain(
      "## Conventions that differ from defaults",
    );
  });

  it("keeps generated commands valid and passes supplementary checks on strong fixtures", async () => {
    for (const fixture of ["ts-strong", "py-strong"]) {
      const repo = createRepoContext(
        `${process.cwd()}/test/fixtures/${fixture}`,
      );
      const files = await generateAgentFiles(repo, {
        version: "0.1.0",
        date: "2026-10-31",
      });
      const augmented = {
        ...repo,
        listFiles: async () => [
          ...new Set([...(await repo.listFiles()), ...files.keys()]),
        ],
        readText: async (path: string) =>
          files.get(path) ?? (await repo.readText(path)),
      };
      const findings = await runSupplementaryChecks(augmented);
      expect(findings.map((item) => item.source.check)).not.toContain(
        "READY-01",
      );
      expect(findings.map((item) => item.source.check)).not.toContain(
        "READY-04",
      );
      expect(findings.map((item) => item.source.check)).not.toContain(
        "READY-05",
      );
    }
  });
});
