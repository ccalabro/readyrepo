import { describe, expect, it } from "vitest";
import {
  findingVerdict,
  isActionableFinding,
} from "../src/findings/assessment.js";
import type { Finding } from "../src/findings/schema.js";
import { findingSchema } from "../src/findings/schema.js";

const base: Finding = {
  id: "AIR-H1",
  area: "ai-readiness" as const,
  title: "Lead",
  observation: "Observed",
  severity: "High" as const,
  status: "lead" as const,
  evidence: [{ kind: "scanner" as const, text: "raw lead" }],
  reproduce: "Review",
  source: { scanner: "harness-score", check: "CI-02" },
  remediation: "Review it",
  contested: null,
};

describe("finding assessment", () => {
  it("keeps legacy findings unverified and actionable, including contested and credential leads", () => {
    expect(findingVerdict(base)).toBe("unverified");
    expect(isActionableFinding(base)).toBe(true);
    expect(
      isActionableFinding({
        ...base,
        contested: { by: "readyrepo", evidence: base.evidence },
      } as Finding),
    ).toBe(true);
    expect(
      isActionableFinding({
        ...base,
        severity: "Critical",
        source: { scanner: "harness-score", check: "HYG-03" },
      } as Finding),
    ).toBe(true);
  });
  it("excludes only explicit false-positive and not-applicable verdicts", () => {
    const supported: Finding = {
      ...base,
      assessment: {
        verdict: "supported",
        reason: "Confirmed",
        evidence: base.evidence,
      },
    };
    expect(findingSchema.safeParse(supported).success).toBe(true);
    expect(isActionableFinding(supported)).toBe(true);
    for (const verdict of ["false-positive", "not-applicable"] as const) {
      expect(
        isActionableFinding({
          ...base,
          assessment: {
            verdict,
            reason: "Reviewed and excluded",
            evidence: base.evidence,
          },
        } as Finding),
      ).toBe(false);
    }
  });
  it("validates verdict, bounded reason, and evidence for dismissals", () => {
    expect(
      findingSchema.safeParse({
        ...base,
        assessment: { verdict: "nope", reason: "x", evidence: [] },
      }).success,
    ).toBe(false);
    expect(
      findingSchema.safeParse({
        ...base,
        assessment: {
          verdict: "false-positive",
          reason: "Rejected",
          evidence: [],
        },
      }).success,
    ).toBe(false);
    expect(
      findingSchema.safeParse({
        ...base,
        assessment: { verdict: "unverified", reason: "", evidence: [] },
      }).success,
    ).toBe(false);
  });
});
