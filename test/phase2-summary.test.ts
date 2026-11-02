import { describe, expect, it } from "vitest";
import type { Finding, FindingsDocument } from "../src/findings/schema.js";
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
  it("sets headline from severity, excludes contested items from priorities and cites evidence", () => {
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
    expect(output).not.toContain("Finding AIR-M1");
    expect(output).toContain("## Three decisions to make");
    expect(output).toContain("## 30/60/90 days");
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
});
