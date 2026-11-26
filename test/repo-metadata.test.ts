import { setImmediate } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import {
  getRepoMetadata,
  RepositoryReadError,
} from "../src/facts/repoFacts.js";

describe("repository metadata reads", () => {
  it("waits for every Git process before reporting a failed read", async () => {
    let release = (_value: string) => {};
    const pending = new Promise<string>((resolve) => {
      release = resolve;
    });
    const context: RepoContext = {
      root: "/fixture",
      listFiles: async () => [],
      readText: async () => null,
      git: async (args) =>
        args.includes("--show-toplevel")
          ? Promise.reject(new Error("not a Git repository"))
          : pending,
    };
    let completed = false;
    const result = getRepoMetadata(context).catch((error: unknown) => {
      completed = true;
      return error;
    });
    try {
      await setImmediate();
      expect(completed).toBe(false);
    } finally {
      release("");
    }
    expect(await result).toBeInstanceOf(RepositoryReadError);
  });
});
