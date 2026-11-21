import { describe, expect, it } from "vitest";
import { buildCrossRepoFindings } from "../src/cross/checks.js";
import {
  renderCrossRepoNotes,
  renderCrossRepoVerification,
} from "../src/cross/render.js";
import type { RepoContext } from "../src/facts/repoContext.js";
import type {
  FindingsDocument,
  IndexDocument,
} from "../src/findings/schema.js";
import { renderCombinedSummary } from "../src/render/combinedSummary.js";

const doc = (name: string): FindingsDocument => ({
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
  repo: { name, commit: "abcdef123456", shallow: false, dirty: false },
  generatedAt: "2026-10-31T00:00:00.000Z",
  findings: [],
  strengths: [],
  observations: [],
  notAssessed: ["Review culture"],
});
const context = (files: Record<string, string>): RepoContext => ({
  root: "/fixture",
  git: async () => "",
  listFiles: async () => Object.keys(files),
  readText: async (path) => files[path] ?? null,
});
const index: IndexDocument = {
  schemaVersion: "1.0",
  tool: { name: "readyrepo", version: "0.1.0", mappingVersion: "1" },
  company: "Example Co",
  generatedAt: "2026-10-31T00:00:00.000Z",
  repos: [
    {
      name: "api",
      role: "api",
      dir: "api",
      commit: "abcdef123456",
      shallow: false,
      dirty: false,
      scanners: doc("api").scanners,
      counts: { Critical: 0, High: 0, Medium: 0, Low: 0 },
      status: "ok",
    },
  ],
  crossRepo: { counts: { High: 0, Medium: 1, Low: 0 } },
  errors: [
    {
      name: "missing",
      path: "missing",
      code: "not-a-git-repo",
      message: "No .git directory found",
    },
  ],
};

describe("cross-repo renderers", () => {
  it("tags notes evidence with the repo and verification rows with repo and finding ID", async () => {
    const findings = await buildCrossRepoFindings([
      {
        name: "api",
        context: context({ "AGENTS.md": "# rules\n" }),
        document: doc("api"),
      },
      { name: "web", context: context({}), document: doc("web") },
    ]);
    const notes = renderCrossRepoNotes(findings);
    const verification = renderCrossRepoVerification(findings);
    expect(notes).toContain("[ai-readiness:cross-repo]");
    expect(notes).toContain("api: AGENTS.md:1");
    expect(notes).toContain("web: `rg");
    expect(verification).toContain("cross-repo · AIX-M1 (api)");
    expect(verification).toContain("cross-repo · AIX-M1 (web)");
  });

  it("renders a combined table with errors, company decisions and repo summary links", () => {
    const api = doc("api");
    api.findings.push({
      id: "AIR-M1",
      area: "ai-readiness",
      title: "CI verification is incomplete",
      observation: "No lint step was found.",
      severity: "Medium",
      status: "lead",
      evidence: [{ kind: "file", path: "package.json", line: 1 }],
      reproduce: "sed -n '1p' package.json",
      days: { low: 0.5, high: 2 },
      source: { scanner: "harness-score", check: "CI-03" },
      remediation: "Add CI lint checks.",
      contested: null,
    });
    const output = renderCombinedSummary(
      index,
      [{ name: "api", role: "api", document: api }],
      [],
    );
    expect(output).toContain("# Ready for coding agents");
    expect(output).toContain("| missing | — | — |");
    expect(output).toContain("Three decisions");
    expect(output).toContain("(api/summary.md)");
    expect(output).toContain("Targets not scanned");
    expect(output).toContain("## Suggested work order");
    expect(output).not.toContain("30/60/90");
  });

  it("groups CI work within each repository and keeps quick wins visible", () => {
    const api = doc("api");
    const web = doc("web");
    const makeCiFinding = (id: string, check: string) => ({
      id,
      area: "ai-readiness" as const,
      title: id,
      observation: `Observation ${id}`,
      severity: "Medium" as const,
      status: "lead" as const,
      evidence: [{ kind: "file" as const, path: "README.md", line: 1 }],
      reproduce: "cat README.md",
      days: { low: 0.5, high: 2 },
      source: { scanner: "harness-score", check },
      remediation: "Add CI",
      contested: null,
      assessment: {
        verdict: "supported" as const,
        reason: "The scoped repository inventory confirms the missing check.",
        evidence: [{ kind: "file" as const, path: "README.md", line: 1 }],
      },
    });
    api.findings.push(makeCiFinding("API-CI-01", "CI-01"));
    api.findings.push(makeCiFinding("API-CI-02", "CI-02"));
    web.findings.push(makeCiFinding("WEB-CI-01", "CI-01"));
    web.findings.push({
      ...makeCiFinding("WEB-QUICK", "CTX-01"),
      assessment: {
        verdict: "supported" as const,
        reason: "The scoped repository inventory confirms the finding.",
        evidence: [{ kind: "file" as const, path: "README.md", line: 1 }],
      },
      days: { low: 0, high: 0.5 },
    });

    const apiIndexEntry = index.repos[0];
    if (!apiIndexEntry) throw new Error("fixture api repo is missing");
    const output = renderCombinedSummary(
      {
        ...index,
        repos: index.repos.concat({ ...apiIndexEntry, name: "web" }),
      },
      [
        { name: "api", document: api },
        { name: "web", document: web },
      ],
      [],
    );
    expect(output.match(/Set up CI pipeline checks/g)).toHaveLength(2);
    expect(output).toContain("API-CI-01");
    expect(output).toContain("API-CI-02");
    expect(output).toContain("WEB-CI-01");
    expect(output.split("## Quick wins")[1]).toContain("WEB-QUICK");
  });
});
