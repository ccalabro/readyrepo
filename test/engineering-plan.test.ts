import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { RepositoryCommand } from "../src/facts/commands.js";
import type { Finding } from "../src/findings/schema.js";
import {
  buildEngineeringPlanPrompt,
  type EngineeringTask,
  engineeringPlanSchema,
  validateEngineeringPlan,
  verifyEngineeringPlan,
} from "../src/llm/engineeringPlan.js";
import { selectWorkPlanFiles } from "../src/llm/plan.js";
import {
  renderEngineeringPlan,
  renderEngineeringPlanAgentPrompt,
} from "../src/render/engineeringPlan.js";

const finding = (
  id: string,
  severity: Finding["severity"] = "High",
): Finding => ({
  id,
  severity,
  area: "ai-readiness",
  status: "lead",
  title: "Review test setup",
  observation: "Test instructions disagree with configuration.",
  evidence: [{ kind: "file", path: "package.json", line: 1 }],
  reproduce: "Review the manifest.",
  remediation: "Correct the instructions.",
  source: { scanner: "readyrepo", check: "HYG-01" },
  contested: null,
  assessment: {
    verdict: "supported",
    reason: "Configuration confirms the mismatch.",
    evidence: [{ kind: "file", path: "package.json", line: 1 }],
  },
});
const command: RepositoryCommand = {
  command: "pnpm test",
  cwd: ".",
  purpose: "test",
  provenance: "documented",
  source: { kind: "file", path: "package.json", line: 1 },
};
const task = (id = "TASK-1", findingId = "AIR-H1"): EngineeringTask => ({
  id,
  title: "Correct test instructions",
  text: "Make setup instructions agree with the manifest.",
  kind: "remediate",
  findingIds: [findingId],
  days: { low: 0.25, high: 0.5 },
  sources: [{ path: "package.json", line: 1 }],
  steps: [
    "Compare the documented test command to the package scripts.",
    "Correct the README command.",
  ],
  acceptanceCriteria: [
    "The README uses the package manager declared by the repository.",
  ],
  dependsOn: [],
  validationCommands: [{ command: "pnpm test", cwd: "." }],
});

