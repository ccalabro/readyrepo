import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { ALL_CHECKS } from "harness-score";
import { afterEach, describe, expect, it, vi } from "vitest";
import { harnessScoreAdapter } from "../src/adapters/harness-score.js";
import { createRepoContext } from "../src/facts/repoContext.js";

const require = createRequire(import.meta.url);
const fixtureRoot = resolve("test/fixtures");

async function hashTree(root: string): Promise<string> {
  const hash = createHash("sha256");
  async function visit(dir: string): Promise<void> {
    for (const entry of (await readdir(dir)).sort()) {
      const path = join(dir, entry);
      const info = await stat(path);
      const name = relative(root, path).replaceAll("\\", "/");
      hash.update(name);
      if (info.isDirectory()) await visit(path);
      else hash.update(await readFile(path));
    }
  }
  await visit(root);
  return hash.digest("hex");
}

async function gitFixture(name: string): Promise<string> {
  const target = await mkdtemp(join(tmpdir(), "readyrepo-"));
  await cp(join(fixtureRoot, name), target, { recursive: true });
  execFileSync("git", ["init", "-q"], { cwd: target });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], {
    cwd: target,
  });
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: target });
  execFileSync("git", ["add", "."], { cwd: target });
  execFileSync("git", ["commit", "-qm", "fixture"], { cwd: target });
  return target;
}

describe("harness-score adapter", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns catalog check ids and strips the absolute repository root", async () => {
    const target = await gitFixture("ts-strong");
    try {
      const result = await harnessScoreAdapter.run(createRepoContext(target));
      const json = JSON.stringify(result);
      const checkIds = (result.checks as Array<{ id: string }>).map(
        (check) => check.id,
      );
      expect(checkIds).toEqual(ALL_CHECKS.map((check) => check.id));
      expect(json).not.toContain(target);
      expect(json).not.toMatch(
        /(?:^|[\s"=])\/(?:Users|home|private|tmp|var|opt|workspace)\/|[A-Z]:\\\\/,
      );
      expect((result as { root: string }).root).toBe(".");
    } finally {
      await rm(target, { recursive: true, force: true });
    }
  });

  it("does not access the network while scanning raw reports", async () => {
    const target = await gitFixture("py-strong");
    const restorers: Array<() => void> = [];
    const forbid = (moduleName: string, key: string) => {
      const module = require(moduleName) as Record<string, unknown>;
      const original = module[key];
      module[key] = () => {
        throw new Error(`Unexpected network call: ${moduleName}.${key}`);
      };
      restorers.push(() => {
        module[key] = original;
      });
    };
    vi.stubGlobal("fetch", () => {
      throw new Error("Unexpected network call: fetch");
    });
    for (const [moduleName, keys] of [
      ["node:http", ["request", "get"]],
      ["node:https", ["request", "get"]],
      ["node:net", ["connect", "createConnection"]],
      ["node:dns", ["lookup", "resolve", "resolve4", "resolve6"]],
      ["node:dns/promises", ["lookup", "resolve", "resolve4", "resolve6"]],
    ] as const) {
      for (const key of keys) forbid(moduleName, key);
    }
    try {
      await harnessScoreAdapter.run(createRepoContext(target));
      expect(true).toBe(true);
    } finally {
      for (const restore of restorers.reverse()) restore();
      vi.unstubAllGlobals();
      await rm(target, { recursive: true, force: true });
    }
  });

  it("leaves the scanned tree unchanged", async () => {
    const target = await gitFixture("ts-strong");
    try {
      const before = await hashTree(target);
      await harnessScoreAdapter.run(createRepoContext(target));
      expect(await hashTree(target)).toBe(before);
    } finally {
      await rm(target, { recursive: true, force: true });
    }
  });
});
