import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { resolveEvidence } from "../src/normalize/evidence.js";
import type { ScannerCheck } from "../src/normalize/severity.js";

function context(files: Record<string, string>): RepoContext {
  return {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => Object.keys(files).sort(),
    readText: async (path) => files[path] ?? null,
  };
}

function check(id: string, evidence: string): ScannerCheck {
  return {
    id,
    title: `Check ${id}`,
    passed: false,
    applicable: true,
    evidence,
    remediation: "Fix it.",
  };
}

describe("scanner evidence resolution", () => {
  it("references sensitive lines by path without disclosing their contents", async () => {
    const value = `ghp_${"q".repeat(32)}`;
    const result = await resolveEvidence(
      check("CI-01", "Found: .github/workflows/ci.yml."),
      context({ ".github/workflows/ci.yml": `name: ${value}\n` }),
    );
    expect(result.evidence).toEqual([
      {
        kind: "command",
        command:
          "rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:\\.github/workflows/ci\\.yml)$'",
        result: ".github/workflows/ci.yml",
      },
    ]);
    expect(JSON.stringify(result)).not.toContain(value);
    expect(result.evidenceQuality).toBeUndefined();
  });

  it("makes sensitive nested skill paths reproducible", async () => {
    const path = "fastapi/.agents/skills/fastapi/SKILL.md";
    const result = await resolveEvidence(
      check("HYG-06", "Credential signatures in harness files."),
      context({ [path]: "description: safe\n" }),
    );
    expect(result.evidence[0]).toMatchObject({
      kind: "command",
      result: path,
    });
    expect(
      result.evidence[0]?.kind === "command" ? result.evidence[0].command : "",
    ).toContain("fastapi/\\.agents/skills/fastapi/SKILL\\.md");
  });

  it("resolves non-sensitive scanner paths to a file line", async () => {
    const result = await resolveEvidence(
      check("CI-01", "Found: .github/workflows/ci.yml."),
      context({ ".github/workflows/ci.yml": "name: checks\n" }),
    );
    expect(result.evidence[0]).toEqual({
      kind: "file",
      path: ".github/workflows/ci.yml",
      line: 1,
      excerpt: "name: checks",
    });
    expect(result.reproduce).toContain("rg -n -F");
  });

  it("records a re-runnable absence query for a missing root README", async () => {
    const result = await resolveEvidence(
      check("CTX-07", "No README.md at repository root."),
      context({ "src/main.ts": "export {};\n" }),
    );
    expect(result.evidence[0]).toEqual({
      kind: "absence",
      command:
        "rg --no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**' | rg '^(?:README\\.md)$'",
      result: "(no output)",
    });
    expect(result.reproduce).toBe(
      result.evidence[0]?.kind === "absence" ? result.evidence[0].command : "",
    );
  });

  it("falls back to safe scanner evidence when the check cannot be resolved", async () => {
    const result = await resolveEvidence(
      check("EXT-01", "A future scanner signal."),
      context({ "src/main.ts": "export {};\n" }),
    );
    expect(result.evidenceQuality).toBe("scanner-only");
    expect(result.evidence[0]).toEqual({
      kind: "scanner",
      text: "A future scanner signal.",
    });
  });
});
