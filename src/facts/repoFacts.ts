import { basename } from "node:path";
import type { RepoContext } from "./repoContext.js";

export interface RepoMetadata {
  name: string;
  commit: string;
  shallow: boolean;
  dirty: boolean;
}

export class RepositoryReadError extends Error {
  readonly code = "not-a-git-repo";
  constructor(message: string) {
    super(message);
    this.name = "RepositoryReadError";
  }
}

export async function getRepoMetadata(
  context: RepoContext,
): Promise<RepoMetadata> {
  try {
    // A failing command must not leave other Git processes using the directory
    // after this function returns, especially when Windows callers clean it up.
    const results = await Promise.allSettled([
      context.git(["rev-parse", "--show-toplevel"]),
      context.git(["rev-parse", "HEAD"]),
      context.git(["rev-parse", "--is-shallow-repository"]),
      context.git(["status", "--porcelain"]),
    ]);
    const value = (result: PromiseSettledResult<string>): string => {
      if (result.status === "rejected") throw result.reason;
      return result.value;
    };
    const topLevel = value(results[0]);
    const commit = value(results[1]);
    const shallow = value(results[2]);
    const status = value(results[3]);
    if (!topLevel.trim() || !commit.trim())
      throw new Error("Git did not report a repository root and commit.");
    return {
      name: basename(context.root),
      commit: commit.trim(),
      shallow: shallow.trim() === "true",
      dirty: status.trim().length > 0,
    };
  } catch (error) {
    throw new RepositoryReadError(
      error instanceof Error
        ? error.message
        : "Unable to read repository metadata.",
    );
  }
}
