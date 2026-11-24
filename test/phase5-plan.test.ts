import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { MockLanguageModelV3 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { harnessScoreAdapter } from "../src/adapters/harness-score.js";
import { type CliDependencies, runCli } from "../src/cli.js";
import {
  buildWorkPlanPrompt,
  findingsForAvailablePlanContext,
  selectWorkPlanFiles,
  selectWorkPlanPaths,
  toVerifiableWorkPlan,
  validateWorkPlanAssessments,
  type WorkPlan,
  type WorkPlanTask,
  workPlanSchema,
} from "../src/llm/plan.js";
import type { ProviderName } from "../src/llm/provider.js";
import { selectSendableFiles } from "../src/llm/redact.js";
import { renderWorkPlan } from "../src/render/workPlan.js";

const plan: WorkPlan = {
  summary: "Add verification in manageable steps.",
  phases: {
    days1to30: [
      {
        title: "Add CI test workflow",
        text: "Run the existing test command on pull requests.",
        kind: "remediate" as const,
        schedulingReason: null,
        findingIds: ["AIR-H1"],
        days: { low: 0.5, high: 1 },
        sources: [{ path: "package.json", line: 4 }],
      },
    ],
    days31to60: [],
    days61to90: [],
  },
};
const baseTask: WorkPlanTask = {
  title: "Add CI test workflow",
  text: "Run the existing test command on pull requests.",
  kind: "remediate",
  schedulingReason: null,
  findingIds: ["AIR-H1"],
  days: { low: 0.5, high: 1 },
  sources: [{ path: "package.json", line: 4 }],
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

function dependenciesFor(
  data: unknown,
  createProvider = vi.fn(),
  warnings: Array<{ type: "other"; message: string }> = [],
) {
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
          warnings,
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
    vi.restoreAllMocks();
    if (temporary) await rm(temporary, { recursive: true, force: true });
    temporary = undefined;
  });

  it("rejects remediation for false-positive findings and mixed assessment tasks", () => {
    const supported = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "Supported gap",
      observation: "A supported gap.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "src/app.ts", line: 1 }],
      reproduce: "Inspect src/app.ts",
      source: { scanner: "readyrepo", check: "HYG-01" },
      remediation: "Fix the gap.",
      contested: null,
      assessment: {
        verdict: "supported" as const,
        reason: "Static evidence confirms the gap.",
        evidence: [{ kind: "file" as const, path: "src/app.ts", line: 1 }],
      },
    };
    const falsePositive = {
      ...supported,
      id: "AIR-H2",
      title: "Rejected gap",
      assessment: {
        verdict: "false-positive" as const,
        reason: "The checked-in workflow runs the test command.",
        evidence: [{ kind: "file" as const, path: ".gitlab-ci.yml", line: 1 }],
      },
    };
    const task = {
      ...baseTask,
      findingIds: ["AIR-H1", "AIR-H2"],
    };
    const validated = validateWorkPlanAssessments(
      { ...plan, phases: { ...plan.phases, days1to30: [task] } },
      [supported, falsePositive],
    );
    const supportedOnly = validateWorkPlanAssessments(
      {
        ...plan,
        phases: {
          ...plan.phases,
          days1to30: [{ ...task, findingIds: ["AIR-H1"] }],
        },
      },
      [supported],
    );
    expect(validated.plan.phases.days1to30).toEqual([]);
    expect(validated.dropped[0]?.reason).toMatch(/false-positive/i);
    expect(supportedOnly.plan.phases.days1to30).toHaveLength(1);
  });

  it("allows verify tasks for unverified findings but not remediation", () => {
    const unverified = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "Unverified gap",
      observation: "A finding needs review.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "src/app.ts", line: 1 }],
      reproduce: "Inspect src/app.ts",
      source: { scanner: "readyrepo", check: "HYG-01" },
      remediation: "Fix if confirmed.",
      contested: null,
    };
    const remediation = {
      ...baseTask,
      findingIds: ["AIR-H1"],
      kind: "remediate" as const,
      assessment: { verdict: "supported" },
    };
    const verify = { ...remediation, kind: "verify" as const };
    const rejected = validateWorkPlanAssessments(
      { ...plan, phases: { ...plan.phases, days1to30: [remediation] } },
      [unverified],
    );
    const accepted = validateWorkPlanAssessments(
      { ...plan, phases: { ...plan.phases, days1to30: [verify] } },
      [unverified],
    );
    expect(rejected.plan.phases.days1to30).toEqual([]);
    expect(accepted.plan.phases.days1to30).toHaveLength(1);
  });

  it("allows policy-sensitive checks only as verification and discloses accepted later scheduling", () => {
    const sensitive = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "License policy check",
      observation: "No license file was found.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [
        {
          kind: "absence" as const,
          command: "find LICENSE",
          result: "(no output)",
        },
      ],
      reproduce: "Review repository policy.",
      source: { scanner: "readyrepo", check: "HYG-05" },
      remediation: "Add a license.",
      contested: null,
      assessment: {
        verdict: "supported" as const,
        reason: "No license file exists in the scoped inventory.",
        evidence: [
          {
            kind: "absence" as const,
            command: "find LICENSE",
            result: "(no output)",
          },
        ],
      },
    };
    const verifyLater = {
      ...baseTask,
      kind: "verify" as const,
      findingIds: ["AIR-H1"],
      schedulingReason: "Confirm licensing policy with the repository owner.",
    };
    const result = validateWorkPlanAssessments(
      { ...plan, phases: { ...plan.phases, days31to60: [verifyLater] } },
      [sensitive],
    );
    expect(result.plan.phases.days31to60).toHaveLength(1);
  });

  it("requires a scheduling reason for later windows and keeps unknown IDs fatal", () => {
    const laterTask = {
      ...baseTask,
      schedulingReason: null,
    };
    const supported = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "Supported gap",
      observation: "A supported gap.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "src/app.ts", line: 1 }],
      reproduce: "Inspect src/app.ts",
      source: { scanner: "readyrepo", check: "HYG-01" },
      remediation: "Fix the gap.",
      contested: null,
      assessment: {
        verdict: "supported" as const,
        reason: "Static evidence confirms the gap.",
        evidence: [{ kind: "file" as const, path: "src/app.ts", line: 1 }],
      },
    };
    const result = validateWorkPlanAssessments(
      { ...plan, phases: { ...plan.phases, days31to60: [laterTask] } },
      [supported],
    );
    expect(result.plan.phases.days31to60).toEqual([]);
    expect(result.dropped[0]?.reason).toMatch(/scheduling reason/i);
    expect(() =>
      validateWorkPlanAssessments(
        {
          ...plan,
          phases: {
            ...plan.phases,
            days1to30: [{ ...laterTask, findingIds: ["AIR-H9"] }],
          },
        },
        [supported],
      ),
    ).toThrow(/unknown finding/i);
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
    expect(
      workPlanSchema.safeParse({
        ...plan,
        phases: {
          ...plan.phases,
          days1to30: [{ ...baseTask, schedulingReason: null }],
        },
      }).success,
    ).toBe(true);
    expect(
      workPlanSchema.safeParse({
        ...plan,
        phases: {
          ...plan.phases,
          days1to30: [{ ...baseTask, kind: undefined }],
        },
      }).success,
    ).toBe(false);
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
    expect(prompt).toContain("# Engineering Work Plan");
    expect(prompt).toContain("## Findings");
    expect(prompt).toContain("## Selected Repository Files");
    expect(prompt).toContain(
      "Do not create or modify files in the scanned repository",
    );
    expect(prompt).not.toMatch(/Findings: \[\{/);
    expect(prompt).toContain("acceptanceCriteria");
    expect(prompt).toContain("kind=verify for unverified findings");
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

  it("includes assessment counterevidence and documented command provenance in the API prompt", () => {
    const finding = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "CI is missing",
      observation: "The scanner did not see active test execution.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "package.json", line: 1 }],
      reproduce: "Inspect package.json",
      source: { scanner: "harness-score", check: "CI-02" },
      remediation: "Review test automation.",
      contested: null,
      assessment: {
        verdict: "false-positive" as const,
        reason: "The pipeline invokes the repository test command.",
        evidence: [
          { kind: "file" as const, path: "bitbucket-pipelines.yml", line: 9 },
        ],
      },
    };
    const prompt = buildWorkPlanPrompt(
      [],
      [finding],
      [
        {
          command: "pnpm test",
          cwd: ".",
          purpose: "test",
          provenance: "documented",
          source: { kind: "file", path: "README.md", line: 12 },
        },
      ],
    );
    expect(prompt).toContain("false-positive");
    expect(prompt).toContain("pipeline invokes the repository test command");
    expect(prompt).toContain("bitbucket-pipelines.yml");
    expect(prompt).toContain("pnpm test");
    expect(prompt).toContain("documented");
    expect(prompt).toContain('"omittedEvidenceCount":0');
  });

  it("does not send source excerpts from files outside the selected context", () => {
    const finding = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "Review denied evidence",
      observation: "A source excerpt exists.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [
        {
          kind: "file" as const,
          path: ".env.local",
          line: 1,
          excerpt: "SENTINEL_DENIED_FILE_CONTENT",
        },
      ],
      reproduce: "Review the finding.",
      source: { scanner: "harness-score", check: "SEC-01" },
      remediation: "Rotate if confirmed.",
      contested: null,
    };
    const prompt = buildWorkPlanPrompt([], [finding]);
    expect(prompt).not.toContain("SENTINEL_DENIED_FILE_CONTENT");
    expect(prompt).toContain(
      "not supplied; do not claim this evidence was reviewed",
    );
  });

  it("reserves cited and assessment evidence plus CI config before optional files", () => {
    const finding = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "CI is missing",
      observation: "The scanner found no test invocation.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "src/app.ts", line: 3 }],
      reproduce: "Inspect src/app.ts",
      source: { scanner: "harness-score", check: "CI-02" },
      remediation: "Review CI.",
      contested: null,
      assessment: {
        verdict: "unverified" as const,
        reason: "CI parsing is ambiguous.",
        evidence: [
          { kind: "file" as const, path: "src/ci-helper.ts", line: 4 },
        ],
      },
    };
    const paths = [
      ...Array.from(
        { length: 35 },
        (_, index) => `services/optional-${index}/pyproject.toml`,
      ),
      "src/app.ts",
      "src/ci-helper.ts",
      "bitbucket-pipelines.yml",
    ];
    const selected = selectWorkPlanPaths(paths, [finding]);
    expect(selected).toContain("src/app.ts");
    expect(selected).toContain("src/ci-helper.ts");
    expect(selected).toContain("bitbucket-pipelines.yml");
    expect(selected).toHaveLength(32);
    expect(
      selectWorkPlanFiles(
        paths.map((path) => ({ path, content: `# ${path}` })),
        [finding],
      ),
    ).toHaveLength(32);
  });

  it("downgrades an assessment when its supporting file was denied or omitted", () => {
    const finding = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "CI test coverage",
      observation: "The pipeline has a verified test invocation.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [
        { kind: "file" as const, path: "bitbucket-pipelines.yml", line: 14 },
      ],
      reproduce: "Inspect the pipeline.",
      source: { scanner: "harness-score", check: "CI-02" },
      remediation: "No action unless review finds a gap.",
      contested: null,
      assessment: {
        verdict: "supported" as const,
        reason: "The active pipeline runs the test command.",
        evidence: [
          { kind: "file" as const, path: "bitbucket-pipelines.yml", line: 14 },
        ],
      },
    };
    const unavailable = findingsForAvailablePlanContext([finding], []);
    const available = findingsForAvailablePlanContext(
      [finding],
      [
        {
          path: "bitbucket-pipelines.yml",
          content: `${"\n".repeat(13)}script: pnpm test`,
        },
      ],
    );
    expect(unavailable[0]?.assessment).toMatchObject({
      verdict: "unverified",
      evidence: [],
    });
    expect(unavailable[0]?.assessment?.reason).not.toContain(
      "bitbucket-pipelines",
    );
    expect(available[0]?.assessment?.verdict).toBe("supported");
  });

  it("sends a bounded line-numbered excerpt when cited evidence is beyond the file prefix", () => {
    const content = Array.from({ length: 700 }, (_, index) =>
      index === 499 ? "EVIDENCE_LINE_TARGET" : `source line ${index + 1}`,
    ).join("\n");
    const finding = {
      id: "AIR-H1",
      area: "ai-readiness" as const,
      title: "Review source evidence",
      observation: "A cited line needs review.",
      severity: "High" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "src/app.ts", line: 500 }],
      reproduce: "Inspect src/app.ts:500",
      source: { scanner: "harness-score", check: "HYG-01" },
      remediation: "Review the code.",
      contested: null,
    };
    const selected = selectWorkPlanFiles(
      [{ path: "src/app.ts", content }],
      [finding],
    );
    expect(selected[0]?.content).toContain("500: EVIDENCE_LINE_TARGET");
    expect(selected[0]?.content.length).toBeLessThanOrEqual(6_000);
    expect(buildWorkPlanPrompt(selected, [finding])).toContain(
      "included as a line-numbered excerpt",
    );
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
    expect(output).toContain("[remediate]");
    expect(output).toContain("## Triage");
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
    const messages: string[] = [];
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const out = join(temporary ?? "", "plan-out");
    const response = {
      ...plan,
      phases: {
        ...plan.phases,
        days1to30: [
          {
            ...baseTask,
            kind: "verify" as const,
            findingIds: ["AIR-M1"],
          },
        ],
        days31to60: [
          {
            ...baseTask,
            title: "Disclose the scheduling rationale",
            kind: "verify" as const,
            findingIds: ["AIR-M1"],
            schedulingReason: null,
          },
        ],
      },
    };
    const before = await readFile(join(target, "AGENTS.md"), "utf8");
    const { dependencies } = dependenciesFor(response, vi.fn(), [
      { type: "other", message: "Provider used compatibility mode." },
    ]);
    const code = await runCli(
      [
        "plan",
        target,
        "--style",
        "roadmap",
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
        stdout: (text) => messages.push(text),
        stderr: (text) => {
          throw new Error(text);
        },
      },
      process.cwd(),
      dependencies,
    );
    expect(code).toBe(0);
    const planOut = join(out, "ts-strong", "work-plan");
    expect(messages.join("")).toContain(
      join(planOut, "WORK_PLAN_GENERATED.md"),
    );
    expect(messages.join("")).toContain("Next: open");
    const rendered = await readFile(join(planOut, "work-plan.md"), "utf8");
    expect(rendered).toContain("AIR-M1");
    expect(rendered).toContain("package.json:4");
    expect(rendered).not.toContain("Disclose the scheduling rationale");
    expect(await readFile(join(target, "AGENTS.md"), "utf8")).toBe(before);
    expect(
      await readFile(join(planOut, "WORK_PLAN_GENERATED.md"), "utf8"),
    ).toContain("Provider: openai");
    expect(
      await readFile(join(planOut, "WORK_PLAN_GENERATED.md"), "utf8"),
    ).toContain("no disclosed scheduling reason");
    const generationRecord = await readFile(
      join(planOut, "WORK_PLAN_GENERATED.md"),
      "utf8",
    );
    expect(generationRecord).toContain("Provider warnings: 1");
    expect(generationRecord).toContain(
      "other: Provider used compatibility mode.",
    );
  });

  it("generates an engineering API plan with steps, acceptance checks and documented commands by default", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const out = join(temporary ?? "", "engineering-api");
    const response = {
      summary: "Investigate the setup finding.",
      tasks: [
        {
          id: "TASK-1",
          title: "Verify the setup",
          text: "Check the observed setup gap.",
          kind: "verify",
          findingIds: ["AIR-M1"],
          days: { low: 0.1, high: 0.25 },
          sources: [{ path: "package.json", line: null }],
          steps: ["Inspect the package configuration."],
          acceptanceCriteria: [
            "Record whether the configuration confirms the finding.",
          ],
          dependsOn: [],
          validationCommands: [{ command: "npm test --invented", cwd: "." }],
        },
      ],
    };
    const { dependencies } = dependenciesFor(response);
    const errors: string[] = [];
    expect(
      await runCli(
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
        { stdout: () => {}, stderr: (text) => errors.push(text) },
        process.cwd(),
        dependencies,
      ),
    ).toBe(0);
    expect(errors).toEqual([]);
    const document = await readFile(
      join(out, "ts-strong/work-plan/work-plan.md"),
      "utf8",
    );
    expect(document).toContain("# Engineering work plan");
    expect(document).toContain("Acceptance criteria");
    expect(document).not.toContain("--invented");
    expect(document).not.toContain("Days 1");
    const record = await readFile(
      join(out, "ts-strong/work-plan/WORK_PLAN_GENERATED.md"),
      "utf8",
    );
    expect(record).toContain("Style: engineering");
    expect(record).toContain("documented command");
  });

  it("plans from a saved per-repository scan without rescanning and retains exact IDs", async () => {
    const target = await makeRepo();
    const out = join(temporary ?? "", "saved-review");
    const io = { stdout: vi.fn(), stderr: vi.fn() };
    expect(await runCli(["scan", target, "--out", out], io)).toBe(0);
    const directory = join(out, "ts-strong/scan-output");
    const reportPath = join(directory, "findings.json");
    const report = JSON.parse(await readFile(reportPath, "utf8"));
    report.findings[0].id = "AIR-M99";
    await writeFile(reportPath, JSON.stringify(report));
    const scanner = vi
      .spyOn(harnessScoreAdapter, "run")
      .mockRejectedValue(new Error("Must not rescan"));
    const createProvider = vi.fn();
    expect(
      await runCli(
        ["plan", target, "--from", directory, "--via", "agent", "--out", out],
        io,
        process.cwd(),
        { createProvider },
      ),
    ).toBe(0);
    expect(scanner).not.toHaveBeenCalled();
    expect(createProvider).not.toHaveBeenCalled();
    const prompt = await readFile(
      join(out, "ts-strong/work-plan/AGENT_PROMPT.md"),
      "utf8",
    );
    expect(prompt).toContain("AIR-M99");
    expect(prompt).toContain("Saved scan");
    expect(prompt).toContain("SHA-256");
    expect(prompt).not.toContain(target);
  });

  it("rejects stale, foreign, dirty, future-version and malformed saved scans before provider creation or output", async () => {
    const target = await makeRepo();
    const scanOut = join(temporary ?? "", "input-scans");
    const io = { stdout: vi.fn(), stderr: vi.fn() };
    await runCli(["scan", target, "--out", scanOut], io);
    const reportPath = join(scanOut, "ts-strong/scan-output/findings.json");
    const report = JSON.parse(await readFile(reportPath, "utf8"));
    const createProvider = vi.fn();
    const scanner = vi.spyOn(harnessScoreAdapter, "run");
    const out = join(temporary ?? "", "invalid-plan");
    for (const invalid of [
      { ...report, repo: { ...report.repo, commit: "wrong-commit" } },
      { ...report, repo: { ...report.repo, name: "another-repo" } },
      { ...report, repo: { ...report.repo, dirty: true } },
      { ...report, schemaVersion: "9.0" },
      { invalid: true },
    ]) {
      await writeFile(reportPath, JSON.stringify(invalid));
      expect(
        await runCli(
          [
            "plan",
            target,
            "--from",
            reportPath,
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
          io,
          process.cwd(),
          { createProvider },
        ),
      ).toBe(2);
    }
    expect(createProvider).not.toHaveBeenCalled();
    expect(scanner).not.toHaveBeenCalled();
    await expect(stat(out)).rejects.toThrow();
    await writeFile(reportPath, JSON.stringify(report));
    await writeFile(join(target, "README.md"), "Changed after scanning.");
    expect(
      await runCli(
        ["plan", target, "--from", reportPath, "--via", "agent", "--out", out],
        io,
      ),
    ).toBe(2);
    expect(io.stderr.mock.calls.flat().join(" ")).toMatch(/clean/i);
  });

  it("previews saved-scan API and agent delivery without writes or provider calls", async () => {
    const target = await makeRepo();
    const scanOut = join(temporary ?? "", "preview-scan");
    const io = { stdout: vi.fn(), stderr: vi.fn() };
    await runCli(["scan", target, "--out", scanOut], io);
    const createProvider = vi.fn();
    const out = join(temporary ?? "", "preview-plan");
    for (const via of ["agent", "api"]) {
      expect(
        await runCli(
          [
            "plan",
            target,
            "--from",
            join(scanOut, "ts-strong/scan-output/findings.json"),
            "--via",
            via,
            ...(via === "api"
              ? ["--provider", "openai", "--model", "fixture-model"]
              : []),
            "--dry-run",
            "--out",
            out,
          ],
          io,
          process.cwd(),
          { createProvider },
        ),
      ).toBe(0);
    }
    expect(createProvider).not.toHaveBeenCalled();
    await expect(stat(out)).rejects.toThrow();
  });
});
