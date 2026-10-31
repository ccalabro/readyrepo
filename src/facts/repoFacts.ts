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
    const [topLevel, commit, shallow, status] = await Promise.all([
      context.git(["rev-parse", "--show-toplevel"]),
      context.git(["rev-parse", "HEAD"]),
      context.git(["rev-parse", "--is-shallow-repository"]),
      context.git(["status", "--porcelain"]),
    ]);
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
