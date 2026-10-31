import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const allowedGitCommands = new Set(["rev-parse", "ls-files", "log", "status"]);

export interface RepoContext {
  readonly root: string;
  git(args: readonly string[]): Promise<string>;
}

export function createRepoContext(root: string): RepoContext {
  return {
    root,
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
  };
}
