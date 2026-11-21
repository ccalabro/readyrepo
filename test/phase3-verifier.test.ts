import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { verifyCitations } from "../src/llm/verifier.js";

const files = {
  "README.md": "# Project\nRun `pnpm test` to verify.\n",
  "package.json": JSON.stringify({ scripts: { test: "vitest run" } }),
  "src/index.ts": "export const ready = true;\n",
  "src/domain/model.ts": "export type Model = {};\n",
  "src/application/usecase.ts": "export function run() {}\n",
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

  it("accepts only in-scope directory paths in onboarding components", async () => {
    const result = await verifyCitations(
      {
        components: [
          { name: "Domain", path: "src/domain/", responsibility: "models" },
          {
            name: "Application",
            path: "src/application",
            responsibility: "use cases",
          },
          {
            name: "Canonicalized",
            path: "src/domain/./",
            responsibility: "models",
          },
          { name: "File", path: "src/index.ts", responsibility: "entry" },
          { name: "Missing", path: "src/ghost", responsibility: "nope" },
          {
            name: "Symlink",
            path: "src/external-link",
            responsibility: "outside",
          },
          {
            name: "Nested checkout",
            path: "vendor/project",
            responsibility: "outside",
          },
          { name: "Absolute", path: "/src/domain", responsibility: "nope" },
          { name: "Escape", path: "../escape", responsibility: "nope" },
          {
            name: "Deep escape",
            path: "src/../../escape",
            responsibility: "nope",
          },
          { name: "Windows", path: "C:\\escape", responsibility: "nope" },
          { name: "Backslash", path: "src\\domain", responsibility: "nope" },
          { name: "Root", path: ".", responsibility: "nope" },
          {
            name: "Line directory",
            path: "src/domain/",
            line: 1,
            responsibility: "nope",
          },
        ],
        flows: [
          {
            text: "Bad directory citation",
            sources: [{ path: "src/domain/" }],
          },
        ],
        readingPath: [{ path: "src/domain/", reason: "read the package" }],
      },
      context,
      [],
      { allowComponentDirectories: true },
    );
    expect(result.value).toEqual({
      components: [
        { name: "Domain", path: "src/domain", responsibility: "models" },
        {
          name: "Application",
          path: "src/application",
          responsibility: "use cases",
        },
        { name: "File", path: "src/index.ts", responsibility: "entry" },
      ],
      flows: [],
      readingPath: [],
    });
    expect(result.dropped.map(({ claim }) => claim)).toEqual(
      expect.arrayContaining([
        "Missing: src/ghost",
        "Symlink: src/external-link",
        "Nested checkout: vendor/project",
        "Absolute: /src/domain",
        "Line directory: src/domain/",
      ]),
    );
  });

  it("keeps directory paths invalid outside component slots and by default", async () => {
    const payload = {
      components: [{ name: "Domain", path: "src/domain" }],
      sources: [{ path: "src/domain/" }],
      readingPath: [{ path: "src/domain/", reason: "read it" }],
    };
    const result = await verifyCitations(payload, context, []);
    expect(result.value).toEqual({
      components: [],
      sources: [],
      readingPath: [],
    });
  });
});