describe("engineering work plans", () => {
  it("requires actionable steps, completion criteria, and strict provider fields", () => {
    const input = {
      summary: "Fix the documented test workflow.",
      tasks: [task()],
    };
    expect(engineeringPlanSchema.safeParse(input).success).toBe(true);
    for (const key of ["steps", "acceptanceCriteria", "findingIds", "sources"])
      expect(
        engineeringPlanSchema.safeParse({
          ...input,
          tasks: [{ ...task(), [key]: [] }],
        }).success,
      ).toBe(false);
    const visit = (node: Record<string, unknown>) => {
      if (node.properties) {
        const properties = node.properties as Record<
          string,
          Record<string, unknown>
        >;
        expect([...(node.required as string[])].sort()).toEqual(
          Object.keys(properties).sort(),
        );
        for (const child of Object.values(properties)) visit(child);
      }
      if (node.items) visit(node.items as Record<string, unknown>);
      for (const child of (node.anyOf ?? []) as Record<string, unknown>[])
        visit(child);
    };
    visit(z.toJSONSchema(engineeringPlanSchema));
  });

  it("orders prerequisites first, then severity and effort, and preserves task IDs", () => {
    const tasks = [
      { ...task("TASK-3", "AIR-H1"), dependsOn: ["TASK-2"] },
      task("TASK-2", "AIR-L1"),
      task("TASK-1", "AIR-M1"),
    ];
    const result = validateEngineeringPlan(
      { summary: "Fix setup.", tasks },
      [
        finding("AIR-H1"),
        finding("AIR-L1", "Low"),
        finding("AIR-M1", "Medium"),
      ],
      [command],
    );
    expect(result.plan.tasks.map(({ id }) => id)).toEqual([
      "TASK-1",
      "TASK-2",
      "TASK-3",
    ]);
  });

  it("rejects unknown finding IDs, duplicate IDs, unknown prerequisites and cycles", () => {
    for (const tasks of [
      [task("TASK-1", "AIR-H9")],
      [task(), task()],
      [{ ...task(), dependsOn: ["TASK-9"] }],
      [
        { ...task(), dependsOn: ["TASK-2"] },
        { ...task("TASK-2"), dependsOn: ["TASK-1"] },
      ],
    ])
      expect(() =>
        validateEngineeringPlan(
          { summary: "Review.", tasks },
          [finding("AIR-H1")],
          [command],
        ),
      ).toThrow();
  });

  it("drops unsupported remediation and dependent tasks without promoting uncertain findings", () => {
    const uncertain = { ...finding("AIR-H1"), assessment: undefined };
    const result = validateEngineeringPlan(
      {
        summary: "Review.",
        tasks: [task(), { ...task("TASK-2", "AIR-M1"), dependsOn: ["TASK-1"] }],
      },
      [uncertain, finding("AIR-M1", "Medium")],
      [command],
    );
    expect(result.plan.tasks).toEqual([]);
    expect(result.dropped).toHaveLength(2);
    expect(result.dropped[1]?.reason).toMatch(/prerequisite/i);
    const verify = validateEngineeringPlan(
      { summary: "Investigate.", tasks: [{ ...task(), kind: "verify" }] },
      [uncertain],
      [],
    );
    expect(verify.plan.tasks[0]?.kind).toBe("verify");
  });

  it("keeps only documented commands with the exact working directory and attaches provenance", () => {
    const result = validateEngineeringPlan(
      {
        summary: "Review.",
        tasks: [
          {
            ...task(),
            validationCommands: [
              { command: "pnpm test", cwd: "." },
              { command: "pnpm test", cwd: "packages/other" },
              { command: "pnpm test --invented", cwd: "." },
            ],
          },
        ],
      },
      [finding("AIR-H1")],
      [command],
    );
    expect(result.plan.tasks[0]?.validationCommands).toEqual([command]);
    expect(result.dropped).toHaveLength(2);
    expect(
      result.dropped.every(({ reason }) => /documented command/i.test(reason)),
    ).toBe(true);
  });

  it("renders a short starting point and independently usable tasks without calendar windows", () => {
    const result = validateEngineeringPlan(
      { summary: "Fix setup.", tasks: [task()] },
      [finding("AIR-H1")],
      [command],
    );
    const output = renderEngineeringPlan(
      result.plan,
      {
        repo: "fixture",
        commit: "abc123",
        provider: "openai",
        model: "fixture-model",
      },
      [finding("AIR-H1")],
    );
    expect(output).toContain("## Start here");
    expect(output).toContain("### TASK-1: Correct test instructions");
    expect(output).toContain("Implementation steps");
    expect(output).toContain("Acceptance criteria");
    expect(output).toContain("Execution unverified");
    expect(output).toContain("package.json:1");
    expect(output).not.toMatch(/Days 1|30\/60\/90/);
    const empty = renderEngineeringPlan(
      { summary: "Nothing to schedule.", tasks: [] },
      {
        repo: "fixture",
        commit: "abc123",
        provider: "openai",
        model: "fixture-model",
      },
    );
    expect(empty).toContain("No actionable tasks");
  });

  it("gives agent and API generation the same engineering contract and read-only boundary", () => {
    const files = [{ path: "package.json", content: "{}" }];
    for (const prompt of [
      buildEngineeringPlanPrompt(files, [finding("AIR-H1")], [command]),
      renderEngineeringPlanAgentPrompt(
        "fixture",
        files,
        [finding("AIR-H1")],
        [command],
      ),
    ]) {
      expect(prompt).toContain("acceptanceCriteria");
      expect(prompt).toContain("dependsOn");
      expect(prompt).toContain("up to three");
      expect(prompt).toContain("Do not execute repository code");
      expect(prompt).toContain("kind=verify");
      expect(prompt).not.toContain("Create a practical 30/60/90-day work plan");
    }
  });

  it("drops tasks whose only citation is outside supplied files and cascades prerequisite drops", async () => {
    const readText = async () => "{}";
    const context = {
      root: "/fixture",
      git: async () => "",
      listFiles: async () => ["package.json", "private.ts"],
      readText,
    };
    const result = await verifyEngineeringPlan(
      {
        summary: "Review.",
        tasks: [
          { ...task(), sources: [{ path: "private.ts", line: 1 }] },
          { ...task("TASK-2"), dependsOn: ["TASK-1"] },
        ],
      },
      context,
      [finding("AIR-H1")],
      [command],
      [{ path: "package.json", content: "{}" }],
    );
    expect(result.plan.tasks).toEqual([]);
    expect(result.evidenceDropped).toHaveLength(1);
    expect(result.dropped[0]?.reason).toMatch(/prerequisite/i);
  });

  it("rejects unknown findings even when a task has invalid citations", () => {
    expect(() =>
      validateEngineeringPlan(
        { summary: "Review.", tasks: [task("TASK-1", "AIR-H9")] },
        [finding("AIR-H1")],
        [],
        new Set(["TASK-1"]),
      ),
    ).toThrow(/unknown finding/i);
  });

  it("does not retain inferred validation commands", () => {
    const result = validateEngineeringPlan(
      { summary: "Review.", tasks: [task()] },
      [finding("AIR-H1")],
      [{ ...command, provenance: "inferred" }],
    );
    expect(result.plan.tasks[0]?.validationCommands).toEqual([]);
    expect(result.dropped).toHaveLength(1);
  });

  it("budgets the final engineering prompt for either delivery mode", () => {
    const files = Array.from({ length: 30 }, (_, index) => ({
      path: `packages/p${index}/package.json`,
      content: "x".repeat(8_000),
    }));
    for (const build of [
      (selected: typeof files) => buildEngineeringPlanPrompt(selected, [], []),
      (selected: typeof files) =>
        renderEngineeringPlanAgentPrompt("fixture", selected, [], []),
    ]) {
      const selected = selectWorkPlanFiles(files, [], build);
      expect(selected.length).toBeGreaterThan(0);
      expect(build(selected).length).toBeLessThanOrEqual(48_000);
    }
  });
});
