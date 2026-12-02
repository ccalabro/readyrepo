import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../src/cli.js";
import {
  crossRepoDocumentSchema,
  indexSchema,
} from "../src/findings/schema.js";
import { parseTargetsFile } from "../src/targets.js";

const require = createRequire(import.meta.url);
const fixture = resolve("test/fixtures/py-strong");
let temporary: string | undefined;

async function makeRepo(): Promise<string> {
  temporary = await mkdtemp(join(tmpdir(), "readyrepo-cli-"));
  const target = join(temporary, "py-strong");
  await cp(fixture, target, { recursive: true });
  for (const args of [
    ["init", "-q"],
    ["config", "user.email", "fixture@example.invalid"],
    ["config", "user.name", "Fixture"],
    ["add", "."],
    ["commit", "-qm", "fixture"],
  ]) {
    execFileSync("git", args, { cwd: target });
  }
  return target;
}

async function initGit(target: string): Promise<void> {
  for (const args of [
    ["init", "-q"],
    ["config", "user.email", "fixture@example.invalid"],
    ["config", "user.name", "Fixture"],
    // Windows runners default to autocrlf and warn once per added file.
    ["config", "core.autocrlf", "false"],
    ["config", "core.fsmonitor", "false"],
    ["add", "."],
    ["commit", "-qm", "fixture"],
  ]) {
    execFileSync("git", args, {
      cwd: target,
      stdio: ["ignore", "pipe", "pipe"],
    });
  }
}

async function hashTree(root: string): Promise<string> {
  const hash = createHash("sha256");
  async function visit(directory: string): Promise<void> {
    for (const name of (await readdir(directory)).sort()) {
      const path = join(directory, name);
      const info = await stat(path);
      hash.update(name);
      if (info.isDirectory()) await visit(path);
      else hash.update(await readFile(path));
    }
  }
  await visit(root);
  return hash.digest("hex");
}

afterEach(async () => {
  vi.useRealTimers();
  if (temporary)
    await rm(temporary, { recursive: true, force: true, maxRetries: 5 });
  temporary = undefined;
});

