import { findingVerdict } from "../findings/assessment.js";
import type { EvidenceItem, FindingsDocument } from "../findings/schema.js";
import { version } from "../version.js";

function escapeCell(value: string): string {
  return value.replaceAll("|", "\\|").replace(/[\r\n]+/g, " ");
}

function commandAndResult(evidence: EvidenceItem): [string, string] {
  switch (evidence.kind) {
    case "file":
      return [
        `${evidence.path}:${evidence.line}`,
        evidence.excerpt ?? "(line exists)",
      ];
    case "command":
    case "absence":
      return [`\`${evidence.command}\``, evidence.result];
    case "scanner":
      return ["scanner evidence", `scanner says: ${evidence.text}`];
  }
}

export function renderVerification(document: FindingsDocument): string {
  const scannerVersions = document.scanners
    .map((scanner) => `${scanner.id} ${scanner.version}`)
    .join(", ");
  const lines = [
    `Repository: ${document.repo.name}`,
    `Commit: ${document.repo.commit}`,
    `Shallow: ${document.repo.shallow ? "yes" : "no"}`,
    `Versions: readyrepo ${document.tool.version}; ${scannerVersions}`,
    "Run commands from the repo root.",
    "",
    "| # | Claim | Where | Status | Command / file | Result |",
    "|---|---|---|---|---|---|",
  ];
  let number = 0;
  for (const finding of document.findings) {
    for (const evidence of finding.evidence) {
      number += 1;
      const [command, result] = commandAndResult(evidence);
      lines.push(
        `| ${number} | ${escapeCell(finding.title)} | ${finding.id} | ${findingVerdict(finding)} | ${escapeCell(command)} | ${escapeCell(result)} |`,
      );
    }
    for (const evidence of finding.assessment?.evidence ?? []) {
      number += 1;
      const [command, result] = commandAndResult(evidence);
      lines.push(
        `| ${number} | ${escapeCell(`${finding.title} assessment`)} | ${finding.id} | ${findingVerdict(finding)} | ${escapeCell(command)} | ${escapeCell(result)} |`,
      );
    }
    if (finding.assessment) {
      number += 1;
      lines.push(
        `| ${number} | ${escapeCell(`${finding.title} assessment reason`)} | ${finding.id} | ${findingVerdict(finding)} | assessment | ${escapeCell(finding.assessment.reason)} |`,
      );
    }
  }
  for (const strength of document.strengths) {
    for (const evidence of strength.evidence) {
      number += 1;
      const [command, result] = commandAndResult(evidence);
      lines.push(
        `| ${number} | ${escapeCell(strength.title)} | strength | supported | ${escapeCell(command)} | ${escapeCell(result)} |`,
      );
    }
  }
  return lines.join("\n");
}

export function renderCombinedVerification(
  entries: Array<{ name: string; document: FindingsDocument }>,
): string {
  const first = entries[0]?.document;
  const lines = [
    "Repositories:",
    ...entries.map(
      ({ name, document }) =>
        `- ${name}: commit ${document.repo.commit}; shallow ${document.repo.shallow ? "yes" : "no"}`,
    ),
    `Versions: readyrepo ${first?.tool.version ?? version}; ${first?.scanners.map((scanner) => `${scanner.id} ${scanner.version}`).join(", ") ?? ""}`,
    "Run each command from the root of the repo named in Where.",
    "",
    "| # | Claim | Where | Status | Command / file | Result |",
    "|---|---|---|---|---|---|",
  ];
  let number = 0;
  for (const { name, document } of entries) {
    for (const finding of document.findings) {
      for (const evidence of finding.evidence) {
        number += 1;
        const [command, result] = commandAndResult(evidence);
        lines.push(
          `| ${number} | ${escapeCell(finding.title)} | ${escapeCell(`${name} · ${finding.id}`)} | ${findingVerdict(finding)} | ${escapeCell(command)} | ${escapeCell(result)} |`,
        );
      }
      for (const evidence of finding.assessment?.evidence ?? []) {
        number += 1;
        const [command, result] = commandAndResult(evidence);
        lines.push(
          `| ${number} | ${escapeCell(`${finding.title} assessment`)} | ${escapeCell(`${name} · ${finding.id}`)} | ${findingVerdict(finding)} | ${escapeCell(command)} | ${escapeCell(result)} |`,
        );
      }
      if (finding.assessment) {
        number += 1;
        lines.push(
          `| ${number} | ${escapeCell(`${finding.title} assessment reason`)} | ${escapeCell(`${name} · ${finding.id}`)} | ${findingVerdict(finding)} | assessment | ${escapeCell(finding.assessment.reason)} |`,
        );
      }
    }
    for (const strength of document.strengths) {
      for (const evidence of strength.evidence) {
        number += 1;
        const [command, result] = commandAndResult(evidence);
        lines.push(
          `| ${number} | ${escapeCell(strength.title)} | ${escapeCell(`${name} · strength`)} | supported | ${escapeCell(command)} | ${escapeCell(result)} |`,
        );
      }
    }
  }
  return lines.join("\n");
}
