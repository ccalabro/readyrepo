import type { CrossRepoFinding, RepoEvidenceItem } from "../findings/schema.js";

function escapeField(value: string): string {
  return value.replaceAll("|", "\\|").replace(/[\r\n]+/g, " ");
}

function evidenceText(item: RepoEvidenceItem): string {
  switch (item.kind) {
    case "file":
      return `${item.repo}: ${item.path}:${item.line}`;
    case "command":
    case "absence":
      return `${item.repo}: \`${item.command}\` → ${item.result}`;
    case "scanner":
      return `${item.repo}: scanner says: ${item.text}`;
  }
}

export function renderCrossRepoNotes(findings: CrossRepoFinding[]): string {
  return findings
    .map((finding) => {
      const evidence = finding.evidence.map(evidenceText).join("; ");
      const days = finding.days
        ? finding.days.low === finding.days.high
          ? String(finding.days.low)
          : `${finding.days.low}-${finding.days.high}`
        : "?";
      return `[ai-readiness:cross-repo] ${escapeField(finding.title)} | ${escapeField(evidence)} | ${finding.severity} | ${days}`;
    })
    .join("\n");
}

function rowEvidence(item: RepoEvidenceItem): [string, string] {
  if (item.kind === "file")
    return [
      `${item.repo} · ${item.path}:${item.line}`,
      item.excerpt ?? "(line exists)",
    ];
  if (item.kind === "scanner")
    return [`${item.repo} · scanner evidence`, item.text];
  return [`${item.repo} · \`${item.command}\``, item.result];
}

export function renderCrossRepoVerification(
  findings: CrossRepoFinding[],
  startAt = 0,
): string {
  const rows: string[] = [];
  let number = startAt;
  for (const finding of findings) {
    for (const item of finding.evidence) {
      number += 1;
      const [where, result] = rowEvidence(item);
      rows.push(
        `| ${number} | ${escapeField(finding.title)} | cross-repo · ${finding.id} (${item.repo}) | ${escapeField(where)} | ${escapeField(result)} |`,
      );
    }
  }
  return rows.join("\n");
}
