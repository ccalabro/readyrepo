import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseTargetsFile, resolvePathTargets } from "../src/targets.js";

let temporary: string | undefined;
afterEach(async () => {
  if (temporary) await rm(temporary, { recursive: true, force: true });
  temporary = undefined;
});

describe("multi-target input", () => {
  it("loads YAML targets relative to the targets file", async () => {
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-targets-"));
    await writeFile(
      join(temporary, "targets.yaml"),
      [
        "company: demo",
        "targets:",
        "  - name: api",
        "    path: ./api",
        "    role: api",
        "    commit: abc123",
      ].join("\n"),
    );
    const selection = await parseTargetsFile(join(temporary, "targets.yaml"));
    expect(selection.company).toBe("demo");
    expect(selection.targets[0]).toMatchObject({
      name: "api",
      path: join(temporary, "api"),
      role: "api",
      commit: "abc123",
    });
  });

  it("rejects reserved, invalid, and duplicate names", async () => {
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-targets-"));
    const file = join(temporary, "targets.json");
    await writeFile(
      file,
      JSON.stringify({
        targets: [
          { name: "api", path: "./one" },
          { name: "api", path: "./two" },
        ],
      }),
    );
    await expect(parseTargetsFile(file)).rejects.toThrow(/unique/i);
    await writeFile(
      file,
      JSON.stringify({ targets: [{ name: "cross-repo", path: "./one" }] }),
    );
    await expect(parseTargetsFile(file)).rejects.toThrow(/reserved/i);
    await writeFile(
      file,
      JSON.stringify({ targets: [{ name: "Bad Name", path: "./one" }] }),
    );
    await expect(parseTargetsFile(file)).rejects.toThrow(/name/i);
  });

  it("rejects duplicate path basenames and mixing paths with --targets", () => {
    expect(() =>
      resolvePathTargets(["./one/api", "./two/api"], "/work"),
    ).toThrow(/unique/i);
    expect(() =>
      resolvePathTargets(["./api"], "/work", "targets.yaml"),
    ).toThrow(/cannot be mixed/i);
  });
});
