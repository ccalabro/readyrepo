import { execFileSync } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../src/cli.js";

let temporary: string | undefined;
const goldenRoot = resolve("test/goldens");

async function initGit(root: string): Promise<void> {
  const env = {
    ...process.env,
    GIT_AUTHOR_DATE: "2020-01-01T00:00:00Z",
    GIT_COMMITTER_DATE: "2020-01-01T00:00:00Z",
  };
  for (const args of [
    ["init", "-q"],
    ["config", "user.email", "fixture@example.invalid"],
    ["config", "user.name", "Fixture"],
    ["add", "."],
    ["commit", "-qm", "fixture"],
  ])
    execFileSync("git", args, { cwd: root, env });
}

async function filesUnder(root: string, directory = root): Promise<string[]> {
  const result: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...(await filesUnder(root, path)));
    else result.push(path.slice(root.length + 1).replaceAll("\\", "/"));
  }
  return result.sort();
}

describe("Phase 1 output goldens", () => {
  afterEach(async () => {
    vi.useRealTimers();
    if (temporary)
      await rm(temporary, { recursive: true, force: true, maxRetries: 5 });
    temporary = undefined;
  });

  it("matches checked-in output snapshots for each fixture and multi-target scan", async () => {
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-golden-"));
    const fixtures = join(temporary, "fixtures");
    await cp(resolve("test/fixtures"), fixtures, { recursive: true });
    const secret = `ghp_${"Q".repeat(36)}`;
    await mkdir(join(fixtures, "planted-secrets"), { recursive: true });
    await writeFile(
      join(fixtures, "planted-secrets/AGENTS.md"),
      `# Agent\n\nExample: ${secret}\n`,
    );
    for (const name of [
      "empty",
      "js-minimal",
      "ts-strong",
      "py-strong",
      "agent-file-drift",
      "readme-casing",
      "planted-secrets",
      "multi-repo/shared",
    ]) {
      await initGit(join(fixtures, name));
    }
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-31T00:00:00.000Z"));
    const cases = [
      "empty",
      "js-minimal",
      "ts-strong",
      "py-strong",
      "agent-file-drift",
      "readme-casing",
      "planted-secrets",
    ];
    for (const name of cases) {
      const output = join(temporary, `out-${name}`);
      expect(
        await runCli(
          [
            "scan",
            join(fixtures, name),
            "--out",
            output,
            "--format",
            "json,md,notes,verification",
          ],
          { stdout: () => {}, stderr: () => {} },
        ),
      ).toBe(0);
      await compareOrUpdate(name, join(output, name, "scan-output"));
    }
    const multiOutput = join(temporary, "out-multi");
    expect(
      await runCli(
        [
          "scan",
          "--targets",
          join(fixtures, "multi-repo/targets.yaml"),
          "--out",
          multiOutput,
          "--format",
          "json,md,notes,verification",
        ],
        { stdout: () => {}, stderr: () => {} },
      ),
    ).toBe(4);
    await compareOrUpdate("multi-repo", multiOutput);
  }, 60_000);
});

async function compareOrUpdate(name: string, output: string): Promise<void> {
  const golden = join(goldenRoot, name);
  const files = (await filesUnder(output)).filter(
    (file) => !file.includes("/raw/") && !file.startsWith("raw/"),
  );
  if (process.env.UPDATE_GOLDEN === "1")
    await mkdir(golden, { recursive: true });
  for (const outputFile of files) {
    const file = outputFile.replace(/\/scan-output\//, "/");
    const actual = await readFile(join(output, outputFile), "utf8");
    const expectedPath = join(golden, file);
    if (process.env.UPDATE_GOLDEN === "1") {
      await mkdir(join(expectedPath, ".."), { recursive: true });
      await writeFile(expectedPath, actual);
    } else {
      expect(actual, `${name}/${file}`).toBe(
        await readFile(expectedPath, "utf8"),
      );
    }
  }
}
