import { execFile } from "node:child_process";
import type { Dirent } from "node:fs";
import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { isGeneratedPath } from "./pathPolicy.js";

const execFileAsync = promisify(execFile);
const allowedGitCommands = new Set(["rev-parse", "ls-files", "log", "status"]);

export interface RepoContext {
  readonly root: string;
  git(args: readonly string[]): Promise<string>;
  listFiles(): Promise<string[]>;
  listDirectories?(): Promise<string[]>;
  readText(path: string): Promise<string | null>;
}

export function createRepoContext(root: string): RepoContext {
  const absoluteRoot = resolve(root);
  let inventoryPromise:
    | Promise<{ files: string[]; directories: string[]; excluded: Set<string> }>
    | undefined;
  async function inventory() {
    inventoryPromise ??= (async () => {
      const files: string[] = [];
      const directories: string[] = [];
      const excluded = new Set<string>();
      async function visit(directory: string, root = false): Promise<void> {
        let entries: Dirent[];
        try {
          entries = await readdir(directory, { withFileTypes: true });
        } catch {
          return;
        }
        entries.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
          if (entry.isSymbolicLink()) continue;
          const fullPath = resolve(directory, entry.name);
          const rel = relative(absoluteRoot, fullPath).split(sep).join("/");
          if (entry.isDirectory()) {
            directories.push(rel);
            if (!root && entry.name === ".git") {
              excluded.add(rel);
              continue;
            }
            if (entry.name === ".git" || isGeneratedPath(rel)) {
              excluded.add(rel);
              continue;
            }
            let marker = false;
            try {
              await lstat(resolve(fullPath, ".git"));
              marker = true;
            } catch {}
            if (marker) {
              excluded.add(rel);
              continue;
            }
            await visit(fullPath);
          } else if (entry.isFile() && !isGeneratedPath(rel)) files.push(rel);
        }
      }
      await visit(absoluteRoot, true);
      return { files, directories, excluded };
    })();
    return inventoryPromise;
  }
  return {
    root: absoluteRoot,
    async git(args) {
      const command = args[0];
      if (!command || !allowedGitCommands.has(command)) {
        throw new Error(
          "RepoContext only permits rev-parse, ls-files, log, and status",
        );
      }
      if (command === "status" && args[1] !== "--porcelain") {
        throw new Error("RepoContext only permits git status --porcelain");
      }
      const { stdout } = await execFileAsync("git", [...args], {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 1024 * 1024,
      });
      return stdout;
    },
    async listFiles() {
      return (await inventory()).files;
    },
    async listDirectories() {
      const items = await inventory();
      return [...items.directories].sort();
    },
    async readText(path) {
      if (isAbsolute(path)) return null;
      const fullPath = resolve(absoluteRoot, path);
      const rel = relative(absoluteRoot, fullPath);
      if (rel.startsWith(`..${sep}`) || rel === "..") return null;
      try {
        const items = await inventory();
        if (!items.files.includes(path.split(sep).join("/"))) return null;
        const info = await lstat(fullPath);
        if (!info.isFile() || info.isSymbolicLink() || info.size > 2_000_000)
          return null;
        const real = await realpath(fullPath);
        const realRoot = await realpath(absoluteRoot);
        const realRelative = relative(realRoot, real);
        if (
          realRelative.startsWith(`..${sep}`) ||
          realRelative === ".." ||
          isAbsolute(realRelative)
        )
          return null;
        const buffer = await readFile(fullPath);
        if (buffer.includes(0)) return null;
        return buffer.toString("utf8");
      } catch {
        return null;
      }
    },
  };
}
