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

describe("Phase 1 supplementary checks", () => {
  it("reports commands in agent instructions that are absent from project manifests", async () => {
    const findings = await runSupplementaryChecks(
      context({
        "AGENTS.md":
          "## Commands\n- Test: `pnpm test`\n- Build: `pnpm missing-build`\n",
        "package.json": JSON.stringify({ scripts: { test: "vitest run" } }),
      }),
    );
    const invalidCommand = findings.find(
      (finding) => finding.source.check === "READY-01",
    );
    expect(invalidCommand).toBeDefined();
    expect(invalidCommand?.severity).toBe("Medium");
    expect(invalidCommand?.evidence[0]).toMatchObject({
      kind: "file",
      path: "AGENTS.md",
      line: 3,
    });
    expect(invalidCommand?.assessment).toMatchObject({
      verdict: "supported",
      evidence: [
        expect.objectContaining({ kind: "file", path: "package.json" }),
      ],
    });
  });

  it("reports missing verification and single-test commands", async () => {
    const findings = await runSupplementaryChecks(
      context({ "README.md": "A minimal package.\n" }),
    );
    expect(
      findings.map((finding) => [finding.source.check, finding.severity]),
    ).toEqual([
      ["READY-02", "Medium"],
      ["READY-03", "Low"],
      ["READY-06", "Low"],
    ]);
  });

  it("recognizes verification but reports the strong fixture has no documented single-test selector", async () => {
    const { readFile } = await import("node:fs/promises");
    const { resolve } = await import("node:path");
    const root = resolve("test/fixtures/ts-strong");
    const files: Record<string, string> = {};
    for (const path of ["AGENTS.md", "package.json", "test/greet.test.ts"]) {
      files[path] = await readFile(resolve(root, path), "utf8");
    }
    const findings = await runSupplementaryChecks(context(files));
    expect(findings.map((finding) => finding.source.check)).toEqual([
      "READY-03",
    ]);
  });
});