describe("Phase 1 CLI", () => {
  it("shows matching parseable JSON and YAML targets in help and CLI.md", async () => {
    const help: string[] = [];
    expect(
      await runCli(["scan", "--help"], {
        stdout: (text) => help.push(text),
        stderr: () => {},
      }),
    ).toBe(0);
    const helpText = help.join("");
    const reference = await readFile(resolve("CLI.md"), "utf8");
    const jsonLabel = "JSON example (targets.json):";
    const yamlLabel = "YAML example (targets.yml):";
    const pathLabel = "Path behavior:";
    const labelsPresent = [helpText, reference].every(
      (text) =>
        text.includes(jsonLabel) &&
        text.includes(yamlLabel) &&
        text.includes(pathLabel),
    );
    expect(labelsPresent).toBe(true);
    if (!labelsPresent) return;
    const exactCommitNote = "The scanner compares the supplied commit exactly.";
    expect(helpText).toContain(exactCommitNote);
    expect(reference).toContain(exactCommitNote);

    const between = (text: string, start: string, end: string): string => {
      const startIndex = text.indexOf(start) + start.length;
      const endIndex = text.indexOf(end, startIndex);
      return text.slice(startIndex, endIndex).trim();
    };
    const fencedBlock = (text: string, label: string, language: string) => {
      const labelIndex = text.indexOf(label) + label.length;
      const fenceStart = text.indexOf(`\`\`\`${language}`, labelIndex);
      const contentStart = text.indexOf("\n", fenceStart) + 1;
      const fenceEnd = text.indexOf("```", contentStart);
      return text.slice(contentStart, fenceEnd).trim();
    };
    const helpJson = between(helpText, jsonLabel, yamlLabel);
    const helpYaml = between(helpText, yamlLabel, pathLabel);
    const docsJson = fencedBlock(reference, jsonLabel, "json");
    const docsYaml = fencedBlock(reference, yamlLabel, "yaml");
    expect(helpJson).toBe(docsJson);
    expect(helpYaml).toBe(docsYaml);
    expect(docsJson).not.toBe("");
    expect(docsYaml).not.toBe("");
    if (!docsJson || !docsYaml) return;

    temporary = await mkdtemp(join(tmpdir(), "readyrepo-target-examples-"));
    const samples = [
      ["help-targets.json", helpJson],
      ["docs-targets.json", docsJson],
      ["help-targets.yml", helpYaml],
      ["docs-targets.yml", docsYaml],
    ] as const;
    await Promise.all(
      samples.map(([file, contents]) =>
        writeFile(join(temporary as string, file), contents),
      ),
    );
    const selections = await Promise.all(
      samples.map(([file]) =>
        parseTargetsFile(join(temporary as string, file)),
      ),
    );
    const [
      helpJsonSelection,
      docsJsonSelection,
      helpYamlSelection,
      docsYamlSelection,
    ] = selections;
    const expected = {
      company: "acme",
      multi: true,
      targets: [
        {
          name: "api",
          path: resolve(temporary, "../repos/acme-api"),
          role: "api",
          commit: "0123456789abcdef0123456789abcdef01234567",
        },
        {
          name: "web",
          path: resolve(temporary, "../repos/acme-web"),
          role: "web",
        },
      ],
    };
    expect(helpJsonSelection).toEqual(expected);
    expect(docsJsonSelection).toEqual(expected);
    expect(helpYamlSelection).toEqual(expected);
    expect(docsYamlSelection).toEqual(expected);
  });

  it("writes findings, raw scanner JSON, notes, and verification outside the target", async () => {
    const target = await makeRepo();
    const output = join(dirname(target), "output");
    const scanOutput = join(output, "py-strong", "scan-output");
    const before = await hashTree(target);
    const stdout: string[] = [];
    const code = await runCli(
      ["scan", target, "--out", output, "--format", "json,notes,verification"],
      { stdout: (text) => stdout.push(text), stderr: () => {} },
    );
    expect(code).toBe(0);
    expect((await readdir(scanOutput)).sort()).toEqual([
      "findings.json",
      "notes.txt",
      "raw",
      "verification.md",
    ]);
    const report = JSON.parse(
      await readFile(join(scanOutput, "findings.json"), "utf8"),
    );
    expect(report.repo.name).toBe("py-strong");
    expect(JSON.stringify(report)).not.toContain(temporary);
    expect(
      JSON.parse(
        await readFile(join(scanOutput, "raw/harness-score.json"), "utf8"),
      ).root,
    ).toBe(".");
    expect(stdout.join("\n")).toContain("readyrepo scan");
    for (const file of [
      "findings.json",
      "notes.txt",
      "verification.md",
      "raw/harness-score.json",
    ])
      expect(stdout.join("")).toContain(join(scanOutput, file));
    expect(stdout.join("")).toContain("Next: open");
    expect(stdout.join("")).not.toContain(join(scanOutput, "summary.md"));
    const explained: string[] = [];
    expect(
      await runCli(["explain", report.findings[0].id, "--out", scanOutput], {
        stdout: (text) => explained.push(text),
        stderr: () => {},
      }),
    ).toBe(0);
    expect(explained.join("\n")).toContain(report.findings[0].title);
    const legacyFinding = report.findings[0];
    if (!legacyFinding) throw new Error("Scan fixture must include a finding.");
    await writeFile(
      join(scanOutput, "findings.json"),
      JSON.stringify({
        ...report,
        schemaVersion: "1.0",
        findings: [
          {
            ...legacyFinding,
            assessment: {
              verdict: "false-positive",
              reason:
                "Recorded CI evidence confirms the original lead was rejected.",
              evidence: [
                { kind: "file", path: ".github/workflows/ci.yml", line: 4 },
              ],
            },
          },
          ...report.findings.slice(1),
        ],
      }),
    );
    const legacyExplain: string[] = [];
    expect(
      await runCli(["explain", legacyFinding.id, "--out", scanOutput], {
        stdout: (text) => legacyExplain.push(text),
        stderr: () => {},
      }),
    ).toBe(0);
    expect(legacyExplain.join("\n")).toContain("Assessment: false-positive");
    expect(legacyExplain.join("\n")).toContain("Recorded CI evidence");
    expect(legacyExplain.join("\n")).toContain(".github/workflows/ci.yml");
    expect(await hashTree(target)).toBe(before);
  });

  it("reports deferred md output and uses the documented usage and target exit codes", async () => {
    const target = await makeRepo();
    const output = join(dirname(target), "md-output");
    const scanOutput = join(output, "py-strong", "scan-output");
    const stderr: string[] = [];
    expect(
      await runCli(["scan", target, "--out", output, "--format", "md"], {
        stdout: () => {},
        stderr: (text) => stderr.push(text),
      }),
    ).toBe(0);
    expect(stderr.join("\n")).toBe("");
    expect(await readdir(scanOutput)).toContain("summary.md");
    const missing = join(dirname(target), "not-a-repo");
    await mkdir(missing);
    expect(
      await runCli(["scan", target, "--targets", "targets.yaml"], {
        stdout: () => {},
        stderr: () => {},
      }),
    ).toBe(2);
    expect(
      await runCli(["scan", missing], { stdout: () => {}, stderr: () => {} }),
    ).toBe(3);
  });

  it("opens the raw report when an explicit empty format selection writes no human report", async () => {
    const target = await makeRepo();
    const output = join(dirname(target), "raw-only-output");
    const stdout: string[] = [];
    const code = await runCli(
      ["scan", target, "--format", "", "--out", output],
      {
        stdout: (text) => stdout.push(text),
        stderr: () => {},
      },
    );
    expect(code).toBe(0);
    const directory = join(output, "py-strong", "scan-output");
    expect(await readdir(directory)).toEqual(["raw"]);
    expect(stdout.join("")).toContain(
      `Next: open ${join(directory, "raw/harness-score.json")}.`,
    );
    expect(stdout.join("")).not.toContain(join(directory, "notes.txt"));
  });

  it("writes no-LLM agent files to the output and protects target files until forced", async () => {
    const target = await makeRepo();
    const before = await hashTree(target);
    const output = join(dirname(target), "agent-output");
    const ioText: string[] = [];
    const io = {
      stdout: (text: string) => ioText.push(text),
      stderr: () => {},
    };
    expect(
      await runCli(["agents", target, "--no-llm", "--out", output], io),
    ).toBe(0);
    const agentsOutput = join(output, "py-strong", "agents");
    expect(await readdir(agentsOutput)).toEqual(["AGENTS.md", "CLAUDE.md"]);
    expect(ioText.join("")).toContain(join(agentsOutput, "AGENTS.md"));
    expect(ioText.join("")).toContain(join(agentsOutput, "CLAUDE.md"));
    expect(ioText.join("")).toContain("Next: review");
    expect(await hashTree(target)).toBe(before);
    expect(
      await runCli(
        ["agents", target, "--no-llm", "--out", output, "--write"],
        io,
      ),
    ).toBe(2);
    expect(await hashTree(target)).toBe(before);
    expect(
      await runCli(
        ["agents", target, "--no-llm", "--out", output, "--write", "--force"],
        io,
      ),
    ).toBe(0);
    expect(ioText.join("\n")).toContain("--- a/AGENTS.md");
    expect(await hashTree(target)).not.toBe(before);
  });

  it("uses readyrepo.config.yaml defaults and returns usage error for invalid config", async () => {
    const target = await makeRepo();
    const cwd = dirname(target);
    await writeFile(join(cwd, "readyrepo.config.yaml"), "outputDir: reports\n");
    expect(
      await runCli(
        ["scan", target, "--format", "json"],
        { stdout: () => {}, stderr: () => {} },
        cwd,
      ),
    ).toBe(0);
    expect(
      await readdir(join(cwd, "reports", "py-strong", "scan-output")),
    ).toContain("findings.json");
    await writeFile(
      join(cwd, "readyrepo.config.yaml"),
      "severityOverrides:\n  CI-03: Urgent\n",
    );
    expect(
      await runCli(
        ["scan", target],
        { stdout: () => {}, stderr: () => {} },
        cwd,
      ),
    ).toBe(2);
  });

  it("rejects unsupported fail-on severities as usage errors", async () => {
    const target = await makeRepo();
    expect(
      await runCli(["scan", target, "--fail-on", "urgent"], {
        stdout: () => {},
        stderr: () => {},
      }),
    ).toBe(2);
  });

  it("does not access the network during scan --raw", async () => {
    const target = await makeRepo();
    const before = await hashTree(target);
    const restorers: Array<() => void> = [];
    const forbid = (moduleName: string, key: string) => {
      const module = require(moduleName) as Record<string, unknown>;
      const original = module[key];
      module[key] = () => {
        throw new Error(`Unexpected network access: ${moduleName}.${key}`);
      };
      restorers.push(() => {
        module[key] = original;
      });
    };
    const oldFetch = globalThis.fetch;
    globalThis.fetch = (() => {
      throw new Error("Unexpected network access: fetch");
    }) as typeof fetch;
    for (const [name, keys] of [
      ["node:http", ["request", "get"]],
      ["node:https", ["request", "get"]],
      ["node:net", ["connect", "createConnection"]],
      ["node:dns", ["lookup", "resolve", "resolve4", "resolve6"]],
      ["node:dns/promises", ["lookup", "resolve", "resolve4", "resolve6"]],
    ] as const) {
      for (const key of keys) forbid(name, key);
    }
    try {
      const stdout: string[] = [];
      expect(
        await runCli(["scan", target, "--raw"], {
          stdout: (text) => stdout.push(text),
          stderr: () => {},
        }),
      ).toBe(0);
      expect(JSON.parse(stdout.join(""))).toHaveProperty("checks");
      const output = join(dirname(target), "no-network-output");
      expect(
        await runCli(
          [
            "scan",
            target,
            "--out",
            output,
            "--format",
            "json,notes,verification",
          ],
          {
            stdout: () => {},
            stderr: () => {},
          },
        ),
      ).toBe(0);
      const finding = JSON.parse(
        await readFile(
          join(output, "py-strong", "scan-output", "findings.json"),
          "utf8",
        ),
      ).findings[0];
      expect(
        await runCli(
          [
            "explain",
            finding.id,
            "--out",
            join(output, "py-strong", "scan-output"),
          ],
          {
            stdout: () => {},
            stderr: () => {},
          },
        ),
      ).toBe(0);
      expect(
        await runCli(
          [
            "agents",
            target,
            "--no-llm",
            "--out",
            join(dirname(target), "agents-no-network"),
          ],
          { stdout: () => {}, stderr: () => {} },
        ),
      ).toBe(0);
      expect(await hashTree(target)).toBe(before);
    } finally {
      for (const restore of restorers.reverse()) restore();
      globalThis.fetch = oldFetch;
    }
  });

  it("continues after a multi-target failure and validates index.json", async () => {
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-multi-"));
    const fixtures = join(temporary, "fixtures");
    await cp(resolve("test/fixtures"), fixtures, { recursive: true });
    for (const target of ["py-strong", "js-minimal", "multi-repo/shared"]) {
      await initGit(join(fixtures, target));
    }
    const targets = join(fixtures, "multi-repo/targets.yaml");
    const output = join(temporary, "output");
    const messages: string[] = [];
    const io = {
      stdout: (text: string) => messages.push(text),
      stderr: () => {},
    };
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-31T00:00:00.000Z"));
    const code = await runCli(
      [
        "scan",
        "--targets",
        targets,
        "--out",
        output,
        "--format",
        "json,md,notes,verification",
      ],
      io,
    );
    const printedPaths = messages
      .join("")
      .split("\n")
      .filter((line) => line.startsWith(`- ${output}`))
      .map((line) => line.slice(2));
    expect(printedPaths).toContain(join(output, "index.json"));
    expect(printedPaths.length).toBeGreaterThan(1);
    for (const path of printedPaths)
      expect((await stat(path)).isFile()).toBe(true);
    expect(code).toBe(4);
    const index = indexSchema.parse(
      JSON.parse(await readFile(join(output, "index.json"), "utf8")),
    );
    expect(index.repos.map((repo) => repo.name)).toEqual([
      "api",
      "web",
      "shared",
    ]);
    expect(index.errors).toEqual([
      expect.objectContaining({ name: "broken", code: "not-a-git-repo" }),
    ]);
    const cross = crossRepoDocumentSchema.parse(
      JSON.parse(await readFile(join(output, "cross-repo.json"), "utf8")),
    );
    for (const check of ["AIX-01", "AIX-02", "AIX-03"]) {
      const finding = cross.findings.find(
        (item) => item.source.check === check,
      );
      expect(finding, `${check} is present`).toBeDefined();
      for (const repo of finding?.repos ?? []) {
        expect(finding?.evidence.some((item) => item.repo === repo)).toBe(true);
      }
    }
    const combined = await readFile(join(output, "summary.md"), "utf8");
    expect(combined).toContain("| broken | — | — | Not scanned |");
    expect(combined).toContain("## Targets not scanned");
    expect(combined).toContain("cross-repo · AIX-");
    expect(combined).toContain("api · AIR-");
    expect(await readFile(join(output, "notes.txt"), "utf8")).toContain(
      "[ai-readiness:api]",
    );
    expect(await readFile(join(output, "verification.md"), "utf8")).toContain(
      "api ·",
    );

    const multiFindingJson = await readFile(
      join(output, "api/scan-output/findings.json"),
      "utf8",
    );
    const singleOutput = join(temporary, "single");
    expect(
      await runCli(
        [
          "scan",
          join(fixtures, "py-strong"),
          "--out",
          singleOutput,
          "--format",
          "json,md,notes,verification",
        ],
        io,
      ),
    ).toBe(0);
    expect(
      await readFile(
        join(singleOutput, "py-strong", "scan-output", "findings.json"),
        "utf8",
      ),
    ).toBe(multiFindingJson);
    vi.useRealTimers();
  });

  it("does not put a planted credential value in any output file", async () => {
    const target = await makeRepo();
    const fake = `ghp_${"Z".repeat(36)}`;
    await writeFile(
      join(target, "AGENTS.md"),
      `# Instructions\n\nCredential example: ${fake}\n`,
    );
    execFileSync("git", ["add", "AGENTS.md"], { cwd: target });
    execFileSync("git", ["commit", "-qm", "add fixture instructions"], {
      cwd: target,
    });
    const output = join(dirname(target), "safe-output");
    expect(
      await runCli(
        [
          "scan",
          target,
          "--out",
          output,
          "--format",
          "json,md,notes,verification",
          "--fail-on",
          "critical",
        ],
        { stdout: () => {}, stderr: () => {} },
      ),
    ).toBe(1);
    const highOutput = join(dirname(target), "safe-output-high");
    expect(
      await runCli(["scan", target, "--out", highOutput, "--fail-on", "high"], {
        stdout: () => {},
        stderr: () => {},
      }),
    ).toBe(1);
    const agentOutput = join(dirname(target), "safe-agents");
    expect(
      await runCli(["agents", target, "--no-llm", "--out", agentOutput], {
        stdout: () => {},
        stderr: () => {},
      }),
    ).toBe(0);
    async function inspect(directory: string): Promise<void> {
      for (const name of await readdir(directory)) {
        const path = join(directory, name);
        if ((await stat(path)).isDirectory()) await inspect(path);
        else expect(await readFile(path, "utf8")).not.toContain(fake);
      }
    }
    await inspect(output);
    await inspect(highOutput);
    await inspect(join(agentOutput, "py-strong", "agents"));
  });

  it("scans a generated 5,000-file repository in under ten seconds", async () => {
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-5k-"));
    const target = join(temporary, "repo");
    await mkdir(target, { recursive: true });
    await Promise.all(
      Array.from({ length: 5000 }, (_, index) =>
        writeFile(
          join(target, `file-${String(index).padStart(4, "0")}.txt`),
          `Fixture ${index}\n`,
        ),
      ),
    );
    await initGit(target);
    const start = performance.now();
    expect(
      await runCli(
        [
          "scan",
          target,
          "--out",
          join(temporary, "output"),
          "--format",
          "json",
        ],
        {
          stdout: () => {},
          stderr: () => {},
        },
      ),
    ).toBe(0);
    expect(performance.now() - start).toBeLessThan(10_000);
    // The limit above covers the scan only. Committing 5,000 files on a
    // Windows runner takes about a minute and has exceeded 60 seconds.
  }, 180_000);
});
