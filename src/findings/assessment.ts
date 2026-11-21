import type { CrossRepoFinding, Finding } from "./schema.js";

export type FindingVerdict =
  | "supported"
  | "unverified"
  | "false-positive"
  | "not-applicable";

export function findingVerdict(
  finding: Finding | CrossRepoFinding,
): FindingVerdict {
  return finding.assessment?.verdict ?? "unverified";
}

export function isActionableFinding(
  finding: object & { assessment?: { verdict: FindingVerdict } | undefined },
): boolean {
  const verdict = finding.assessment?.verdict;
  return verdict !== "false-positive" && verdict !== "not-applicable";
}
