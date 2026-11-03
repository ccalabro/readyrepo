import type { CheckResult } from "harness-score";

export const mappingVersion = "2" as const;

export type Severity = "Critical" | "High" | "Medium" | "Low";
export interface DaysEstimate {
  low: number;
  high: number;
}
export interface SeverityRule {
  severity: Severity;
  days: DaysEstimate;
  unmapped?: boolean;
}
export type ScannerCheck = Pick<
  CheckResult,
  "id" | "passed" | "title" | "evidence" | "remediation"
> &
  Partial<Pick<CheckResult, "applicable">>;
export interface ClassifiedIssue {
  id: string;
  title: string;
  observation: string;
  severity: Severity;
  days: DaysEstimate;
  source: { scanner: "harness-score"; check: string };
  checks: ScannerCheck[];
}

const critical = new Set(["HYG-03", "HYG-04", "HYG-06", "HYG-08"]);
const high = new Set(["SNS-01", "SNS-05", "CI-02"]);
const medium = new Set([
  "CI-01",
  "CI-03",
  "SNS-02",
  "SNS-03",
  "CTX-01",
  "CTX-02",
  "HYG-02",
  "HYG-07",
]);
const groupedPrefixes = ["SKL-", "AGT-", "HKS-"];

export function severityForCheckId(id: string): SeverityRule {
  if (critical.has(id))
    return { severity: "Critical", days: { low: 0.5, high: 1 } };
  if (id === "CI-02") return { severity: "High", days: { low: 0.5, high: 2 } };
  if (high.has(id)) return { severity: "High", days: { low: 2, high: 5 } };
  if (medium.has(id)) {
    return id.startsWith("CTX-") || id === "HYG-02" || id === "HYG-07"
      ? { severity: "Medium", days: { low: 0.5, high: 1 } }
      : { severity: "Medium", days: { low: 0.5, high: 2 } };
  }
  if (/^(CTX-(0[3-8])|SNS-04|CI-04|HYG-(01|05))$/.test(id)) {
    return { severity: "Low", days: { low: 0, high: 0.5 } };
  }
  if (groupedPrefixes.some((prefix) => id.startsWith(prefix))) {
    return { severity: "Low", days: { low: 0, high: 1 } };
  }
  return { severity: "Low", days: { low: 0, high: 0.5 }, unmapped: true };
}

export function classifyChecks(checks: ScannerCheck[]): ClassifiedIssue[] {
  const failed = checks.filter(
    (check) => !check.passed && check.applicable !== false,
  );
  const failingIds = new Set(failed.map((check) => check.id));
  const promoteFeedbackLoop =
    failingIds.has("SNS-01") && failingIds.has("CI-02");
  const grouped = failed.filter((check) =>
    groupedPrefixes.some((prefix) => check.id.startsWith(prefix)),
  );
  const candidates = failed.filter((check) => !grouped.includes(check));

  const firstGrouped = grouped[0];
  if (firstGrouped) candidates.push(firstGrouped);

  const counters: Record<Severity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  const issues: ClassifiedIssue[] = [];
  for (const check of candidates) {
    const isGroup = firstGrouped !== undefined && check === firstGrouped;
    const rule = isGroup
      ? { severity: "Low" as const, days: { low: 0, high: 1 } }
      : severityForCheckId(check.id);
    const promoted =
      promoteFeedbackLoop && (check.id === "SNS-02" || check.id === "SNS-03");
    const severity = promoted ? "High" : rule.severity;
    const sequence = ++counters[severity];
    const groupedChecks = isGroup ? grouped : [check];
    const unknown = groupedChecks.filter(
      (item) => severityForCheckId(item.id).unmapped,
    );
    const observation = isGroup
      ? `${groupedChecks.map((item) => item.title).join("; ")} are missing or incomplete.`
      : check.evidence;
    issues.push({
      id: `AIR-${severity[0]}${sequence}`,
      title: isGroup
        ? "Skills, subagents, and hooks are incomplete"
        : check.id === "CTX-01"
          ? "No root agent context file found"
          : check.title,
      observation: unknown.length
        ? `${observation} (unmapped check: ${unknown.map((item) => item.id).join(", ")})`
        : observation,
      severity,
      days: promoted ? { low: 2, high: 5 } : rule.days,
      source: {
        scanner: "harness-score",
        check: isGroup ? "SKL-*/AGT-*/HKS-*" : check.id,
      },
      checks: groupedChecks,
    });
  }
  return issues;
}
