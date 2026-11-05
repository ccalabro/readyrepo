import { describe, expect, it } from "vitest";
import type { ReadingPack } from "../src/llm/readingPack.js";
import { renderAgentPrompt } from "../src/render/agentPrompt.js";

const pack: ReadingPack = {
  files: [
    {
      path: "README.md",
      role: "root-guide",
      content: "SECRET_BODY_SENTINEL",
    },
  ],
  missingSpec: false,
};

describe("agent prompt", () => {
  it("names the repository, reading paths, findings, and coding agents without file bodies", () => {
    const prompt = renderAgentPrompt({
      repositoryPath: "/repos/sample",
      pack,
      findingIds: ["AIR-M1"],
    });

    expect(prompt).toContain("/repos/sample");
    expect(prompt).toContain("README.md");
    expect(prompt).toContain("AIR-M1");
    expect(prompt).toContain("Claude Code");
    expect(prompt).toContain("Codex");
    expect(prompt).toContain("Grok");
    expect(prompt).toContain("Copilot");
    expect(prompt).not.toContain("SECRET_BODY_SENTINEL");
  });

  it("says no primary spec was found when the pack has none", () => {
    const prompt = renderAgentPrompt({
      repositoryPath: "/repos/sample",
      pack: { files: pack.files, missingSpec: true },
      findingIds: [],
    });

    expect(prompt).toContain("No primary spec was found.");
  });
});
