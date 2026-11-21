import { ALL_CHECKS } from "harness-score";
import { describe, expect, it } from "vitest";
import {
  classifyChecks,
  mappingVersion,
  severityForCheckId,
} from "../src/normalize/severity.js";

describe("Phase 1 severity mapping", () => {
  it("maps every installed harness-score check and assigns stable ids", () => {
    const checks = ALL_CHECKS.map((check) => ({
      ...check,
      passed: false,
      applicable: true,
      evidence: "fixture evidence",
    }));
    const mapped = classifyChecks(checks);
    expect(mappingVersion).toBe("3");
    expect(mapped).toHaveLength(26);
    const counters: Record<string, number> = {};
    for (const item of mapped) {
      counters[item.severity] = (counters[item.severity] ?? 0) + 1;
      expect(item.id).toBe(`AIR-${item.severity[0]}${counters[item.severity]}`);
    }
    expect(
      new Set(mapped.flatMap((item) => item.checks.map((check) => check.id)))
        .size,
    ).toBe(ALL_CHECKS.length);
  });

  it("keeps adding test execution to CI as a small but high-priority task", () => {
    expect(severityForCheckId("CI-02")).toEqual({
      severity: "High",
      days: { low: 0.5, high: 2 },
    });
  });

  it("raises lint and type-check failures when both tests and CI test runs fail", () => {
    const ids = new Set(["SNS-01", "CI-02", "SNS-02", "SNS-03"]);
    const mapped = classifyChecks(
      ALL_CHECKS.filter((check) => ids.has(check.id)).map((check) => ({
        ...check,
        passed: false,
        applicable: true,
        evidence: `${check.id} missing`,
      })),
    );
    expect(
      mapped.map(({ source, severity, days }) => [
        source.check,
        severity,
        days,
      ]),
    ).toEqual([
      ["SNS-01", "High", { low: 2, high: 5 }],
      ["SNS-02", "High", { low: 2, high: 5 }],
      ["SNS-03", "High", { low: 2, high: 5 }],
      ["CI-02", "High", { low: 0.5, high: 2 }],
    ]);
  });

  it("keeps applicable failed hook checks grouped as one Low finding", () => {
    const mapped = classifyChecks(
      ALL_CHECKS.filter((check) => check.id.startsWith("HKS-")).map(
        (check) => ({
          ...check,
          passed: false,
          applicable: true,
          evidence: `${check.id} missing`,
        }),
      ),
    );
    expect(mapped).toHaveLength(1);
    expect(mapped[0]?.id).toBe("AIR-L1");
    expect(mapped[0]?.severity).toBe("Low");
    expect(mapped[0]?.source.check).toBe("SKL-*/AGT-*/HKS-*");
  });

  it("does not treat non-applicable failed checks as findings", () => {
    const check = ALL_CHECKS.find((item) => item.id === "HYG-08");
    if (!check) throw new Error("Pinned scanner catalog omitted HYG-08.");
    expect(
      classifyChecks([
        { ...check, passed: false, applicable: false, evidence: "not in use" },
      ]),
    ).toEqual([]);
  });

  it("maps future check ids to Low and records the unknown mapping", () => {
    expect(severityForCheckId("FUTURE-99")).toMatchObject({
      severity: "Low",
      unmapped: true,
    });
    const issue = classifyChecks([
      {
        id: "FUTURE-99",
        title: "A future check",
        passed: false,
        applicable: true,
        evidence: "No future check passed.",
        remediation: "Review the new check.",
      },
    ])[0];
    expect(issue?.observation).toContain("unmapped check: FUTURE-99");
  });

  it("uses a failure title for harness-score's missing context-file check", () => {
    const check = ALL_CHECKS.find((item) => item.id === "CTX-01");
    if (!check) throw new Error("Pinned scanner catalog omitted CTX-01.");
    const issue = classifyChecks([
      {
        ...check,
        passed: false,
        applicable: true,
        evidence: "No agent context file was found.",
      },
    ])[0];
    expect(issue?.title).toBe("No root agent context file found");
    expect(issue?.observation).toBe("No agent context file was found.");
  });

  it("uses scoped, observation-based titles for CI, rule, and policy checks", () => {
    const titles: Record<string, string> = {
      "CI-01": "No checked-in CI configuration found",
      "CI-02": "Test execution in checked-in CI was not verified",
      "CI-03": "Lint/type checks in checked-in CI were not verified",
      "CTX-03": "No scoped rule files found",
      "CTX-04": "Scoped rule frontmatter is invalid or missing",
      "CTX-05": "Scoped rules are always-on",
      "CTX-06": "Scoped rule files exceed the size limit",
    };
    const mapped = classifyChecks(
      ALL_CHECKS.filter((check) => check.id in titles).map((check) => ({
        ...check,
        passed: false,
        applicable: true,
        evidence: "fixture failure",
      })),
    );
    expect(
      Object.fromEntries(
        mapped.map((issue) => [issue.source.check, issue.title]),
      ),
    ).toEqual(titles);
  });
});
