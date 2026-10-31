import { describe, expect, it } from "vitest";
import {
  findingSchema,
  findingsSchema,
  indexSchema,
} from "../src/findings/schema.js";

const evidence = [{ kind: "scanner" as const, text: "scanner evidence" }];
const baseFinding = {
  id: "AIR-M1",
  area: "ai-readiness" as const,
  title: "Missing checks",
  observation: "CI does not run lint.",
  severity: "Medium" as const,
  status: "lead" as const,
  evidence,
  evidenceQuality: "scanner-only" as const,
  reproduce: "rg -n lint .github/workflows",
  days: { low: 0.5, high: 1 },
  source: { scanner: "harness-score", check: "CI-03" },
  remediation: "Add a lint step.",
  contested: null,
};

describe("Phase 1 output schemas", () => {
  it("requires an ID severity letter to match the finding severity", () => {
    expect(findingSchema.safeParse(baseFinding).success).toBe(true);
    expect(
      findingSchema.safeParse({ ...baseFinding, id: "AIR-H1" }).success,
    ).toBe(false);
  });

  it("validates evidence and rejects absolute file paths", () => {
    expect(
      findingSchema.safeParse({
        ...baseFinding,
        evidence: [
          { kind: "file", path: "/private/source/AGENTS.md", line: 2 },
        ],
      }).success,
    ).toBe(false);
    expect(
      findingSchema.safeParse({ ...baseFinding, evidence: [] }).success,
    ).toBe(false);
  });

  it("accepts a minimal findings and multi-target index document", () => {
    const findings = {
      schemaVersion: "1.0",
      tool: { name: "readyrepo", version: "0.1.0", mappingVersion: "1" },
      scanners: [
        {
          id: "harness-score",
          version: "1.8.3",
          score: { earned: 2, max: 4, percent: 50 },
          level: "L1 Documented",
        },
      ],
      repo: { name: "api", commit: "abc123", shallow: false, dirty: false },
      generatedAt: "2026-10-31T00:00:00.000Z",
      findings: [baseFinding],
      strengths: [],
      observations: [],
      notAssessed: ["Runtime behavior"],
    };
    expect(findingsSchema.safeParse(findings).success).toBe(true);
    expect(
      indexSchema.safeParse({
        schemaVersion: "1.0",
        tool: findings.tool,
        generatedAt: findings.generatedAt,
        repos: [
          {
            name: "api",
            dir: "api",
            commit: "abc123",
            shallow: false,
            dirty: false,
            scanners: findings.scanners,
            counts: { Critical: 0, High: 0, Medium: 1, Low: 0 },
            status: "ok",
          },
        ],
        crossRepo: { counts: { High: 0, Medium: 0, Low: 0 } },
        errors: [],
      }).success,
    ).toBe(true);
  });
});
