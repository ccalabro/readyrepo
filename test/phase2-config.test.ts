import { describe, expect, it } from "vitest";
import { applySeverityOverrides, parseReadyRepoConfig } from "../src/config.js";
import type { FindingsDocument } from "../src/findings/schema.js";

describe("readyrepo.config.yaml validation", () => {
  it("parses output, severity, exclusion and future send allowlist settings", () => {
    expect(
      parseReadyRepoConfig(
        `outputDir: reports\nseverityOverrides:\n  CI-03: High\nexcludedPaths:\n  - generated/**\nsendAllowlist:\n  - README.md\n`,
      ),
    ).toEqual({
      outputDir: "reports",
      severityOverrides: { "CI-03": "High" },
      excludedPaths: ["generated/**"],
      sendAllowlist: ["README.md"],
    });
  });

  it("rejects invalid severity names and unsafe excluded paths", () => {
    expect(() =>
      parseReadyRepoConfig("severityOverrides:\n  CI-03: Urgent\n"),
    ).toThrow();
    expect(() =>
      parseReadyRepoConfig("excludedPaths:\n  - ../outside\n"),
    ).toThrow();
  });

  it("applies severity overrides and re-numbers ids to match their severity", () => {
    const document: FindingsDocument = {
      schemaVersion: "1.0",
      tool: { name: "readyrepo", version: "0.1.0", mappingVersion: "1" },
      scanners: [],
      repo: { name: "sample", commit: "abc", shallow: false, dirty: false },
      generatedAt: "2026-10-31T00:00:00.000Z",
      findings: [
        {
          id: "AIR-M1",
          area: "ai-readiness",
          title: "Lint",
          observation: "Missing.",
          severity: "Medium",
          status: "lead",
          evidence: [{ kind: "file", path: "package.json", line: 1 }],
          reproduce: "sed -n '1p' package.json",
          days: { low: 0.5, high: 2 },
          source: { scanner: "harness-score", check: "SNS-02" },
          remediation: "Add lint.",
          contested: null,
        },
      ],
      strengths: [],
      observations: [],
      notAssessed: [],
    };
    const overridden = applySeverityOverrides(document, { "SNS-02": "High" });
    expect(overridden.findings[0]).toMatchObject({
      id: "AIR-H1",
      severity: "High",
    });
  });
});
