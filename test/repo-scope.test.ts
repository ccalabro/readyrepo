import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { createRepoContext } from "../src/facts/repoContext.js";

let roots: string[] = [];
async function fixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "readyrepo-scope-"));
  roots.push(root);
  return root;
}
afterEach(async () => {
  await Promise.all(
    roots.map((root) => rm(root, { recursive: true, force: true })),
  );
  roots = [];
});

it("uses one inventory for traversal and direct reads across generated and checkout boundaries", async () => {
  const root = await fixture();
  const outside = await fixture();
  const put = async (path: string, content = "safe") => {
    const target = join(root, path);
    await mkdir(join(target, ".."), { recursive: true });
    await writeFile(target, content);
  };
  await put("README.md");
  await put("AGENTS.md");
  await put("src/main.ts");
  await put("service/src/app.py");
  await put("service/tests/test_app.py");
  await put(".next/cache/data");
  await put("node_modules/pkg/index.js");
  await put("dist/index.js");
  await put(".venv/bin/python");
  await put(".claude/worktrees/copy/secret.ts");
  await put("nested-dir/.git/config");
  await put("nested-file/.git", "gitdir: elsewhere");
  await put("worktrees/source.ts");
  await put("worktrees/checkout/.git", "gitdir: elsewhere");
  await put("worktrees/checkout/src/hidden.ts");
  await writeFile(join(outside, "external.ts"), "external");
  await symlink(outside, join(root, "external-link"), "dir");

  const context = createRepoContext(root);
  const files = await context.listFiles();
  expect(files).toEqual(
    expect.arrayContaining([
      "README.md",
      "AGENTS.md",
      "src/main.ts",
      "service/src/app.py",
      "service/tests/test_app.py",
      "worktrees/source.ts",
    ]),
  );
  expect(
    files.some((path) =>
      /(?:\.next|node_modules|dist|\.venv|\.claude\/worktrees|nested-dir|nested-file|worktrees\/checkout|external-link)/.test(
        path,
      ),
    ),
  ).toBe(false);
  const dirs = (await context.listDirectories?.()) ?? [];
  expect(dirs).toContain(".claude/worktrees");
  expect(dirs).toContain("nested-dir");
  expect(dirs).toContain("worktrees/checkout");
  expect(dirs).not.toContain("nested-dir/src");
  expect(await context.readText("nested-dir/.git/config")).toBeNull();
  expect(await context.readText("worktrees/checkout/src/hidden.ts")).toBeNull();
  expect(await context.readText("external-link/external.ts")).toBeNull();
  expect(await context.readText("external-link/../README.md")).toBeNull();
  expect(await context.readText("README.md")).toBe("safe");
});

it("shares the generated path policy and preserves maintained similarly named directories", async () => {
  const root = await fixture();
  for (const dir of [
    ".next/cache",
    ".nuxt",
    ".output",
    ".svelte-kit",
    ".turbo",
    "__pycache__",
    "readyrepo-out",
    "vendor",
    "target",
    "coverage",
    "build",
    "generated",
    "mybuild",
    "myvendor",
  ]) {
    await mkdir(join(root, dir), { recursive: true });
    await writeFile(join(root, dir, "entry.ts"), "source");
  }
  const files = await createRepoContext(root).listFiles();
  expect(files).toEqual(
    expect.arrayContaining(["mybuild/entry.ts", "myvendor/entry.ts"]),
  );
  expect(
    files.some((path) =>
      [
        ".next",
        ".nuxt",
        ".output",
        ".svelte-kit",
        ".turbo",
        "__pycache__",
        "readyrepo-out",
        "vendor",
        "target",
        "coverage",
        "build",
        "generated",
      ].some((dir) => path.startsWith(`${dir}/`)),
    ),
  ).toBe(false);
});
