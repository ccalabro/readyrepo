import { findingVerdict } from "../findings/assessment.js";
import type { EvidenceItem, FindingsDocument } from "../findings/schema.js";

function escapeField(value: string): string {
  return value.replaceAll("|", "\\|").replace(/[\r\n]+/g, " ");
}

function dayRange(low: number, high: number): string {
  if (low === high) return String(low);
  return `${low}-${high}`;
}

function evidenceText(evidence: EvidenceItem): string {
  switch (evidence.kind) {
    case "file":
      return `${evidence.path}:${evidence.line}`;
    case "absence":
    case "command":
      return `\`${evidence.command}\` → ${evidence.result}`;
    case "scanner":
      return `scanner says: ${evidence.text}`;
  }
}

export function renderNotes(
  document: FindingsDocument,
  repoName?: string,
): string {
  const tag = repoName ? `[ai-readiness:${repoName}]` : "[ai-readiness]";
  const lines = document.findings.map((finding) => {
    const title = `${finding.title} (${findingVerdict(finding)}${finding.contested ? "; contested" : ""})`;
    const evidence = finding.evidence.map(evidenceText).join("; ");
    const days = finding.days
      ? dayRange(finding.days.low, finding.days.high)
      : "?";
    return `${tag} ${escapeField(title)} | ${escapeField(evidence)} | ${finding.severity} | ${days}`;
  });
  for (const strength of document.strengths) {
    lines.push(
      `${tag} ${escapeField(strength.title)} | ${escapeField(strength.evidence.map(evidenceText).join("; "))} | good shape | 0`,
    );
  }
  return lines.join("\n");
}
