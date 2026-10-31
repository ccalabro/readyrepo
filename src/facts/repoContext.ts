import { execFile } from "node:child_process";
import type { Dirent } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";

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
  const ignoredDirectories = new Set([
    ".git",
    "node_modules",
    "dist",
    "coverage",
    ".venv",
  ]);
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
      const files: string[] = [];
      async function visit(directory: string): Promise<void> {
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
          if (entry.isDirectory()) {
            if (!ignoredDirectories.has(entry.name)) await visit(fullPath);
          } else if (entry.isFile()) {
            files.push(relative(absoluteRoot, fullPath).split(sep).join("/"));
          }
        }
      }
      await visit(absoluteRoot);
      return files;
    },
    async listDirectories() {
      const directories: string[] = [];
      async function visit(directory: string): Promise<void> {
        let entries: Dirent[];
        try {
          entries = await readdir(directory, { withFileTypes: true });
        } catch {
          return;
        }
        for (const entry of entries) {
          if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
          const fullPath = resolve(directory, entry.name);
          directories.push(
            relative(absoluteRoot, fullPath).split(sep).join("/"),
          );
          if (!ignoredDirectories.has(entry.name)) await visit(fullPath);
        }
      }
      await visit(absoluteRoot);
      return directories.sort();
    },
    async readText(path) {
      if (isAbsolute(path)) return null;
      const fullPath = resolve(absoluteRoot, path);
      const rel = relative(absoluteRoot, fullPath);
      if (rel.startsWith(`..${sep}`) || rel === "..") return null;
      try {
        const info = await stat(fullPath);
        if (!info.isFile() || info.size > 2_000_000) return null;
        const buffer = await readFile(fullPath);
        if (buffer.includes(0)) return null;
        return buffer.toString("utf8");
      } catch {
        return null;
      }
    },
  };
}
