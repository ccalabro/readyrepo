import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import type { FileEvidence, Finding } from "../src/findings/schema.js";
import { applyCorrections } from "../src/normalize/corrections.js";

function context(paths: string[]): RepoContext {
  return {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => paths,
    readText: async (path) =>
      path === "Readme.md" ? "# Fixture README\n" : null,
  };
}

function finding(): Finding {
  return {
    id: "AIR-L1",
    area: "ai-readiness",
    title: "README present",
    observation: "No README.md at repository root.",
    severity: "Low",
    status: "lead",
    evidence: [{ kind: "scanner", text: "No README.md at repository root." }],
    evidenceQuality: "scanner-only",
    reproduce: "rg --no-messages --files | rg '^README.md$'",
    days: { low: 0, high: 0.5 },
    source: { scanner: "harness-score", check: "CTX-07" },
    remediation: "Add a README.md.",
    contested: null,
  };
}

describe("README casing correction", () => {
  it("keeps the scanner result and marks a case-only README disagreement contested", async () => {
    const original = finding();
    const corrected = await applyCorrections(
      [original],
      context(["Readme.md"]),
    );
    expect(corrected[0]?.severity).toBe("Low");
    expect(corrected[0]?.contested?.by).toBe("readyrepo");
    expect(corrected[0]?.contested?.evidence).toEqual([
      expect.objectContaining<FileEvidence>({
        kind: "file",
        path: "Readme.md",
        line: 1,
      }),
    ]);
  });

  it("does not contest a check when no case-only README exists", async () => {
    const corrected = await applyCorrections(
      [finding()],
      context(["src/main.ts"]),
    );
    expect(corrected[0]?.contested).toBeNull();
  });
});
