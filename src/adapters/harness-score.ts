import { buildReport, TOOL_VERSION } from "harness-score";
import type { RepoContext } from "../facts/repoContext.js";
import { sanitizeRawReport } from "../security/redaction.js";
import type { RawResult, ScannerAdapter } from "./types.js";

// SPEC-AMBIGUITY: SPEC §7.3 mentions CTX-07 twice, but both references map it to Low.
function stripAbsolutePaths(value: unknown, root: string): unknown {
  if (typeof value === "string") {
    return value
      .replaceAll(root, ".")
      .replaceAll(root.replaceAll("/", "\\"), ".");
  }
  if (Array.isArray(value))
    return value.map((entry) => stripAbsolutePaths(entry, root));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        stripAbsolutePaths(entry, root),
      ]),
    );
  }
  return value;
}

export const harnessScoreAdapter: ScannerAdapter = {
  id: "harness-score",
  version: TOOL_VERSION,
  async run(ctx: RepoContext): Promise<RawResult> {
    const report = buildReport(ctx.root);
    return sanitizeRawReport(stripAbsolutePaths(report, ctx.root)) as RawResult;
  },
};
