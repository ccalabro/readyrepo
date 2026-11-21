import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { MockLanguageModelV3 } from "ai/test";
import { ALL_CHECKS } from "harness-score";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { harnessScoreAdapter } from "../src/adapters/harness-score.js";
import { runCli } from "../src/cli.js";
import { inspectCi } from "../src/facts/ci.js";
import { discoverCommands } from "../src/facts/commands.js";
import type { RepoContext } from "../src/facts/repoContext.js";
import { createRepoContext } from "../src/facts/repoContext.js";
import { isActionableFinding } from "../src/findings/assessment.js";
import type { Finding } from "../src/findings/schema.js";
import { validateWorkPlanAssessments, type WorkPlan } from "../src/llm/plan.js";
import { generateStructured, type LlmProvider } from "../src/llm/provider.js";
import { selectReadingPack } from "../src/llm/readingPack.js";
import type { SendableFile } from "../src/llm/redact.js";
import {
  buildRepositoryGraph,
  type RepositoryGraph,
} from "../src/llm/repositoryGraph.js";
import { verifyCitations } from "../src/llm/verifier.js";
import { classifyCommandReference } from "../src/normalize/commandReferences.js";
import { assessHookChecks } from "../src/normalize/hookReferences.js";
import { buildFindingsDocument } from "../src/normalize/normalize.js";
import { classifyChecks } from "../src/normalize/severity.js";
import { runSupplementaryChecks } from "../src/normalize/supplementary.js";
import { renderConsole } from "../src/render/console.js";

const accuracyFixtures = resolve("test/fixtures/accuracy");
let temporary: string | undefined;

async function copyFixture(name: string): Promise<string> {
  temporary = await mkdtemp(join(tmpdir(), "readyrepo-accuracy-"));
  const target = join(temporary, name);
  await cp(join(accuracyFixtures, name), target, { recursive: true });
  return target;
}

function fixtureContext(target: string): RepoContext {
  const context = createRepoContext(target);
  return {
    ...context,
    git: async (args) => {
      if (args[0] === "rev-parse" && args[1] === "--show-toplevel")
        return `${target}\n`;
      if (args[0] === "rev-parse" && args[1] === "HEAD")
        return "fixture-commit\n";
      if (args[0] === "rev-parse" && args[1] === "--is-shallow-repository")
        return "false\n";
      if (args[0] === "status" && args[1] === "--porcelain") return "";
      return "";
    },
  };
}

afterEach(async () => {
  if (temporary) await rm(temporary, { recursive: true, force: true });
  temporary = undefined;
});

