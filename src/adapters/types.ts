import type { RepoContext } from "../facts/repoContext.js";

export interface RawResult {
  [key: string]: unknown;
}

export interface ScannerAdapter {
  id: string;
  version: string;
  run(ctx: RepoContext): Promise<RawResult>;
}
