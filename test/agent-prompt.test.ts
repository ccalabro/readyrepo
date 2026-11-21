import { describe, expect, it } from "vitest";
import type { Finding } from "../src/findings/schema.js";
import type { ReadingPack } from "../src/llm/readingPack.js";
import { renderAgentPrompt } from "../src/render/agentPrompt.js";

const pack: ReadingPack = {
  files: [
    {
      path: "README.md",
      role: "root-guide",
      content: "SECRET_BODY_SENTINEL",
    },
  ],
  missingSpec: false,
};

describe("agent prompt", () => {
  it("names the repository, reading paths, findings, and coding agents without file bodies", () => {
    const prompt = renderAgentPrompt({
      repositoryPath: "/repos/sample",
      pack,
      findings: [
        {
          id: "AIR-H1",
          area: "ai-readiness",
          title: "Missing required schema migration",
          observation: "The setup guide omits a required migration.",
          severity: "High",
          status: "lead",
          evidence: [
            {
              kind: "file",
              path: "migrations/7_withheld/main.py",
              line: 5,
              excerpt: "SECRET_EVIDENCE_SENTINEL",
            },
          ],
          reproduce: "Read the setup steps.",
          source: { scanner: "readyrepo", check: "documentation" },
          remediation: "Include all required migrations.",
          contested: null,
        } satisfies Finding,
        {
          id: "AIR-L1",
          area: "ai-readiness",
          title: "Development extra omitted from setup",
          observation:
            "The documented test command needs development dependencies.",
          severity: "Low",
          status: "lead",
          evidence: [
            {
              kind: "file",
              path: "README.md",
              line: 64,
              excerpt: "PRIVATE_EXCERPT_SENTINEL",
            },
          ],
          reproduce: "Compare setup and test dependencies.",
          source: { scanner: "readyrepo", check: "documentation" },
          remediation: "Document the development extra.",
          contested: null,
        } satisfies Finding,
      ],
    });

    expect(prompt).toContain("/repos/sample");
    expect(prompt).toContain("README.md");
    expect(prompt).toContain("AIR-H1");
    expect(prompt).toContain("Missing required schema migration");
    expect(prompt).toContain("High");
    expect(prompt).toContain("migrations/7_withheld/main.py:5");
    expect(prompt).toContain(
      "AIR-L1 [Low] Development extra omitted from setup",
    );
    expect(prompt).toContain("README.md:64");
    expect(prompt).toContain("ONBOARDING.md");
    expect(prompt).toContain("ARCHITECTURE.md");
    expect(prompt).toContain("Mermaid module map");
    expect(prompt).toContain("main code flows");
    expect(prompt).toContain("Do not reuse a finding ID for another issue");
    expect(prompt).not.toContain("ARCHITECTURE.html");
    expect(prompt).toContain("Claude Code");
    expect(prompt).toContain("Codex");
    expect(prompt).toContain("Grok");
    expect(prompt).toContain("Copilot");
    expect(prompt).not.toContain("SECRET_BODY_SENTINEL");
    expect(prompt).not.toContain("SECRET_EVIDENCE_SENTINEL");
    expect(prompt).not.toContain("PRIVATE_EXCERPT_SENTINEL");
  });

  it("says no primary spec was found when the pack has none", () => {
    const prompt = renderAgentPrompt({
      repositoryPath: "/repos/sample",
      pack: { files: pack.files, missingSpec: true },
      findings: [],
    });

    expect(prompt).toContain("No primary spec was found.");
  });

  it("reports when static selection found no credible runtime entry", () => {
    const prompt = renderAgentPrompt({
      repositoryPath: "/repos/sample",
      pack: { files: pack.files, missingSpec: false, missingRuntime: true },
      findings: [],
    });
    expect(prompt).toContain("No credible runtime entry was selected");
  });

  it("carries deterministic finding status and keeps unsupported work in review", () => {
    const prompt = renderAgentPrompt({
      repositoryPath: "/repos/sample",
      pack,
      findings: [
        {
          id: "AIR-H1",
          area: "ai-readiness",
          title: "CI test command not detected",
          observation: "The scanner reported a missing test command.",
          severity: "High",
          status: "lead",
          evidence: [{ kind: "scanner", text: "CI-02" }],
          reproduce: "Inspect CI.",
          source: { scanner: "harness-score", check: "CI-02" },
          remediation: "Add CI tests.",
          contested: null,
          assessment: {
            verdict: "false-positive",
            reason: "The configured pipeline runs the test suite.",
            evidence: [
              { kind: "file", path: "bitbucket-pipelines.yml", line: 12 },
            ],
          },
        },
      ],
    });
    expect(prompt).toContain("false-positive");
    expect(prompt).toContain("configured pipeline runs the test suite");
    expect(prompt).toContain("do not prove semantic correctness");
  });
});
