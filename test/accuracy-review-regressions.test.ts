import { describe, expect, it } from "vitest";
import { inspectCi } from "../src/facts/ci.js";
import { discoverCommands } from "../src/facts/commands.js";
import type { RepoContext } from "../src/facts/repoContext.js";
import type { Finding } from "../src/findings/schema.js";
import { generateAgentFiles } from "../src/llm/agents.js";
import { applyCorrections } from "../src/normalize/corrections.js";
import {
  assessHookChecks,
  extractHookScriptPaths,
} from "../src/normalize/hookReferences.js";

function context(files: Record<string, string>): RepoContext {
  return {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => Object.keys(files),
    readText: async (path) => files[path] ?? null,
  };
}
function pipeline(script: string): string {
  return `pipelines:\n  default:\n    - step:\n        script:\n          - ${script}\n`;
}
function ciLead(check: string): Finding {
  return {
    id: check === "CI-02" ? "AIR-H1" : "AIR-M1",
    area: "ai-readiness",
    title: "CI lead",
    observation: "No CI tests found",
    severity: check === "CI-02" ? "High" : "Medium",
    status: "lead",
    evidence: [{ kind: "scanner", text: "No CI tests found" }],
    reproduce: "inspect CI",
    source: { scanner: "harness-score", check },
    remediation: "Inspect CI",
    contested: null,
  };
}

describe("accuracy review regressions", () => {
  it.each([
    "sh -c 'echo pytest'",
    'printf "%s" pytest',
    "false && pytest",
    "python -c \"print('pytest')\"",
  ])(
    "does not dismiss a missing-test lead for non-test shell text: %s",
    async (script) => {
      const repo = context({ "bitbucket-pipelines.yml": pipeline(script) });
      expect((await inspectCi(repo)).tests).not.toBe("present");
      expect(
        (await applyCorrections([ciLead("CI-02")], repo))[0]?.assessment
          ?.verdict,
      ).not.toBe("false-positive");
    },
  );

  it("detects a real test after a harmless echo in a block script", async () => {
    const report = await inspectCi(
      context({
        "bitbucket-pipelines.yml": pipeline(
          "|\n              echo starting\n              uv run pytest tests",
        ),
      }),
    );
    expect(report.tests).toBe("present");
  });

  it("keeps missing nested and nonstandard literal hook scripts actionable", async () => {
    for (const path of ["scripts/nested/gate.py", "tools/check.py"]) {
      const script = `python ${path} >/dev/null 2>&1`;
      expect(extractHookScriptPaths(script)).toEqual({
        paths: [path],
        complete: true,
      });
      const repo = context({
        ".claude/settings.json": JSON.stringify({
          hooks: {
            PreToolUse: [{ hooks: [{ type: "command", command: script }] }],
          },
        }),
      });
      const result = await assessHookChecks(
        [
          {
            id: "HKS-05",
            passed: false,
            title: "Missing hook script",
            evidence: `Hook command path(s) reference missing files: ${path}`,
            remediation: "Fix hook",
          },
        ],
        repo,
      );
      expect(result.get("HKS-05")?.verdict).toBe("supported");
    }
  });

  it.each([
    ["scripts/nested/gate.sh >/dev/null", ["scripts/nested/gate.sh"], true],
    [
      "python -u scripts/nested/gate.py >/dev/null",
      ["scripts/nested/gate.py"],
      true,
    ],
    ["python > scripts/output.py scripts/gate.py", ["scripts/gate.py"], true],
    ["python /external/gate.py >/dev/null", [], false],
    ["python ../gate.py >/dev/null", [], false],
    ["python -c 'print(1)' >/dev/null", [], false],
  ] as const)(
    "handles hook flags and redirection conservatively: %s",
    (script, paths, complete) => {
      expect(extractHookScriptPaths(script)).toEqual({ paths, complete });
    },
  );

  it("does not persist recognized credential patterns from discovered command text", async () => {
    const synthetic = `ghp_${"Q".repeat(36)}`;
    const repo = context({
      "pyproject.toml": '[project]\nname="fixture"\n',
      "bitbucket-pipelines.yml": pipeline(`uv run pytest --token ${synthetic}`),
    });
    const ci = await inspectCi(repo);
    const commands = await discoverCommands(repo);
    const drafts = await generateAgentFiles(repo, {
      version: "test",
      date: "2026-11-20",
    });
    const corrected = await applyCorrections([ciLead("CI-02")], repo);
    expect({
      ci: JSON.stringify(ci).includes(synthetic),
      commands: JSON.stringify(commands).includes(synthetic),
      drafts: [...drafts.values()].some((text) => text.includes(synthetic)),
      corrected: JSON.stringify(corrected).includes(synthetic),
    }).toEqual({ ci: false, commands: false, drafts: false, corrected: false });
  });

  it("discovers fenced shell commands and named setup tasks", async () => {
    const found = await discoverCommands(
      context({
        "pyproject.toml": '[project]\nname="fixture"\n',
        Makefile: "setup:\n\tuv sync\n",
        "README.md": "# Fixture\n\n```sh\nuv run pytest tests\n```\n",
      }),
    );
    expect(found).toContainEqual(
      expect.objectContaining({ command: "make setup", purpose: "setup" }),
    );
    expect(found).toContainEqual(
      expect.objectContaining({
        command: "uv run pytest tests",
        purpose: "test",
        source: { kind: "file", path: "README.md", line: 4 },
      }),
    );
  });

  it("does not label an entire suite as a single test or omit its required check", async () => {
    const repo = context({
      "pyproject.toml": '[project]\nname="fixture"\n',
      "bitbucket-pipelines.yml": pipeline("uv run pytest tests"),
    });
    expect(await discoverCommands(repo)).toContainEqual(
      expect.objectContaining({
        command: "uv run pytest tests",
        purpose: "test",
      }),
    );
    expect(
      (
        await generateAgentFiles(repo, { version: "test", date: "2026-11-20" })
      ).get("AGENTS.md"),
    ).toContain("## Before you finish");
  });

  it("dismisses a missing-CI claim when checked-in CI exists even if execution is unknown", async () => {
    const repo = context({
      ".github/workflows/ci.yml": "name: CI\non: push\njobs: {}\n",
    });
    expect(
      (await applyCorrections([ciLead("CI-01")], repo))[0]?.assessment?.verdict,
    ).toBe("false-positive");
    expect(
      (await applyCorrections([ciLead("CI-02")], repo))[0]?.assessment?.verdict,
    ).not.toBe("false-positive");
  });
});
