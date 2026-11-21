import { findingVerdict, isActionableFinding } from "../findings/assessment.js";
import type { FindingsDocument, Severity } from "../findings/schema.js";

const severityOrder: Severity[] = ["Critical", "High", "Medium", "Low"];

export function renderConsole(document: FindingsDocument): string {
  const counts: Record<Severity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  for (const finding of document.findings)
    if (isActionableFinding(finding)) counts[finding.severity] += 1;
  const rejected = document.findings.filter(
    (finding) => !isActionableFinding(finding),
  );
  const top = [...document.findings]
    .filter(isActionableFinding)
    .sort(
      (a, b) =>
        severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity),
    )
    .slice(0, 3);
  const lines = [
    "readyrepo scan",
    ...severityOrder.map((severity) => `${severity}: ${counts[severity]}`),
    `Rejected: ${rejected.length}`,
  ];
  if (top.length) {
    lines.push("", "Top findings:");
    for (const finding of top) lines.push(`- ${finding.id} ${finding.title}`);
  }
  if (rejected.length) {
    lines.push("", "Reviewed / dismissed findings:");
    for (const finding of rejected)
      lines.push(
        `- ${finding.id} ${finding.title} (${findingVerdict(finding)}): ${finding.assessment?.reason ?? "Reviewed as not actionable."}`,
      );
  }
  return lines.join("\n");
}
