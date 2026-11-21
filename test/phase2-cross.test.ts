import { describe, expect, it } from "vitest";
import { buildCrossRepoFindings } from "../src/cross/checks.js";
import type { RepoContext } from "../src/facts/repoContext.js";
import type { Finding, FindingsDocument } from "../src/findings/schema.js";

function repo(
  name: string,
  files: Record<string, string>,
  findings: Finding[] = [],
  role?: string,
) {
  const context: RepoContext = {
    root: `/${name}`,
    git: async () => "",
    listFiles: async () => Object.keys(files).sort(),
    readText: async (path) => files[path] ?? null,
  };
  const document: FindingsDocument = {
    schemaVersion: "1.0",
    tool: { name: "readyrepo", version: "0.1.0", mappingVersion: "1" },
    scanners: [
      {
        id: "harness-score",
        version: "1.8.3",
        score: { earned: 1, max: 2, percent: 50 },
        level: "L1 Documented",
      },
    ],
    repo: { name, commit: "abc", shallow: false, dirty: false },
    generatedAt: "2026-10-31T00:00:00.000Z",
    findings,
    strengths: [],
    observations: [],
    notAssessed: [],
  };
  return { name, ...(role ? { role } : {}), context, document };
}

function issue(id: string, title = id): Finding {
  return {
    id: `AIR-M${id.at(-1)}`,
    area: "ai-readiness",
    title,
    observation: title,
    severity: "Medium",
    status: "lead",
    evidence: [
      {
        kind: "absence",
        command: "rg test package.json",
        result: "(no output)",
      },
    ],
    reproduce: "rg test package.json",
    days: { low: 1, high: 2 },
    source: { scanner: "harness-score", check: id },
    remediation: "Add a tool.",
    contested: null,
  };
}

describe("cross-repo findings", () => {
  it("detects mixed root agent instructions with evidence for present and missing repos", async () => {
    const findings = await buildCrossRepoFindings([
      repo("api", { "AGENTS.md": "# Rules\n" }),
      repo("web", { "README.md": "Web\n" }),
    ]);
    const item = findings.find((entry) => entry.source.check === "AIX-01");
    expect(item).toMatchObject({ severity: "Medium", repos: ["api", "web"] });
    expect(item?.evidence.map((entry) => entry.repo)).toEqual(["api", "web"]);
    expect(item?.evidence[1]?.kind).toBe("absence");
  });

  it("checks shared-library docs only when a role is supplied", async () => {
    const shared = repo(
      "shared",
      { "src/index.ts": "export {};\n" },
      [],
      "lib",
    );
    const withRole = await buildCrossRepoFindings([
      shared,
      repo("api", { "README.md": "API\n" }),
    ]);
    expect(withRole.some((entry) => entry.source.check === "AIX-03")).toBe(
      true,
    );
    const withoutRole = await buildCrossRepoFindings([
      repo("shared", { "src/index.ts": "export {};\n" }),
      repo("api", { "README.md": "API\n" }),
    ]);
    expect(withoutRole.some((entry) => entry.source.check === "AIX-03")).toBe(
      false,
    );
  });

  it("detects inconsistent verification from existing per-repo findings", async () => {
    const api = repo("api", {
      "AGENTS.md": "# API\n",
      "README.md": "See web\n",
    });
    api.document.strengths = ["SNS-01", "SNS-02", "SNS-03", "CI-02"].map(
      (check) => ({
        title: `${check} is configured`,
        evidence: [{ kind: "file", path: "README.md", line: 1 }],
        source: { scanner: "harness-score", check },
      }),
    );
    const findings = await buildCrossRepoFindings([
      api,
      repo("web", { "AGENTS.md": "# Web\n", "README.md": "See api\n" }, [
        issue("SNS-01"),
        issue("CI-02"),
      ]),
    ]);
    const item = findings.find((entry) => entry.source.check === "AIX-02");
    expect(item).toMatchObject({ severity: "Medium", repos: ["api", "web"] });
    expect(item?.evidence.every((entry) => entry.repo)).toBe(true);
  });

  it("ignores dismissed and not-applicable findings when deriving consistency", async () => {
    const dismissed = issue("CI-02");
    dismissed.assessment = {
      verdict: "false-positive",
      reason: "The checked-in pipeline runs tests.",
      evidence: [{ kind: "file", path: ".gitlab-ci.yml", line: 9 }],
    };
    const passing = repo("web", { "package.json": "{}" });
    passing.document.strengths.push({
      title: "CI tests are configured",
      evidence: [{ kind: "file", path: "package.json", line: 1 }],
      source: { scanner: "harness-score", check: "CI-02" },
    });
    const cross = await buildCrossRepoFindings([
      repo("api", { ".gitlab-ci.yml": "script: pnpm test\n" }, [dismissed]),
      passing,
    ]);
    expect(cross.some((finding) => finding.source.check === "AIX-02")).toBe(
      false,
    );
  });

  it("reports a missing relationship guide with exact repo-name queries", async () => {
    const findings = await buildCrossRepoFindings([
      repo("api", { "README.md": "API repository\n" }),
      repo("web", { "README.md": "Web repository\n" }),
    ]);
    const item = findings.find((entry) => entry.source.check === "AIX-04");
    expect(item?.evidence.map((entry) => entry.repo)).toEqual(["api", "web"]);
    expect(item?.evidence.every((entry) => entry.kind === "absence")).toBe(
      true,
    );
    const commands =
      item?.evidence.filter((entry) => entry.kind === "absence") ?? [];
    expect(
      commands.some((entry) => entry.command.includes("<other-repo-name>")),
    ).toBe(false);
    expect(commands[0]?.command).toContain("web");
    expect(commands[1]?.command).toContain("api");
  });

  it("compares one preferred pin per repository and cites every version in the drift", async () => {
    const findings = await buildCrossRepoFindings([
      repo("api", {
        ".nvmrc": "20\n",
        "package.json": JSON.stringify({ engines: { node: ">=18" } }),
      }),
      repo("web", {
        ".nvmrc": "22\n",
        "package.json": JSON.stringify({ engines: { node: ">=20" } }),
      }),
    ]);
    const item = findings.find((entry) => entry.source.check === "AIX-05");
    expect(item?.repos).toEqual(["api", "web"]);
    expect(item?.evidence.map((entry) => entry.repo)).toEqual(["api", "web"]);
    expect(item?.observation).toContain("api uses Node 20");
    expect(item?.observation).toContain("web uses Node 22");
  });
});
