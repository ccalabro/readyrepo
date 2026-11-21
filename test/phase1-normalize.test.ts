import { ALL_CHECKS } from "harness-score";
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
    const rawBefore = structuredClone(raw);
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
    expect(raw).toEqual(rawBefore);
    expect(document.scanners[0]).toMatchObject({
      score: raw.score,
      level: "L1 Documented",
    });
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

  it("attaches a deterministic HKS-05 assessment while preserving scanner input", async () => {
    const hookReport = {
      ...raw,
      checks: [
        {
          id: "HKS-05",
          title: "Hook scripts exist in the repository",
          passed: false,
          applicable: true,
          evidence: "command -v tool >/dev/null 2>&1 && tool gate || true",
          remediation: "Commit referenced hook scripts.",
        },
      ],
    };
    const before = structuredClone(hookReport);
    const document = await buildFindingsDocument(
      hookReport,
      context({
        ".claude/settings.json": JSON.stringify({
          hooks: {
            PreToolUse: [
              {
                hooks: [
                  {
                    command:
                      "command -v tool >/dev/null 2>&1 && tool gate || true",
                  },
                ],
              },
            ],
          },
        }),
      }),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    expect(document.findings[0]?.assessment?.verdict).toBe("false-positive");
    expect(hookReport).toEqual(before);
  });

  it("marks rule checks not applicable from the scoped inventory and preserves CTX-03", async () => {
    const checks = ALL_CHECKS.filter((check) =>
      ["CTX-03", "CTX-04", "CTX-05", "CTX-06"].includes(check.id),
    ).map((check) => ({
      ...check,
      passed: false,
      applicable: true,
      evidence:
        check.id === "CTX-04"
          ? "No scoped rule files found in this scanner run."
          : `${check.id} failed.`,
    }));
    const document = await buildFindingsDocument(
      { ...raw, checks },
      context({ "README.md": "No scoped rule files found in this text.\n" }),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    const byCheck = new Map(
      document.findings.map((finding) => [finding.source.check, finding]),
    );
    expect(byCheck.get("CTX-03")?.title).toBe("No scoped rule files found");
    expect(byCheck.get("CTX-03")?.assessment?.verdict).not.toBe(
      "not-applicable",
    );
    for (const check of ["CTX-04", "CTX-05", "CTX-06"])
      expect(byCheck.get(check)?.assessment?.verdict).toBe("not-applicable");
  });

  it("keeps rule failures active when actual scoped rule files exist", async () => {
    const check = ALL_CHECKS.find((item) => item.id === "CTX-04");
    if (!check) throw new Error("Pinned scanner catalog omitted CTX-04.");
    const document = await buildFindingsDocument(
      {
        ...raw,
        checks: [
          {
            ...check,
            passed: false,
            applicable: true,
            evidence: "Rule frontmatter is invalid.",
          },
        ],
      },
      context({ ".cursor/rules/lint.mdc": "not valid frontmatter\n" }),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    expect(
      document.findings.some((finding) => finding.source.check === "CTX-04"),
    ).toBe(true);
    expect(
      document.findings.find((finding) => finding.source.check === "CTX-04")
        ?.assessment?.verdict,
    ).not.toBe("not-applicable");
  });

  it("keeps license absence as an owner decision rather than a license recommendation", async () => {
    const check = ALL_CHECKS.find((item) => item.id === "HYG-05");
    if (!check) throw new Error("Pinned scanner catalog omitted HYG-05.");
    const document = await buildFindingsDocument(
      {
        ...raw,
        checks: [
          {
            ...check,
            passed: false,
            applicable: true,
            evidence: "No license file found.",
          },
        ],
      },
      context({}),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    const finding = document.findings.find(
      (item) => item.source.check === "HYG-05",
    );
    expect(finding?.severity).toBe("Low");
    expect(finding?.remediation).toMatch(/owner|decide/i);
    expect(finding?.remediation).not.toMatch(/open source|add a license/i);
  });

  it("turns wholly out-of-scope scanner paths into a generic scope review", async () => {
    const check = ALL_CHECKS.find((item) => item.id === "CI-01");
    if (!check) throw new Error("Pinned scanner catalog omitted CI-01.");
    const document = await buildFindingsDocument(
      {
        ...raw,
        checks: [
          {
            ...check,
            passed: false,
            applicable: true,
            evidence:
              "Found /private/fixture/.claude/worktrees/copied/.gitlab-ci.yml in a nested checkout.",
          },
        ],
      },
      context({ "README.md": "Repository overview.\n" }),
      new Date("2026-10-31T00:00:00.000Z"),
    );
    const finding = document.findings.find(
      (item) => item.source.check === "CI-01",
    );
    expect(finding?.assessment?.verdict).toBe("unverified");
    expect(finding?.title).toBe("Scanner evidence is outside scoped inventory");
    expect(finding?.assessment?.reason).toContain("raw scanner scope");
    expect(JSON.stringify(finding)).not.toContain(".claude/worktrees/copied");
    expect(JSON.stringify(finding)).not.toContain("/private/fixture");
  });
});
