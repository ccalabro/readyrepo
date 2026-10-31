import type { FindingsDocument, Severity } from "../findings/schema.js";

const severityOrder: Severity[] = ["Critical", "High", "Medium", "Low"];

export function renderConsole(document: FindingsDocument): string {
  const counts: Record<Severity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  for (const finding of document.findings) counts[finding.severity] += 1;
  const top = [...document.findings]
    .sort(
      (a, b) =>
        severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity),
    )
    .slice(0, 3);
  const lines = [
    "readyrepo scan",
    ...severityOrder.map((severity) => `${severity}: ${counts[severity]}`),
  ];
  if (top.length) {
    lines.push("", "Top findings:");
    for (const finding of top) lines.push(`- ${finding.id} ${finding.title}`);
  }
  return lines.join("\n");
}
