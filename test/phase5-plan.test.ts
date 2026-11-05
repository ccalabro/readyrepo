import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { MockLanguageModelV3 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { type CliDependencies, runCli } from "../src/cli.js";
import {
  buildWorkPlanPrompt,
  selectWorkPlanFiles,
  selectWorkPlanPaths,
  toVerifiableWorkPlan,
  workPlanSchema,
} from "../src/llm/plan.js";
import type { ProviderName } from "../src/llm/provider.js";
import { selectSendableFiles } from "../src/llm/redact.js";
import { renderWorkPlan } from "../src/render/workPlan.js";

const plan = {
  summary: "Add verification in manageable steps.",
  phases: {
    days1to30: [
      {
        title: "Add CI test workflow",
        text: "Run the existing test command on pull requests.",
        findingIds: ["AIR-H1"],
        days: { low: 0.5, high: 1 },
        sources: [{ path: "package.json", line: 4 }],
      },
    ],
    days31to60: [],
    days61to90: [],
  },
};

interface JsonSchemaNode {
  properties?: Record<string, JsonSchemaNode>;
  required?: string[];
  items?: JsonSchemaNode;
  anyOf?: JsonSchemaNode[];
}

function assertAllSchemaPropertiesRequired(schema: JsonSchemaNode): void {
  if (schema.properties) {
    expect(schema.required?.slice().sort()).toEqual(
      Object.keys(schema.properties).sort(),
    );
    for (const property of Object.values(schema.properties))
      assertAllSchemaPropertiesRequired(property);
  }
  if (schema.items) assertAllSchemaPropertiesRequired(schema.items);
  for (const variant of schema.anyOf ?? [])
    assertAllSchemaPropertiesRequired(variant);
}

let temporary: string | undefined;

async function makeRepo(): Promise<string> {
  temporary = await mkdtemp(join(tmpdir(), "readyrepo-plan-"));
  const target = join(temporary, "ts-strong");
  await cp(resolve("test/fixtures/ts-strong"), target, { recursive: true });
  for (const args of [
    ["init", "-q"],
    ["config", "user.email", "fixture@example.invalid"],
    ["config", "user.name", "Fixture"],
    ["add", "."],
    ["commit", "-qm", "fixture"],
  ])
    execFileSync("git", args, { cwd: target });
  return target;
}

function dependenciesFor(data: unknown, createProvider = vi.fn()) {
  const provider: CliDependencies["createProvider"] = (name: ProviderName) => {
    createProvider();
    return {
      provider: name,
      modelId: "fixture-model",
      model: new MockLanguageModelV3({
        doGenerate: {
          content: [{ type: "text", text: JSON.stringify(data) }],
          finishReason: { unified: "stop", raw: "stop" },
          usage: {
            inputTokens: {
              total: 100,
              noCache: 100,
              cacheRead: undefined,
              cacheWrite: undefined,
            },
            outputTokens: { total: 40, text: 40, reasoning: undefined },
          },
          warnings: [],
        },
      }),
    };
  };
  return { dependencies: { createProvider: provider }, createProvider };
}

function dependenciesThatFail(message: string): CliDependencies {
  return {
    createProvider: (provider) => ({
      provider,
      modelId: "fixture-model",
      model: new MockLanguageModelV3({
        doGenerate: async () => {
          throw new Error(message);
        },
      }),
    }),
  };
}

describe("optional LLM work plan", () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    if (temporary) await rm(temporary, { recursive: true, force: true });
    temporary = undefined;
  });

  it("requires source citations, known finding IDs, and a 30/60/90 structure", () => {
    expect(workPlanSchema.safeParse(plan).success).toBe(true);
    expect(
      workPlanSchema.safeParse({
        ...plan,
        phases: {
          ...plan.phases,
          days1to30: [{ ...plan.phases.days1to30[0], sources: [] }],
        },
      }).success,
    ).toBe(false);
  });

  it("marks every provider schema property required and allows unknown citation lines as null", () => {
    const jsonSchema = z.toJSONSchema(
      workPlanSchema,
    ) as unknown as JsonSchemaNode & {
      properties: {
        phases: {
          properties: {
            days1to30: {
              items: {
                properties: {
                  sources: {
                    items: {
                      properties: { line: unknown };
                      required: string[];
                    };
                  };
                };
              };
            };
          };
        };
      };
    };
    assertAllSchemaPropertiesRequired(jsonSchema);
    const source =
      jsonSchema.properties.phases.properties.days1to30.items.properties.sources
        .items;
    expect(source.required).toContain("line");
    expect(source.properties.line).toMatchObject({ anyOf: expect.any(Array) });
  });

  it("writes an agent prompt without requiring or calling a provider", async () => {
    const target = await makeRepo();
    const out = join(temporary ?? "", "agent-plan");
    const createProvider = vi.fn();
    const errors: string[] = [];
    expect(
      await runCli(
        ["plan", target, "--via", "agent", "--out", out],
        {
          stdout: () => {},
          stderr: (text) => errors.push(text),
        },
        process.cwd(),
        { createProvider },
      ),
    ).toBe(0);
    expect(createProvider).not.toHaveBeenCalled();
    expect(errors).toEqual([]);
    const prompt = await readFile(
      join(out, "ts-strong", "work-plan", "AGENT_PROMPT.md"),
      "utf8",
    );
    expect(prompt).toContain("# 30/60/90-Day Work Plan");
    expect(prompt).toContain("## Findings");
    expect(prompt).toContain("## Selected Repository Files");
    expect(prompt).toContain(
      "Do not create or modify files in the scanned repository",
    );
    expect(prompt).not.toMatch(/Findings: \[\{/);
    expect(prompt).toContain(
      "A task estimated at 2 engineer-days belongs in days 1–30 unless a real dependency requires later timing",
    );
  });

  it("keeps small API-planned workloads in the earliest justified window", () => {
    const prompt = buildWorkPlanPrompt([], []);
    expect(prompt).toContain(
      "A task estimated at 2 engineer-days belongs in days 1–30 unless a real dependency requires later timing",
    );
    expect(prompt).toContain(
      "Do not spread work across all three windows just to fill them",
    );
  });

  it("converts a null citation line to an omitted line for local checking", () => {
    const providerPlan = workPlanSchema.parse({
      ...plan,
      phases: {
        ...plan.phases,
        days1to30: [
          {
            ...plan.phases.days1to30[0],
            sources: [{ path: "package.json", line: null }],
          },
        ],
      },
    });
    expect(
      toVerifiableWorkPlan(providerPlan).phases.days1to30[0]?.sources,
    ).toEqual([{ path: "package.json" }]);
  });

  it("keeps provider input focused and bounded for large repositories", () => {
    const finding = {
      id: "AIR-M1",
      area: "ai-readiness" as const,
      title: "CI is missing",
      observation: "No CI workflow was found.",
      severity: "Medium" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "package.json", line: 1 }],
      reproduce: "cat package.json",
      days: { low: 0.5, high: 1 },
      source: { scanner: "harness-score", check: "CI-01" },
      remediation: "Add CI.",
      contested: null,
    };
    const files = [
      { path: "package.json", content: "x".repeat(50_000) },
      { path: "README.md", content: "Project overview." },
      { path: "random-data.txt", content: "y".repeat(500_000) },
    ];
    expect(
      selectWorkPlanPaths(
        files.map(({ path }) => path),
        [finding],
      ),
    ).toEqual(["package.json", "README.md"]);
    const selected = selectWorkPlanFiles(files, [finding]);
    expect(selected.map(({ path }) => path)).toContain("package.json");
    expect(selected.map(({ path }) => path)).toContain("README.md");
    expect(selected.map(({ path }) => path)).not.toContain("random-data.txt");
    expect(buildWorkPlanPrompt(selected, [finding]).length).toBeLessThanOrEqual(
      48_000,
    );
    expect(
      selected.find(({ path }) => path === "package.json")?.content.length,
    ).toBeLessThanOrEqual(6_000);
  });

  it("reads only the planning file allowlist from the repository context", async () => {
    const readText = vi.fn(async (path: string) => `contents of ${path}`);
    const context = {
      root: "/fixture",
      git: async () => "README.md\0unused.bin\0",
      listFiles: async () => ["README.md", "unused.bin"],
      readText,
    };
    const result = await selectSendableFiles(
      context,
      undefined,
      [],
      new Set(["README.md"]),
    );
    expect(result.files.map(({ path }) => path)).toEqual(["README.md"]);
    expect(readText.mock.calls).toEqual([["README.md"]]);
  });

  it("renders the three windows, findings, ranges, and a model generated disclaimer", () => {
    const output = renderWorkPlan(plan, {
      repo: "fixture",
      commit: "abc123",
      provider: "openai",
      model: "fixture-model",
    });
    expect(output).toContain("## Days 1–30");
    expect(output).toContain("## Days 31–60");
    expect(output).toContain("## Days 61–90");
    expect(output).toContain("AIR-H1");
    expect(output).toContain("0.5–1 engineer-days");
    expect(output).toContain("AI-generated recommendations");
  });

  it("dry-runs the opt-in command without making a provider call or writing output", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const out = join(temporary ?? "", "dry-run-out");
    const stdout: string[] = [];
    const { dependencies, createProvider } = dependenciesFor(plan);
    const code = await runCli(
      [
        "plan",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--dry-run",
        "--out",
        out,
      ],
      { stdout: (text) => stdout.push(text), stderr: () => {} },
      process.cwd(),
      dependencies,
    );
    expect(code).toBe(0);
    expect(stdout.join(" ")).toContain("AGENTS.md");
    expect(stdout.join(" ")).toContain("AIR-M1");
    expect(stdout.join(" ")).toContain("Estimated input tokens:");
    expect(createProvider).not.toHaveBeenCalled();
    await expect(stat(out)).rejects.toThrow();
  });

  it("requires the selected provider API key for a live plan", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const target = await makeRepo();
    const errors: string[] = [];
    const code = await runCli(
      [
        "plan",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--yes",
        "--out",
        join(temporary ?? "", "no-key-out"),
      ],
      { stdout: () => {}, stderr: (text) => errors.push(text) },
    );
    expect(code).toBe(2);
    expect(errors.join(" ")).toContain("OPENAI_API_KEY");
  });

  it("reports a useful provider failure reason while redacting credentials", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const secret = `ghp_${"A".repeat(36)}`;
    const errors: string[] = [];
    const code = await runCli(
      [
        "plan",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--yes",
        "--out",
        join(temporary ?? "", "provider-error-out"),
      ],
      { stdout: () => {}, stderr: (text) => errors.push(text) },
      process.cwd(),
      dependenciesThatFail(`Unsupported structured output; token ${secret}`),
    );
    expect(code).toBe(2);
    expect(errors.join(" ")).toContain("Unsupported structured output");
    expect(errors.join(" ")).toContain("<redacted: matches github-token>");
    expect(errors.join(" ")).not.toContain(secret);
  });

  it("writes a cited AI plan only after explicit provider consent", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const out = join(temporary ?? "", "plan-out");
    const response = {
      ...plan,
      phases: {
        ...plan.phases,
        days1to30: [{ ...plan.phases.days1to30[0], findingIds: ["AIR-M1"] }],
      },
    };
    const before = await readFile(join(target, "AGENTS.md"), "utf8");
    const { dependencies } = dependenciesFor(response);
    const code = await runCli(
      [
        "plan",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--yes",
        "--out",
        out,
      ],
      {
        stdout: () => {},
        stderr: (text) => {
          throw new Error(text);
        },
      },
      process.cwd(),
      dependencies,
    );
    expect(code).toBe(0);
    const planOut = join(out, "ts-strong", "work-plan");
    const rendered = await readFile(join(planOut, "work-plan.md"), "utf8");
    expect(rendered).toContain("AIR-M1");
    expect(rendered).toContain("package.json:4");
    expect(await readFile(join(target, "AGENTS.md"), "utf8")).toBe(before);
    expect(
      await readFile(join(planOut, "WORK_PLAN_GENERATED.md"), "utf8"),
    ).toContain("Provider: openai");
  });
});
