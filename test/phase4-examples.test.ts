import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { findingsSchema, indexSchema } from "../src/findings/schema.js";

const root = resolve("examples");
const expectedExamples = [
  "express",
  "fastapi",
  "full-stack-fastapi-template",
  "hono",
  "saleor-multi",
];

async function filesUnder(path: string): Promise<string[]> {
  const entries = await readdir(path, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const child = join(path, entry.name);
      return entry.isDirectory() ? filesUnder(child) : [child];
    }),
  );
  return nested.flat();
}

describe("Phase 4 example artifacts", () => {
  it("includes the five showcase examples", async () => {
    await expect(readdir(root)).resolves.toEqual(
      expect.arrayContaining(expectedExamples),
    );
  });

  it("records a full commit and tool versions for every example", async () => {
    for (const example of expectedExamples) {
      const readme = await readFile(join(root, example, "README.md"), "utf8");
      expect(readme, example).toMatch(/Commit: `?[0-9a-f]{40}`?/i);
      expect(readme, example).toMatch(/readyrepo version: `?\d+\.\d+\.\d+`?/i);
      expect(readme, example).toMatch(
        /harness-score version: `?\d+\.\d+\.\d+`?/i,
      );
      expect(readme, example).toMatch(/License(?:\s*\|\s*[^\n]+|: .+)/i);
      if (example === "saleor-multi") {
        expect(readme).toContain("9dc500a81983ab0d5718c79ba7d7c84caf08acf1");
        expect(readme).toContain("dfbf13948fa0f71094555fcbbbe4ceccf9ce4eff");
      }
    }
  });

  it("validates every findings and index document with the source schemas", async () => {
    for (const file of await filesUnder(root)) {
      const name = relative(root, file);
      if (!name.endsWith(".json")) continue;
      const json = JSON.parse(await readFile(file, "utf8")) as unknown;
      if (name.endsWith("findings.json")) findingsSchema.parse(json);
      if (name.endsWith("index.json")) indexSchema.parse(json);
      if (name.endsWith("cross-repo.json"))
        expect(json).toHaveProperty("findings");
    }
  });

  it("maps every summary claim to a finding and verification row", async () => {
    for (const example of expectedExamples) {
      const directory = join(root, example);
      const summary = await readFile(join(directory, "summary.md"), "utf8");
      const verification = await readFile(
        join(directory, "verification.md"),
        "utf8",
      );
      const findingFiles = (await filesUnder(directory)).filter((path) =>
        path.endsWith("findings.json"),
      );
      const findingIds = new Set<string>();
      for (const file of findingFiles) {
        const parsed = findingsSchema.parse(
          JSON.parse(await readFile(file, "utf8")),
        );
        for (const finding of parsed.findings) findingIds.add(finding.id);
      }
      const crossRepoFile = join(directory, "cross-repo.json");
      try {
        if ((await stat(crossRepoFile)).isFile()) {
          const crossRepo = JSON.parse(
            await readFile(crossRepoFile, "utf8"),
          ) as {
            findings: { id: string }[];
          };
          for (const finding of crossRepo.findings) findingIds.add(finding.id);
        }
      } catch {
        // Single-repository examples do not contain cross-repo findings.
      }
      const claimedIds = summary.match(/\b(?:AIR|AIX)-[CHML]\d+\b/g) ?? [];
      for (const id of new Set(claimedIds)) {
        expect(findingIds, `${example} summary claim ${id}`).toContain(id);
        expect(verification, `${example} verification row ${id}`).toContain(id);
      }
    }
  });

  it("keeps examples neutral and excludes credentials and private workflow names", async () => {
    for (const file of await filesUnder(root)) {
      const content = await readFile(file, "utf8");
      const name = relative(root, file);
      if (name.endsWith("README.md")) {
        expect(
          content.replace(/Built by Cristian Calabro[^\n]*/g, ""),
        ).not.toMatch(/Cristian Calabro|ccalabro\.dev/i);
      } else {
        expect(content).not.toMatch(/Cristian Calabro|ccalabro\.dev/i);
      }
      expect(name).not.toMatch(/private[_-]?playbook|private[_-]?notes/i);
      expect(content).not.toMatch(/sk_live_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}/);
    }
  });
});
