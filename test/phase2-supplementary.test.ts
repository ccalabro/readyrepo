import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { runSupplementaryChecks } from "../src/normalize/supplementary.js";

function context(files: Record<string, string>): RepoContext {
  return {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => Object.keys(files).sort(),
    readText: async (path) => files[path] ?? null,
  };
}

describe("Phase 2 supplementary checks", () => {
  it("flags agent instruction files over the line limit with a location", async () => {
    const lines = Array.from(
      { length: 151 },
      (_, index) => `Rule ${index + 1}`,
    ).join("\n");
    const findings = await runSupplementaryChecks(
      context({ "AGENTS.md": lines }),
    );
    expect(findings.some((item) => item.source.check === "READY-04")).toBe(
      true,
    );
  });

  it("flags Claude instructions that do not import the source file", async () => {
    const findings = await runSupplementaryChecks(
      context({
        "AGENTS.md": "# Shared rules\n",
        "CLAUDE.md": "# Claude instructions\nUse the same commands.\n",
        "README.md": "Install with pnpm install.\n",
        "package.json": JSON.stringify({
          scripts: { test: "vitest", lint: "biome", typecheck: "tsc" },
        }),
        "test/example.test.ts": "it('works', () => {});\n",
      }),
    );
    expect(findings.map((item) => item.source.check)).toContain("READY-05");
  });

  it("flags missing setup instructions and recognizes documented setup commands", async () => {
    const missing = await runSupplementaryChecks(
      context({ "src/index.ts": "export {};\n" }),
    );
    expect(missing.map((item) => item.source.check)).toContain("READY-06");
    const present = await runSupplementaryChecks(
      context({ "README.md": "Install dependencies with pnpm install.\n" }),
    );
    expect(present.map((item) => item.source.check)).not.toContain("READY-06");
  });
});
