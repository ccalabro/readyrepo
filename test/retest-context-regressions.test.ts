import { describe, expect, it } from "vitest";
import { buildOnboardingPrompt, fitReadingPack } from "../src/llm/docs.js";
import { buildWorkPlanPrompt, selectWorkPlanFiles } from "../src/llm/plan.js";
import { selectReadingPack } from "../src/llm/readingPack.js";
import { buildRepositoryGraph } from "../src/llm/repositoryGraph.js";
import { renderWorkPlanAgentPrompt } from "../src/render/workPlanAgentPrompt.js";

describe("consumer retest context regressions", () => {
  const files = Array.from({ length: 16 }, (_, index) => ({
    path: `service${index}/README.md`,
    content: "x".repeat(6_000),
  }));
  it("skips additional files instead of failing when the planning budget is full", () => {
    const selected = selectWorkPlanFiles(files, []);
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.length).toBeLessThan(files.length);
    expect(buildWorkPlanPrompt(selected, []).length).toBeLessThanOrEqual(
      48_000,
    );
  });
  it("budgets the final delivery prompt including command metadata", () => {
    const commands = [
      {
        command: "uv run pytest",
        cwd: ".",
        purpose: "test" as const,
        provenance: "documented" as const,
        source: { kind: "file" as const, path: "README.md", line: 1 },
      },
    ];
    const build = (selected: typeof files) =>
      renderWorkPlanAgentPrompt("fixture", selected, [], commands);
    const selected = selectWorkPlanFiles(files, [], build);
    expect(build(selected).length).toBeLessThanOrEqual(48_000);
  });
  it("keeps the root guide and runtime when verbose graph metadata fills the documentation budget", () => {
    const source = [
      { path: "README.md", content: "# Product\nRead this guide." },
      { path: "handler.py", content: "def main(): pass" },
      ...Array.from({ length: 70 }, (_, index) => ({
        path: `docs/reference-${index}.md`,
        content: `# ${"Title".repeat(35)}\n${[1, 2, 3, 4].map((n) => `## ${n} ${"Heading".repeat(20)}`).join("\n")}`,
      })),
    ];
    const graph = buildRepositoryGraph(source);
    const fitted = fitReadingPack(
      selectReadingPack(source, graph),
      [],
      false,
      graph,
    );
    expect(
      fitted.files.find((file) => file.path === source[0]?.path)?.content ===
        source[0]?.content,
    ).toBe(true);
    expect(
      fitted.files.find((file) => file.path === source[1]?.path)?.content ===
        source[1]?.content,
    ).toBe(true);
    expect(
      buildOnboardingPrompt(fitted.files, [], false, graph).length,
    ).toBeLessThanOrEqual(32_000);
  });

  it("shortens a long documentation entry before discarding root and runtime context", () => {
    const source = [
      { path: "README.md", content: `# Root guide\n${"g".repeat(8_000)}` },
      { path: "handler.py", content: `# Runtime\n${"r".repeat(8_000)}` },
      { path: "docs/README.md", content: `# Reference\n${"d".repeat(28_000)}` },
      {
        path: "specs/feature/spec.md",
        content: `# Feature\n${"s".repeat(15_000)}`,
      },
    ];
    const graph = buildRepositoryGraph(source);
    const fitted = fitReadingPack(
      selectReadingPack(source, graph),
      [],
      false,
      graph,
    );
    expect(
      fitted.files.find((file) => file.path === source[0]?.path)?.content ===
        source[0]?.content,
    ).toBe(true);
    expect(
      fitted.files.find((file) => file.path === source[1]?.path)?.content ===
        source[1]?.content,
    ).toBe(true);
    expect(fitted.truncatedPaths).toContain("docs/README.md");
  });

  it("selects a guide containing the actual runtime over an unrelated design-system README", () => {
    const candidates = [
      { path: "README.md", content: "# Product" },
      {
        path: "dashboard/README.md",
        content: "# Dashboard\nSee `dashboard/ARCHITECTURE.md`.",
      },
      { path: "dashboard/ARCHITECTURE.md", content: "# Architecture" },
      { path: "dashboard/backend/manage.py", content: "from app import main" },
      {
        path: "dashboard/frontend/package.json",
        content: '{"scripts":{"dev":"next dev"}}',
      },
      { path: "design-system/README.md", content: "# Design assets" },
      {
        path: "design-system/package.json",
        content: '{"name":"design-assets"}',
      },
      { path: "specs/feature/spec.md", content: "# One feature" },
    ];
    const pack = selectReadingPack(
      candidates,
      buildRepositoryGraph(candidates),
    );
    expect(pack.files.find((file) => file.role === "service-guide")?.path).toBe(
      "dashboard/README.md",
    );
    expect(pack.files.find((file) => file.role === "spec")?.path).toBe(
      "dashboard/ARCHITECTURE.md",
    );
  });
});
