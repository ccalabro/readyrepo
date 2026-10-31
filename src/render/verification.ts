import type { EvidenceItem, FindingsDocument } from "../findings/schema.js";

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
    "| # | Claim | Where | Command / file | Result |",
    "|---|---|---|---|---|",
  ];
  let number = 0;
  for (const finding of document.findings) {
    for (const evidence of finding.evidence) {
      number += 1;
      const [command, result] = commandAndResult(evidence);
      lines.push(
        `| ${number} | ${escapeCell(finding.title)} | ${finding.id} | ${escapeCell(command)} | ${escapeCell(result)} |`,
      );
    }
  }
  for (const strength of document.strengths) {
    for (const evidence of strength.evidence) {
      number += 1;
      const [command, result] = commandAndResult(evidence);
      lines.push(
        `| ${number} | ${escapeCell(strength.title)} | strength | ${escapeCell(command)} | ${escapeCell(result)} |`,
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
    `Versions: readyrepo ${first?.tool.version ?? "0.1.0"}; ${first?.scanners.map((scanner) => `${scanner.id} ${scanner.version}`).join(", ") ?? ""}`,
    "Run each command from the root of the repo named in Where.",
    "",
    "| # | Claim | Where | Command / file | Result |",
    "|---|---|---|---|---|",
  ];
  let number = 0;
  for (const { name, document } of entries) {
    for (const finding of document.findings) {
      for (const evidence of finding.evidence) {
        number += 1;
        const [command, result] = commandAndResult(evidence);
        lines.push(
          `| ${number} | ${escapeCell(finding.title)} | ${escapeCell(`${name} · ${finding.id}`)} | ${escapeCell(command)} | ${escapeCell(result)} |`,
        );
      }
    }
    for (const strength of document.strengths) {
      for (const evidence of strength.evidence) {
        number += 1;
        const [command, result] = commandAndResult(evidence);
        lines.push(
          `| ${number} | ${escapeCell(strength.title)} | ${escapeCell(`${name} · strength`)} | ${escapeCell(command)} | ${escapeCell(result)} |`,
        );
      }
    }
  }
  return lines.join("\n");
}
