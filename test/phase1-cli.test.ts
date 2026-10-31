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
import { indexSchema } from "../src/findings/schema.js";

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
    ["add", "."],
    ["commit", "-qm", "fixture"],
  ]) {
    execFileSync("git", args, { cwd: target });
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
  if (temporary) await rm(temporary, { recursive: true, force: true });
  temporary = undefined;
});

describe("Phase 1 CLI", () => {
  it("writes findings, raw scanner JSON, notes, and verification outside the target", async () => {
    const target = await makeRepo();
    const output = join(dirname(target), "output");
    const before = await hashTree(target);
    const stdout: string[] = [];
    const code = await runCli(
      ["scan", target, "--out", output, "--format", "json,notes,verification"],
      { stdout: (text) => stdout.push(text), stderr: () => {} },
    );
    expect(code).toBe(0);
    expect((await readdir(output)).sort()).toEqual([
      "findings.json",
      "notes.txt",
      "raw",
      "verification.md",
    ]);
    const report = JSON.parse(
      await readFile(join(output, "findings.json"), "utf8"),
    );
    expect(report.repo.name).toBe("py-strong");
    expect(JSON.stringify(report)).not.toContain(temporary);
    expect(
      JSON.parse(await readFile(join(output, "raw/harness-score.json"), "utf8"))
        .root,
    ).toBe(".");
    expect(stdout.join("\n")).toContain("readyrepo scan");
    const explained: string[] = [];
    expect(
      await runCli(["explain", report.findings[0].id, "--out", output], {
        stdout: (text) => explained.push(text),
        stderr: () => {},
      }),
    ).toBe(0);
    expect(explained.join("\n")).toContain(report.findings[0].title);
    expect(await hashTree(target)).toBe(before);
  });

  it("reports deferred md output and uses the documented usage and target exit codes", async () => {
    const target = await makeRepo();
    const output = join(dirname(target), "md-output");
    const stderr: string[] = [];
    expect(
      await runCli(["scan", target, "--out", output, "--format", "md"], {
        stdout: () => {},
        stderr: (text) => stderr.push(text),
      }),
    ).toBe(0);
    expect(stderr.join("\n")).toContain("founder summary arrives in Phase 2");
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
        await readFile(join(output, "findings.json"), "utf8"),
      ).findings[0];
      expect(
        await runCli(["explain", finding.id, "--out", output], {
          stdout: () => {},
          stderr: () => {},
        }),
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
    const io = { stdout: () => {}, stderr: () => {} };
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
        "json,notes,verification",
      ],
      io,
    );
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
    expect(await readFile(join(output, "notes.txt"), "utf8")).toContain(
      "[ai-readiness:api]",
    );
    expect(await readFile(join(output, "verification.md"), "utf8")).toContain(
      "api ·",
    );

    const multiFindingJson = await readFile(
      join(output, "api/findings.json"),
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
          "json,notes,verification",
        ],
        io,
      ),
    ).toBe(0);
    expect(await readFile(join(singleOutput, "findings.json"), "utf8")).toBe(
      multiFindingJson,
    );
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
          "json,notes,verification",
          "--fail-on",
          "critical",
        ],
        { stdout: () => {}, stderr: () => {} },
      ),
    ).toBe(1);
    async function inspect(directory: string): Promise<void> {
      for (const name of await readdir(directory)) {
        const path = join(directory, name);
        if ((await stat(path)).isDirectory()) await inspect(path);
        else expect(await readFile(path, "utf8")).not.toContain(fake);
      }
    }
    await inspect(output);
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
  });
});
