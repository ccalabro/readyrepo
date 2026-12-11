import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runCli } from "../src/cli.js";
import type { RepoContext } from "../src/facts/repoContext.js";
import { buildFindingsDocument } from "../src/normalize/normalize.js";
import { renderSummary } from "../src/render/summary.js";
import { version } from "../src/version.js";

const packageVersion = (
  JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as { version: string }
).version;

function context(): RepoContext {
  return {
    root: "/fixture",
    git: async (args) => {
      if (args[0] === "rev-parse" && args[1] === "HEAD") return "abc123\n";
      if (args[0] === "rev-parse" && args[1] === "--show-toplevel")
        return "/fixture\n";
      if (args[0] === "rev-parse" && args[1] === "--is-shallow-repository")
        return "false\n";
      return "";
    },
    listFiles: async () => [],
    readText: async () => null,
  };
}

describe("package version", () => {
  it("uses package.json for --version and the report footer", async () => {
    expect(version).toBe(packageVersion);

    let stdout = "";
    expect(
      await runCli(["--version"], {
        stdout: (text) => {
          stdout += text;
        },
        stderr: () => {},
      }),
    ).toBe(0);
    expect(stdout.trim()).toBe(packageVersion);

    const document = await buildFindingsDocument(
      {
        checks: [],
        score: { earned: 0, max: 0, percent: 0 },
        level: { index: 0, name: "Unknown" },
      },
      context(),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    expect(document.tool.version).toBe(packageVersion);
    expect(renderSummary(document)).toContain(`readyrepo ${packageVersion};`);
  });
});