describe("accuracy acceptance replay", () => {
  it("keeps verified pipeline commands, runtime roles, and filename examples distinct", async () => {
    const target = await copyFixture("python-pipeline");
    const context = fixtureContext(target);
    const files = await context.listFiles();
    const ci = await inspectCi(context);
    const commands = await discoverCommands(context);
    const sendable: SendableFile[] = await Promise.all(
      files.map(async (path) => ({
        path,
        content: (await context.readText(path)) ?? "",
      })),
    );
    const graph: RepositoryGraph = buildRepositoryGraph(sendable);
    const readingPack = selectReadingPack(sendable, graph);

    expect(ci.tests).toBe("present");
    expect(
      ci.commands.some(({ command }) => command === "uv run pytest tests"),
    ).toBe(true);
    expect(commands).toContainEqual(
      expect.objectContaining({
        command: "mise run typecheck",
        purpose: "typecheck",
      }),
    );
    expect(commands.some(({ command }) => command.includes("mypy.ini"))).toBe(
      false,
    );
    expect(classifyCommandReference("mypy.ini")).toBe("file");
    expect(
      readingPack.files.find(({ role }) => role === "runtime-entry")?.path,
    ).toBe("handler.py");
    expect(readingPack.files.some(({ path }) => path === "config.py")).toBe(
      false,
    );
  });

  it("retains multi-service guide, architecture, runtime, and service roles", async () => {
    const target = await copyFixture("multi-service");
    const context = fixtureContext(target);
    const files = await context.listFiles();
    const sendable: SendableFile[] = await Promise.all(
      files.map(async (path) => ({
        path,
        content: (await context.readText(path)) ?? "",
      })),
    );
    const pack = selectReadingPack(sendable, buildRepositoryGraph(sendable));

    expect(pack.files.find(({ role }) => role === "docs-entry")?.path).toBe(
      "docs/README.md",
    );
    expect(pack.files.find(({ role }) => role === "service-guide")?.path).toBe(
      "frontend/README.md",
    );
    expect(pack.files.find(({ role }) => role === "runtime-entry")?.path).toBe(
      "backend/manage.py",
    );
    expect(pack.files.find(({ role }) => role === "spec")?.path).toBe(
      "specs/architecture.md",
    );
    const hook = ALL_CHECKS.find((check) => check.id === "HKS-05");
    if (!hook) throw new Error("Pinned scanner catalog omitted HKS-05.");
    const hookAssessment = await assessHookChecks(
      [
        {
          ...hook,
          passed: false,
          applicable: true,
          evidence: "Hook validation failed.",
        },
      ],
      context,
    );
    expect(hookAssessment.get("HKS-05")?.verdict).toBe("false-positive");
    const supplementary = await runSupplementaryChecks(context);
    expect(
      supplementary.some((finding) => finding.source.check === "READY-01"),
    ).toBe(false);
  });

  it("excludes nested checkouts, generated content, and links; keeps literal missing hooks actionable", async () => {
    const target = await copyFixture("scope-boundary");
    await import("node:fs/promises").then(({ symlink }) =>
      symlink(join(target, "src/index.ts"), join(target, "linked-index.ts")),
    );
    const context = fixtureContext(target);
    const files = await context.listFiles();
    expect(files).toContain("src/index.ts");
    expect(files).toContain(".claude/settings.json");
    expect(files).not.toContain(".claude/worktrees/copied/.gitlab-ci.yml");
    expect(files).not.toContain("nested-repo/.git");
    expect(files).not.toContain("nested-checkout/.git/HEAD");
    expect(files).not.toContain(".next/generated.js");
    expect(files).not.toContain("linked-index.ts");

    const ciCheck = ALL_CHECKS.find((check) => check.id === "CI-01");
    if (!ciCheck) throw new Error("Pinned scanner catalog omitted CI-01.");
    const normalized = await buildFindingsDocument(
      {
        tool: { name: "harness-score", version: "1.8.3" },
        score: { earned: 3, max: 8, percent: 37.5 },
        level: { index: 1, name: "Documented" },
        checks: [
          {
            ...ciCheck,
            passed: false,
            applicable: true,
            evidence:
              "Found .claude/worktrees/copied/.gitlab-ci.yml in a nested checkout.",
          },
        ],
      },
      context,
    );
    const scopedFinding = normalized.findings.find(
      (finding) => finding.source.check === "CI-01",
    );
    expect(scopedFinding?.assessment?.verdict).toBe("unverified");
    expect(JSON.stringify(scopedFinding)).not.toContain(
      ".claude/worktrees/copied",
    );

    const hook = ALL_CHECKS.find((check) => check.id === "HKS-05");
    if (!hook) throw new Error("Pinned scanner catalog omitted HKS-05.");
    const failedHook = {
      ...hook,
      passed: false,
      applicable: true,
      evidence: "Missing scripts/format.sh referenced by hook configuration.",
    };
    const assessments = await assessHookChecks([failedHook], context);
    expect(assessments.get("HKS-05")?.verdict).toBe("supported");
    expect(classifyChecks([failedHook], assessments)).toHaveLength(1);
  });

  it("keeps false CI High out of the actionable gate while preserving a real High", async () => {
    const target = await copyFixture("python-pipeline");
    const context = fixtureContext(target);
    const ciCheck = ALL_CHECKS.find((check) => check.id === "CI-02");
    if (!ciCheck) throw new Error("Pinned scanner catalog omitted CI-02.");
    const raw = {
      tool: { name: "harness-score", version: "1.8.3" },
      score: { earned: 6, max: 10, percent: 60 },
      level: { index: 2, name: "Documented" },
      checks: [
        {
          ...ciCheck,
          passed: false,
          applicable: true,
          evidence: "Test execution was not found in checked-in CI.",
        },
      ],
    };
    const document = await buildFindingsDocument(raw, context);
    const finding = document.findings.find(
      (item) => item.source.check === "CI-02",
    );
    if (!finding) throw new Error("Expected a normalized CI-02 finding.");
    expect(finding.severity).toBe("High");
    expect(finding.assessment?.verdict).toBe("false-positive");
    expect(isActionableFinding(finding)).toBe(false);
    expect(renderConsole(document)).toContain("High: 0");
    expect(document.scanners[0]?.score).toEqual(raw.score);

    const realHigh: Finding = {
      ...finding,
      assessment: {
        verdict: "supported",
        reason: "A checked-in workflow has no test invocation.",
        evidence: [
          {
            kind: "absence",
            command: "inspect checked-in CI",
            result: "(no test invocation)",
          },
        ],
      },
    };
    expect(isActionableFinding(realHigh)).toBe(true);
    expect(renderConsole({ ...document, findings: [realHigh] })).toContain(
      "High: 1",
    );

    const plan: WorkPlan = {
      summary: "Review CI configuration.",
      phases: {
        days1to30: [
          {
            title: "Add CI test steps",
            text: "Run the tests in CI.",
            kind: "remediate",
            schedulingReason: null,
            findingIds: [finding.id],
            days: { low: 1, high: 2 },
            sources: [{ path: "bitbucket-pipelines.yml", line: 1 }],
          },
        ],
        days31to60: [],
        days61to90: [],
      },
    };
    const validation = validateWorkPlanAssessments(plan, [finding]);
    expect(validation.plan.phases.days1to30).toEqual([]);
    expect(validation.dropped[0]?.reason).toMatch(/false-positive/i);
  });

  it("applies the CLI High gate to actionable findings only", async () => {
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-accuracy-gate-"));
    const target = join(accuracyFixtures, "python-pipeline");
    const ciCheck = ALL_CHECKS.find((check) => check.id === "CI-02");
    const testCheck = ALL_CHECKS.find((check) => check.id === "SNS-05");
    if (!ciCheck || !testCheck)
      throw new Error("Pinned scanner catalog omitted a gate control.");
    const scanner = vi.spyOn(harnessScoreAdapter, "run");
    scanner.mockResolvedValueOnce({
      tool: { name: "harness-score", version: "1.8.3" },
      score: { earned: 6, max: 10, percent: 60 },
      level: { index: 2, name: "Documented" },
      checks: [
        {
          ...ciCheck,
          passed: false,
          applicable: true,
          evidence: "Test execution was not found in checked-in CI.",
        },
      ],
    });
    const io = { stdout: () => {}, stderr: () => {} };
    const dismissedCode = await runCli(
      [
        "scan",
        target,
        "--out",
        join(temporary, "dismissed"),
        "--format",
        "json",
        "--fail-on",
        "high",
      ],
      io,
    );
    expect(dismissedCode).toBe(0);

    scanner.mockResolvedValueOnce({
      tool: { name: "harness-score", version: "1.8.3" },
      score: { earned: 5, max: 10, percent: 50 },
      level: { index: 1, name: "Documented" },
      checks: [
        {
          ...testCheck,
          passed: false,
          applicable: true,
          evidence: "The repository test suite is incomplete.",
        },
      ],
    });
    const actionableCode = await runCli(
      [
        "scan",
        target,
        "--out",
        join(temporary, "actionable"),
        "--format",
        "json",
        "--fail-on",
        "high",
      ],
      io,
    );
    expect(actionableCode).toBe(1);
  });

  it("accepts directory citations only in component slots and rejects traversal", async () => {
    const target = await copyFixture("multi-service");
    const context = fixtureContext(target);
    const verified = await verifyCitations(
      {
        components: [
          {
            name: "Backend",
            path: "backend",
            responsibility: "Owns API behavior.",
          },
          {
            name: "Escape",
            path: "../outside",
            responsibility: "Invalid path.",
          },
        ],
        readingPath: [
          {
            path: "backend",
            reason: "Directory paths are not file citations.",
          },
        ],
      },
      context,
      [],
      { allowComponentDirectories: true },
    );
    expect(verified.value.components).toEqual([
      {
        name: "Backend",
        path: "backend",
        responsibility: "Owns API behavior.",
      },
    ]);
    expect(verified.value.readingPath).toEqual([]);
    expect(verified.dropped).toHaveLength(2);
  });

  it("uses MockLanguageModelV3 without forced sampling and redacts warning metadata", async () => {
    const secret = `ghp_${"Q".repeat(36)}`;
    const model = new MockLanguageModelV3({
      doGenerate: {
        content: [
          {
            type: "text",
            text: JSON.stringify({ summary: "Recorded output" }),
          },
        ],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: {
            total: 4,
            noCache: 4,
            cacheRead: undefined,
            cacheWrite: undefined,
          },
          outputTokens: { total: 2, text: 2, reasoning: undefined },
        },
        warnings: [{ type: "other", message: `provider note ${secret}` }],
      },
    });
    const provider: LlmProvider = {
      provider: "openai",
      modelId: "mock",
      model,
    };
    const result = await generateStructured(
      provider,
      z.object({ summary: z.string() }),
      "summarize the recorded fixture",
    );
    expect(model.doGenerateCalls[0]?.temperature).toBeUndefined();
    expect(result.output.summary).toBe("Recorded output");
    expect(result.usage.inputTokens).toBe(4);
    expect(result.warnings).toHaveLength(1);
    expect({
      containsSecret: result.warnings.some(({ message }) =>
        message.includes(secret),
      ),
      containsRedaction: result.warnings[0]?.message.includes(
        "<redacted: matches github-token>",
      ),
    }).toEqual({ containsSecret: false, containsRedaction: true });
  });
});
