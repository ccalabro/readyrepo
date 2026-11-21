import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import type { FileEvidence, Finding } from "../src/findings/schema.js";
import { applyCorrections } from "../src/normalize/corrections.js";
import { assessHookChecks } from "../src/normalize/hookReferences.js";
import {
  classifyChecks,
  type ScannerCheck,
} from "../src/normalize/severity.js";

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

it("runs CI correction even when no mixed-case README exists", async () => {
  const ciFinding: Finding = {
    ...finding(),
    id: "AIR-H1",
    severity: "High",
    title: "CI tests absent",
    source: { scanner: "harness-score", check: "CI-02" },
  };
  const content =
    "pipelines:\n  default:\n    - step:\n        script:\n          - uv run pytest tests\n";
  const repo: RepoContext = {
    ...context(["bitbucket-pipelines.yml"]),
    readText: async () => content,
  };
  const corrected = await applyCorrections([ciFinding], repo);
  expect(corrected[0]?.assessment).toMatchObject({ verdict: "false-positive" });
  expect(corrected[0]?.severity).toBe("High");
});

it("keeps a real missing hook actionable when another hook has only redirection noise", async () => {
  const checks: ScannerCheck[] = [
    {
      id: "HKS-05",
      title: "Hook scripts exist",
      passed: false,
      evidence: "command -v tool >/dev/null 2>&1 && tool gate || true",
      remediation: "Add script.",
    },
    {
      id: "HKS-04",
      title: "Hook handler is complete",
      passed: false,
      evidence: "Handler is incomplete.",
      remediation: "Fix handler.",
    },
  ];
  const files = [".claude/settings.json", "scripts/missing.sh"];
  const config = JSON.stringify({
    hooks: {
      PreToolUse: [
        {
          hooks: [
            {
              type: "command",
              command: "python scripts/missing.sh >/dev/null 2>&1",
            },
            {
              type: "command",
              command: "command -v tool >/dev/null 2>&1 && tool gate || true",
            },
          ],
        },
      ],
    },
  });
  const repo: RepoContext = {
    ...context(files),
    readText: async (path) =>
      path === ".claude/settings.json" ? config : "source",
  };
  const assessments = await assessHookChecks(checks, repo);
  expect(assessments.get("HKS-05")?.verdict).toBe("false-positive");
  const grouped = classifyChecks(checks, assessments)[0];
  expect(grouped?.checks.map(({ id }) => id)).toContain("HKS-04");
  expect(grouped?.reviewChecks?.map(({ id }) => id)).toContain("HKS-05");
  expect(grouped?.assessment?.verdict).toBeUndefined();
  expect(grouped?.observation).toContain("HKS-05");
});

it("retains a fully dismissed hook group with its false-positive assessment", async () => {
  const check: ScannerCheck = {
    id: "HKS-05",
    title: "Hook scripts exist",
    passed: false,
    evidence: "command -v tool >/dev/null 2>&1 && tool gate || true",
    remediation: "Add scripts.",
  };
  const config = JSON.stringify({
    hooks: {
      PreToolUse: [
        {
          hooks: [
            { command: "command -v tool >/dev/null 2>&1 && tool gate || true" },
          ],
        },
      ],
    },
  });
  const repo: RepoContext = {
    ...context([".claude/settings.json"]),
    readText: async () => config,
  };
  const assessments = await assessHookChecks([check], repo);
  const grouped = classifyChecks([check], assessments);
  expect(grouped).toHaveLength(1);
  expect(grouped[0]?.assessment?.verdict).toBe("false-positive");
});

it("reports literal missing hook scripts as supported and dynamic hooks as unverified", async () => {
  const check: ScannerCheck = {
    id: "HKS-05",
    title: "Hook scripts exist",
    passed: false,
    evidence: "A referenced hook script does not exist.",
    remediation: "Add the script.",
  };
  const repo: RepoContext = {
    ...context([".claude/settings.json"]),
    readText: async () =>
      JSON.stringify({
        hooks: {
          PreToolUse: [{ hooks: [{ command: "python scripts/missing.py" }] }],
        },
      }),
  };
  expect((await assessHookChecks([check], repo)).get("HKS-05")?.verdict).toBe(
    "supported",
  );
  repo.readText = async () =>
    JSON.stringify({
      hooks: {
        PreToolUse: [
          { hooks: [{ command: "python " + "$" + "{HOOK_SCRIPT}" }] },
        ],
      },
    });
  expect((await assessHookChecks([check], repo)).get("HKS-05")?.verdict).toBe(
    "unverified",
  );
});
