import { describe, expect, it } from "vitest";
import type { Finding, FindingsDocument } from "../src/findings/schema.js";
import { indexSchema } from "../src/findings/schema.js";
import { renderCombinedSummary } from "../src/render/combinedSummary.js";
import { renderSummary } from "../src/render/summary.js";

const finding = (
  id: string,
  severity: Finding["severity"],
  contested = false,
): Finding => ({
  id,
  area: "ai-readiness",
  title: `Finding ${id}`,
  observation: `Observation for ${id}`,
  severity,
  status: "lead",
  evidence: [{ kind: "file", path: "README.md", line: 4, excerpt: "Setup" }],
  reproduce: "sed -n '4p' README.md",
  days: { low: 1, high: 2 },
  source: { scanner: "harness-score", check: "CTX-01" },
  remediation: `Fix ${id}`,
  contested: contested
    ? {
        by: "readyrepo",
        evidence: [{ kind: "file", path: "Readme.md", line: 1 }],
      }
    : null,
});

const base: FindingsDocument = {
  schemaVersion: "1.0",
  tool: { name: "readyrepo", version: "0.1.0", mappingVersion: "1" },
  scanners: [
    {
      id: "harness-score",
      version: "1.8.3",
      score: { earned: 1, max: 2, percent: 50 },
      level: "L1 Documented",
    },
  ],
  repo: { name: "sample", commit: "abc123", shallow: false, dirty: false },
  generatedAt: "2026-10-31T00:00:00.000Z",
  findings: [],
  strengths: [
    {
      title: "Tests are configured",
      evidence: [{ kind: "file", path: "package.json", line: 3 }],
      source: { scanner: "harness-score", check: "SNS-01" },
    },
  ],
  observations: [],
  notAssessed: ["Review culture"],
};

describe("founder summary renderer", () => {
  it("sets headline from actionable severity, retains legacy contested leads, and cites evidence", () => {
    const output = renderSummary({
      ...base,
      findings: [
        finding("AIR-L1", "Low"),
        finding("AIR-M1", "Medium", true),
        finding("AIR-H1", "High"),
      ],
    });
    expect(output).toContain("# Partly ready");
    expect(output).toContain("AIR-H1");
    expect(output).toContain("Finding AIR-M1");
    expect(output).toContain("## Three decisions to make");
    expect(output).toContain("## Suggested work order");
    expect(output).not.toContain("30/60/90");
    expect(output).toContain("README.md:4");
    expect(output).toContain("What this scan can't see");
    expect(output).toContain("Scanner results are leads;");
  });

  it("uses the not-ready headline when a critical finding exists", () => {
    expect(
      renderSummary({ ...base, findings: [finding("AIR-C1", "Critical")] }),
    ).toContain("# Not ready");
  });

  it("uses the ready headline when no critical or high findings exist", () => {
    expect(
      renderSummary({ ...base, findings: [finding("AIR-M1", "Medium")] }),
    ).toContain("# Ready for coding agents");
  });

  it("shows dismissed High counts and findings in the combined summary", () => {
    const rejected = {
      ...finding("AIR-H1", "High"),
      assessment: {
        verdict: "false-positive" as const,
        reason: "The active workflow runs the recorded test command.",
        evidence: [
          { kind: "file" as const, path: ".github/workflows/ci.yml", line: 4 },
        ],
      },
    };
    const document = { ...base, findings: [rejected] };
    const index = indexSchema.parse({
      schemaVersion: "1.1",
      tool: { name: "readyrepo", version: "0.1.0", mappingVersion: "3" },
      generatedAt: "2026-10-31T00:00:00.000Z",
      repos: [
        {
          name: "example",
          dir: "example",
          commit: "abc123",
          shallow: false,
          dirty: false,
          scanners: document.scanners,
          counts: { Critical: 0, High: 0, Medium: 0, Low: 0, rejected: 1 },
          status: "ok",
        },
      ],
      crossRepo: { counts: { High: 0, Medium: 0, Low: 0 } },
      errors: [],
    });
    const output = renderCombinedSummary(
      index,
      [{ name: "example", document }],
      [],
    );
    expect(output).toContain("# Ready for coding agents");
    expect(output).toContain("| 0 | 0 | 0 | 0 | 1 | Ready |");
    expect(output).toContain("## Reviewed / dismissed findings");
    expect(output).toContain(
      "The active workflow runs the recorded test command.",
    );
    expect(output).not.toContain("Set up CI pipeline checks");
  });

  it("trims trailing whitespace from reported file excerpts", () => {
    const output = renderSummary({
      ...base,
      findings: [
        {
          ...finding("AIR-M1", "Medium"),
          evidence: [
            { kind: "file", path: "README.md", line: 4, excerpt: "setup   " },
          ],
        },
      ],
    });
    expect(output).not.toMatch(/setup +\n/);
  });

  it("groups overlapping CI checks and preserves their separate estimates", () => {
    const checks = [
      ["AIR-M2", "Medium", "CI-01", "CI pipeline configured", 0.5, 2],
      ["AIR-H1", "High", "CI-02", "CI runs the test suite", 2, 5],
      ["AIR-M3", "Medium", "CI-03", "CI runs lint / type checks", 0.5, 2],
    ] as const;
    const output = renderSummary({
      ...base,
      findings: checks.map(([id, severity, sourceCheck, title, low, high]) => ({
        ...finding(id, severity),
        title,
        source: { scanner: "harness-score", check: sourceCheck },
        days: { low, high },
      })),
    });

    expect(output).toContain("Review evidence before deciding");
    expect(output).toContain("AIR-M2");
    expect(output).toContain("AIR-H1");
    expect(output).toContain("AIR-M3");
    expect(output).not.toContain("estimates overlap");
    expect(output).toContain("0.5–2 engineer-days");
    expect(output).toContain("2–5 engineer-days");
    expect(output).not.toContain("Days 1–30");
    expect(output).not.toContain("Days 31–60");
    expect(output).not.toContain("Days 61–90");
  });

  it("lists sub-day findings as quick wins rather than scheduling them later", () => {
    const output = renderSummary({
      ...base,
      findings: [
        {
          ...finding("AIR-L1", "Low"),
          assessment: {
            verdict: "supported",
            reason: "Confirmed in repository facts.",
            evidence: [{ kind: "file", path: "README.md", line: 4 }],
          },
          days: { low: 0, high: 0.5 },
        },
        { ...finding("AIR-L2", "Low"), days: { low: 0.5, high: 1 } },
      ],
    });
    const quickWins = output.split("## Quick wins")[1] ?? "";
    expect(quickWins).toContain("AIR-L1");
    expect(quickWins).not.toContain("AIR-L2");
    expect(quickWins).toContain("0–0.5 engineer-days");
  });
});
