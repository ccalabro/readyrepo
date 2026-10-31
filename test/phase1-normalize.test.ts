import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { buildFindingsDocument } from "../src/normalize/normalize.js";

const raw = {
  tool: { name: "harness-score", version: "1.8.3" },
  root: "/fixture",
  score: { earned: 4, max: 8, percent: 50 },
  level: { index: 1, name: "Documented" },
  detectedHarnesses: ["codex"],
  truncated: false,
  checks: [
    {
      id: "CI-02",
      title: "CI runs the test suite",
      passed: false,
      applicable: true,
      evidence: "No CI test command found.",
      remediation: "Add tests to CI.",
    },
    {
      id: "CTX-07",
      title: "README present",
      passed: false,
      applicable: true,
      evidence: "No README.md at repository root.",
      remediation: "Add a README.",
    },
    {
      id: "HYG-08",
      title: "MCP credentials use env interpolation",
      passed: false,
      applicable: false,
      evidence: "No MCP config is in use.",
      remediation: "Use environment variables.",
    },
    {
      id: "SNS-01",
      title: "Test runner configured",
      passed: true,
      applicable: true,
      evidence: "Found pytest configuration.",
      remediation: "Configure a test runner.",
    },
  ],
};

function context(files: Record<string, string>): RepoContext {
  return {
    root: "/fixture",
    git: async (args) => {
      if (args[0] === "rev-parse" && args[1] === "--show-toplevel")
        return "/fixture\n";
      if (args[0] === "rev-parse" && args[1] === "HEAD") return "abc123\n";
      if (args[0] === "rev-parse" && args[1] === "--is-shallow-repository")
        return "false\n";
      return "";
    },
    listFiles: async () => Object.keys(files).sort(),
    readText: async (path) => files[path] ?? null,
  };
}

describe("findings normalization", () => {
  it("produces a schema-valid report, skips non-applicable checks, and retains scanner disagreements", async () => {
    const document = await buildFindingsDocument(
      raw,
      context({
        ".github/workflows/ci.yml": "name: checks\njobs:\n  lint: true\n",
        "Readme.md": "# Fixture\n",
        "pyproject.toml": "[tool.pytest.ini_options]\n",
      }),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    expect(document.findings.map((finding) => finding.source.check)).toContain(
      "CI-02",
    );
    expect(
      document.findings.find((finding) => finding.source.check === "CTX-07")
        ?.contested?.by,
    ).toBe("readyrepo");
    expect(
      document.findings.map((finding) => finding.source.check),
    ).not.toContain("HYG-08");
    expect(
      document.strengths.map((strength) => strength.source.check),
    ).toContain("SNS-01");
    expect(document.observations).toContain("Detected harnesses: codex");
  });

  it("redacts matched secret values before they enter any finding field", async () => {
    const fake = `ghp_${"x".repeat(32)}`;
    const document = await buildFindingsDocument(
      { ...raw, checks: [raw.checks[0]] },
      context({ ".github/workflows/ci.yml": `name: ${fake}\n` }),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    expect(JSON.stringify(document)).not.toContain(fake);
  });
});
