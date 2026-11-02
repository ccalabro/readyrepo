import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { verifyCitations } from "../src/llm/verifier.js";

const files = {
  "README.md": "# Project\nRun pnpm test to verify.\n",
  "package.json": JSON.stringify({ scripts: { test: "vitest run" } }),
  "src/index.ts": "export const ready = true;\n",
};

const context: RepoContext = {
  root: "/fixture",
  git: async () => "",
  listFiles: async () => Object.keys(files),
  readText: async (path) => files[path as keyof typeof files] ?? null,
};

describe("citation verifier", () => {
  it("keeps valid citations and drops fake paths, lines, commands and findings", async () => {
    const result = await verifyCitations(
      {
        components: [
          { name: "Core", path: "src/index.ts", responsibility: "entry" },
          { name: "Fake", path: "src/missing.ts", responsibility: "invented" },
        ],
        flows: [
          { text: "Valid", sources: [{ path: "README.md", line: 2 }] },
          { text: "Bad line", sources: [{ path: "README.md", line: 30 }] },
        ],
        commands: [
          { command: "pnpm test", text: "valid command" },
          { command: "pnpm deploy-prod", text: "invented command" },
          {
            command: "pnpm test -- tests/missing.test.ts",
            text: "missing test file",
          },
        ],
        tasks: [
          { findingId: "AIR-H1", text: "valid task" },
          { findingId: "AIR-H999", text: "invented task" },
        ],
      },
      context,
      ["AIR-H1"],
    );
    expect(result.value).toEqual({
      components: [
        { name: "Core", path: "src/index.ts", responsibility: "entry" },
      ],
      flows: [{ text: "Valid", sources: [{ path: "README.md", line: 2 }] }],
      commands: [{ command: "pnpm test", text: "valid command" }],
      tasks: [{ findingId: "AIR-H1", text: "valid task" }],
    });
    expect(result.dropped).toHaveLength(5);
    expect(result.dropped.map((item) => item.reason).join(" ")).toMatch(
      /path|line|command|finding/,
    );
  });

  it("drops claims with no remaining verified sources", async () => {
    const result = await verifyCitations(
      {
        purpose: { text: "Unsupported claim", sources: [{ path: "ghost.md" }] },
      },
      context,
      [],
    );
    expect(result.value).toEqual({});
    expect(result.dropped).toContainEqual(
      expect.objectContaining({ reason: expect.stringMatching(/path/) }),
    );
  });

  it("drops an inferred decision unless at least two cited files verify", async () => {
    const result = await verifyCitations(
      {
        decisions: [
          {
            title: "Unsupported decision",
            context: "One file is not enough.",
            decision: "Keep the choice.",
            consequences: "Review it.",
            sources: [{ path: "README.md" }, { path: "missing.md" }],
          },
        ],
      },
      context,
      [],
    );
    expect(result.value).toEqual({ decisions: [] });
    expect(result.dropped[0]?.reason).toContain("two verified source files");
  });
});
