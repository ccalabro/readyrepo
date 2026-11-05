import { describe, expect, it } from "vitest";
import { agentAdditionSchema, onboardingSchema } from "../src/llm/schemas.js";

describe("Phase 3 structured response schemas", () => {
  it("requires citations for conventions, boundaries and onboarding claims", () => {
    expect(
      agentAdditionSchema.safeParse({
        conventions: [
          {
            text: "Use strict types",
            sources: [{ path: "src/index.ts", line: 1 }],
          },
        ],
        boundaries: [],
        claudeNotes: [],
        cursorRules: [],
      }).success,
    ).toBe(true);
    expect(
      agentAdditionSchema.safeParse({
        conventions: [{ text: "Invented rule", sources: [] }],
        boundaries: [],
        claudeNotes: [],
        cursorRules: [],
      }).success,
    ).toBe(false);
  });

  it("requires cited flows, reading paths, finding-linked tasks and optional decisions", () => {
    const data = {
      purpose: { text: "A project", sources: [{ path: "README.md", line: 1 }] },
      components: [
        { name: "Core", path: "src/index.ts", responsibility: "Entry" },
      ],
      flows: [
        {
          title: "Run",
          steps: [{ text: "Load", path: "src/index.ts", line: 1 }],
        },
      ],
      externalServices: [],
      readingPath: Array.from({ length: 4 }, (_, index) => ({
        path: `src/file${index}.ts`,
        reason: "Understand the module",
      })),
      firstTasks: [{ findingId: "AIR-H1", text: "Add a test" }],
      whoToAsk: "Ask the maintainer",
      decisions: [],
    };
    expect(onboardingSchema.safeParse(data).success).toBe(true);
    expect(
      onboardingSchema.safeParse({ ...data, readingPath: [] }).success,
    ).toBe(false);
    expect(
      onboardingSchema.safeParse({
        ...data,
        readingPath: Array.from({ length: 7 }, (_, index) => ({
          path: `src/extra${index}.ts`,
          reason: "Too long for a first reading path",
        })),
      }).success,
    ).toBe(false);
  });
});
