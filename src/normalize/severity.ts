import type { CheckResult } from "harness-score";
import type { FindingAssessment } from "../findings/schema.js";

export const mappingVersion = "3" as const;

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
  assessment?: FindingAssessment;
  reviewChecks?: ScannerCheck[];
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

export function classifyChecks(
  checks: ScannerCheck[],
  assessments: ReadonlyMap<string, FindingAssessment> = new Map(),
): ClassifiedIssue[] {
  const failed = checks.filter(
    (check) => !check.passed && check.applicable !== false,
  );
  const activeFailed = failed.filter((check) => {
    const verdict = assessments.get(check.id)?.verdict;
    return verdict !== "false-positive" && verdict !== "not-applicable";
  });
  const failingIds = new Set(activeFailed.map((check) => check.id));
  const promoteFeedbackLoop =
    failingIds.has("SNS-01") && failingIds.has("CI-02");
  const allGrouped = failed.filter((check) =>
    groupedPrefixes.some((prefix) => check.id.startsWith(prefix)),
  );
  const grouped = activeFailed.filter((check) => allGrouped.includes(check));
  const candidates = activeFailed.filter(
    (check) => !allGrouped.includes(check),
  );

  const firstGrouped = grouped[0] ?? allGrouped[0];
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
    const groupedChecks = isGroup
      ? grouped.length
        ? grouped
        : allGrouped
      : [check];
    const reviewChecks = isGroup
      ? allGrouped.filter((item) => !groupedChecks.includes(item))
      : [];
    const unknown = groupedChecks.filter(
      (item) => severityForCheckId(item.id).unmapped,
    );
    const observation = isGroup
      ? `${groupedChecks.map((item) => item.title).join("; ")} are missing or incomplete.${reviewChecks.length ? ` Reviewed separately: ${reviewChecks.map((item) => `${item.id} ${item.title}: ${item.evidence}`).join("; ")}.` : ""}`
      : check.evidence;
    const childAssessments = groupedChecks
      .map((item) => assessments.get(item.id))
      .filter((item): item is FindingAssessment => Boolean(item));
    const assessment = isGroup
      ? childAssessments.length
        ? {
            verdict:
              grouped.length === 0
                ? childAssessments.every(
                    (item) => item.verdict === "not-applicable",
                  )
                  ? ("not-applicable" as const)
                  : ("false-positive" as const)
                : childAssessments.some(
                      (item) => item.verdict === "unverified",
                    ) || childAssessments.length < groupedChecks.length
                  ? ("unverified" as const)
                  : ("supported" as const),
            reason: childAssessments
              .map((item) => item.reason)
              .join("; ")
              .slice(0, 500),
            evidence: childAssessments
              .flatMap((item) => item.evidence)
              .slice(0, 20),
          }
        : undefined
      : assessments.get(check.id);
    issues.push({
      id: `AIR-${severity[0]}${sequence}`,
      title: isGroup
        ? "Skills, subagents, and hooks are incomplete"
        : failureTitle(check),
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
      ...(assessment ? { assessment } : {}),
      ...(reviewChecks.length ? { reviewChecks } : {}),
    });
  }
  return issues;
}

function failureTitle(check: ScannerCheck): string {
  const titles: Record<string, string> = {
    "CI-01": "No checked-in CI configuration found",
    "CI-02": "Test execution in checked-in CI was not verified",
    "CI-03": "Lint/type checks in checked-in CI were not verified",
    "CTX-01": "No root agent context file found",
    "CTX-03": "No scoped rule files found",
    "CTX-04": "Scoped rule frontmatter is invalid or missing",
    "CTX-05": "Scoped rules are always-on",
    "CTX-06": "Scoped rule files exceed the size limit",
    "HYG-05": "No license file found",
    "READY-04": "Agent instruction file exceeds the recommended length",
  };
  return titles[check.id] ?? check.title;
}
