import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { runCli } from "../src/cli.js";
import { parseReadyRepoConfig } from "../src/config.js";
import * as cross from "../src/cross/checks.js";

let output: string | undefined;
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  if (output) await rm(output, { recursive: true, force: true });
});

it.each([
  ["scan", ".", "--raw", "--fail-on", "high"],
  ["scan", ".", "--raw", "--format", "json"],
  ["scan", ".", "--raw", "--out", "unused"],
  ["agents", ".", "--via", "agent", "--write"],
  ["agents", ".", "--via", "agent", "--force"],
  ["docs", ".", "--via", "agent", "--decisions"],
  ["docs", ".", "--via", "agent", "--write"],
  ["plan", ".", "--via", "agent", "--yes"],
  ["plan", ".", "--via", "agent", "--provider", "openai"],
  ["docs", ".", "--via", "agent", "--model", "unused"],
])("rejects ignored options: %j", async (...args) => {
  const errors: string[] = [];
  expect(
    await runCli(args, { stdout: () => {}, stderr: (s) => errors.push(s) }),
  ).toBe(2);
  expect(errors.join("")).toMatch(/cannot be combined|not supported/);
});

it("rejects exclusions that would otherwise silently leave files scanned", () => {
  expect(() =>
    parseReadyRepoConfig("excludedPaths:\n  - generated/**\n"),
  ).toThrow(/excludedPaths/);
});

it.each(["agents", "docs", "plan"])(
  "previews %s API input without a credential or output writes",
  async (command) => {
    vi.stubEnv("OPENAI_API_KEY", "");
    output = await mkdtemp(join(tmpdir(), "readyrepo-preview-"));
    const destination = join(output, "new");
    const lines: string[] = [];
    const code = await runCli(
      [
        command,
        ".",
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "preview",
        "--dry-run",
        "--out",
        destination,
      ],
      { stdout: (s) => lines.push(s), stderr: (s) => lines.push(s) },
    );
    expect(code).toBe(0);
    expect(lines.join("")).toContain("Estimated input tokens");
    await expect(stat(destination)).rejects.toThrow();
  },
);

it("nests docs agent prompts under the repository name for an explicit output root", async () => {
  output = await mkdtemp(join(tmpdir(), "readyrepo-layout-"));
  expect(
    await runCli(["docs", ".", "--via", "agent", "--out", output], {
      stdout: () => {},
      stderr: () => {},
    }),
  ).toBe(0);
  expect(
    await readFile(
      join(output, "readyrepo/docs/onboarding/AGENT_PROMPT.md"),
      "utf8",
    ),
  ).toContain("ONBOARDING.md");
  await expect(stat(join(output, "docs"))).rejects.toThrow();
});

it.each([
  ["high", 1],
  ["critical", 0],
] as const)(
  "applies %s gating to cross-repository findings",
  async (threshold, expected) => {
    output = await mkdtemp(join(tmpdir(), "readyrepo-cross-gate-"));
    const targets = join(output, "targets.json");
    await writeFile(
      targets,
      JSON.stringify({
        targets: [
          { name: "api", path: process.cwd() },
          { name: "web", path: process.cwd() },
        ],
      }),
    );
    vi.spyOn(cross, "buildCrossRepoFindings").mockResolvedValue([
      {
        id: "AIX-H1",
        area: "ai-readiness",
        title: "Cross-repository gap",
        observation: "Gap",
        severity: "High",
        status: "lead",
        evidence: [{ kind: "file", repo: "api", path: "README.md", line: 1 }],
        reproduce: "Review README.md",
        source: { scanner: "readyrepo", check: "AIX-TEST" },
        remediation: "Review gap",
        contested: null,
        repos: ["api", "web"],
      },
    ]);
    const code = await runCli(
      [
        "scan",
        "--targets",
        targets,
        "--out",
        join(output, "reports"),
        "--fail-on",
        threshold,
      ],
      { stdout: () => {}, stderr: () => {} },
    );
    expect(code).toBe(expected);
  },
);

it.each([false, true])(
  "removes unselected scan formats while preserving unrelated files (aggregate: %s)",
  async (multi) => {
    output = await mkdtemp(join(tmpdir(), "readyrepo-stale-"));
    const reports = join(output, "reports");
    const targets = join(output, "targets.json");
    await writeFile(
      targets,
      JSON.stringify({ targets: [{ name: "readyrepo", path: process.cwd() }] }),
    );
    const scan = multi ? ["scan", "--targets", targets] : ["scan", "."];
    const io = { stdout: () => {}, stderr: () => {} };
    expect(
      await runCli(
        [...scan, "--out", reports, "--format", "json,md,notes,verification"],
        io,
      ),
    ).toBe(0);
    const repoOut = join(reports, "readyrepo/scan-output");
    await writeFile(join(repoOut, "review.md"), "Keep my review\n");
    if (multi)
      await writeFile(join(reports, "review.md"), "Keep aggregate review\n");
    expect(
      await runCli([...scan, "--out", reports, "--format", "md"], io),
    ).toBe(0);
    for (const file of ["findings.json", "notes.txt", "verification.md"])
      await expect(stat(join(repoOut, file))).rejects.toThrow();
    expect(await readFile(join(repoOut, "review.md"), "utf8")).toBe(
      "Keep my review\n",
    );
    expect(await readFile(join(repoOut, "summary.md"), "utf8")).toContain("#");
    expect(
      JSON.parse(
        await readFile(join(repoOut, "raw/harness-score.json"), "utf8"),
      ),
    ).toBeTruthy();
    if (multi) {
      for (const file of ["cross-repo.json", "notes.txt", "verification.md"])
        await expect(stat(join(reports, file))).rejects.toThrow();
      expect(await readFile(join(reports, "review.md"), "utf8")).toBe(
        "Keep aggregate review\n",
      );
      expect(
        JSON.parse(await readFile(join(reports, "index.json"), "utf8")),
      ).toHaveProperty("repos");
    }
    expect(
      await runCli([...scan, "--out", reports, "--format", "json"], io),
    ).toBe(0);
    await expect(stat(join(repoOut, "summary.md"))).rejects.toThrow();
    expect(
      JSON.parse(await readFile(join(repoOut, "findings.json"), "utf8")),
    ).toHaveProperty("findings");
    if (multi)
      await expect(stat(join(reports, "summary.md"))).rejects.toThrow();
  },
);

it("removes old aggregate reports when reusing their root for a single scan", async () => {
  output = await mkdtemp(join(tmpdir(), "readyrepo-mode-switch-"));
  const targets = join(output, "targets.json");
  const reports = join(output, "reports");
  await writeFile(
    targets,
    JSON.stringify({ targets: [{ name: "readyrepo", path: process.cwd() }] }),
  );
  const io = { stdout: () => {}, stderr: () => {} };
  expect(
    await runCli(
      [
        "scan",
        "--targets",
        targets,
        "--out",
        reports,
        "--format",
        "json,md,notes,verification",
      ],
      io,
    ),
  ).toBe(0);
  await writeFile(join(reports, "review.md"), "Keep review\n");
  expect(await runCli(["scan", ".", "--out", reports], io)).toBe(0);
  for (const file of [
    "index.json",
    "cross-repo.json",
    "summary.md",
    "notes.txt",
    "verification.md",
  ])
    await expect(stat(join(reports, file))).rejects.toThrow();
  expect(await readFile(join(reports, "review.md"), "utf8")).toBe(
    "Keep review\n",
  );
  expect(
    JSON.parse(
      await readFile(
        join(reports, "readyrepo/scan-output/findings.json"),
        "utf8",
      ),
    ),
  ).toHaveProperty("findings");
});
