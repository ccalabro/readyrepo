import { describe, expect, it } from "vitest";
import type { FindingsDocument } from "../src/findings/schema.js";
import { renderConsole } from "../src/render/console.js";
import { renderNotes } from "../src/render/notes.js";
import { renderSummary } from "../src/render/summary.js";
import {
  renderCombinedVerification,
  renderVerification,
} from "../src/render/verification.js";

const document: FindingsDocument = {
  schemaVersion: "1.0",
  tool: { name: "readyrepo", version: "0.1.0", mappingVersion: "1" },
  scanners: [
    {
      id: "harness-score",
      version: "1.8.3",
      score: { earned: 5, max: 10, percent: 50 },
      level: "L1 Documented",
    },
  ],
  repo: { name: "example", commit: "abc123", shallow: false, dirty: false },
  generatedAt: "2026-10-31T00:00:00Z",
  findings: [
    {
      id: "AIR-M1",
      area: "ai-readiness",
      title: "CI | checks",
      observation: "No checks in CI.",
      severity: "Medium",
      status: "lead",
      evidence: [
        {
          kind: "file",
          path: ".github/workflows/ci.yml",
          line: 3,
          excerpt: "name: CI",
        },
        {
          kind: "absence",
          command: "rg -n 'test' .github/workflows",
          result: "(no output)",
        },
      ],
      reproduce: "rg -n 'test' .github/workflows",
      days: { low: 0.5, high: 1 },
      source: { scanner: "harness-score", check: "CI-02" },
      remediation: "Add a test job.",
      contested: {
        by: "readyrepo",
        evidence: [{ kind: "file", path: "Readme.md", line: 1 }],
      },
    },
  ],
  strengths: [
    {
      title: "Test runner configured",
      evidence: [{ kind: "file", path: "pyproject.toml", line: 12 }],
      source: { scanner: "harness-score", check: "SNS-01" },
    },
  ],
  observations: [],
  notAssessed: [],
};

describe("review output renderers", () => {
  it("shows rejected findings separately from actionable counts and priorities", () => {
    const original = document.findings[0];
    if (!original) throw new Error("Renderer fixture must include a finding.");
    const rejected: FindingsDocument = {
      ...document,
      findings: [
        {
          ...original,
          severity: "High",
          assessment: {
            verdict: "false-positive",
            reason: "The active pipeline runs the test command.",
            evidence: [{ kind: "file", path: ".gitlab-ci.yml", line: 8 }],
          },
        },
      ],
    };
    const consoleOutput = renderConsole(rejected);
    const summary = renderSummary(rejected);
    const notes = renderNotes(rejected);
    const verification = renderVerification(rejected);
    expect(consoleOutput).toContain("High: 0");
    expect(consoleOutput).toContain("Rejected: 1");
    expect(consoleOutput).toContain("Reviewed / dismissed findings:");
    expect(summary).toContain("# Ready for coding agents");
    expect(summary).toContain("## Reviewed / dismissed findings");
    expect(summary).toContain("The active pipeline runs the test command.");
    expect(summary).not.toContain("Set up CI pipeline checks");
    expect(notes).toContain("false-positive");
    expect(verification).toContain("false-positive");
    expect(verification).toContain(".gitlab-ci.yml:8");
    expect(verification).toContain(
      "The active pipeline runs the test command.",
    );
  });

  it("renders notes with escaped pipes, evidence, days, and a repo tag", () => {
    const lines = renderNotes(document, "web").split("\n");
    expect(lines[0]).toBe(
      "[ai-readiness:web] CI \\| checks (unverified; contested) | .github/workflows/ci.yml:3; `rg -n 'test' .github/workflows` → (no output) | Medium | 0.5-1",
    );
    expect(lines[1]).toBe(
      "[ai-readiness:web] Test runner configured | pyproject.toml:12 | good shape | 0",
    );
    for (const line of lines) {
      expect(line).toMatch(
        /^\[ai-readiness:[a-z0-9._-]+\] (?:[^|\\]|\\.)+ \| (?:[^|\\]|\\.)+ \| (Critical|High|Medium|Low|good shape) \| [^|]+$/,
      );
    }
  });

  it("keeps the single-target notes format untagged and spec compliant", () => {
    const lines = renderNotes(document).split("\n");
    expect(lines[0]).not.toContain("[ai-readiness:");
    for (const line of lines) {
      expect(line).toMatch(
        /^\[ai-readiness(?::[a-z0-9._-]+)?\] (?:[^|\\]|\\.)+ \| (?:[^|\\]|\\.)+ \| (Critical|High|Medium|Low|good shape) \| [^|]+$/,
      );
    }
  });

  it("renders one verification row per evidence item", () => {
    const output = renderVerification(document);
    expect(output).toContain("Repository: example");
    expect(output).toContain("Commit: abc123");
    expect(output).toContain(
      "| 1 | CI \\| checks | AIR-M1 | unverified | .github/workflows/ci.yml:3 | name: CI |",
    );
    expect(output).toContain(
      "| 2 | CI \\| checks | AIR-M1 | unverified | `rg -n 'test' .github/workflows` | (no output) |",
    );
  });

  it("prints severity counts and at most the top three findings", () => {
    const output = renderConsole(document);
    expect(output).toContain("Critical: 0");
    expect(output).toContain("High: 0");
    expect(output).toContain("Medium: 1");
    expect(output).toContain("AIR-M1");
  });

  it("tags combined verification rows with their repo names", () => {
    const output = renderCombinedVerification([{ name: "web", document }]);
    expect(output).toContain("Repositories:");
    expect(output).toContain(
      "| 1 | CI \\| checks | web · AIR-M1 | unverified | .github/workflows/ci.yml:3 | name: CI |",
    );
  });
});
