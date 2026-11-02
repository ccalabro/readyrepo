import type {
  EvidenceItem,
  Finding,
  FindingsDocument,
} from "../findings/schema.js";

function headline(document: FindingsDocument): [string, string] {
  const critical = document.findings.filter(
    (item) => item.severity === "Critical",
  ).length;
  const high = document.findings.filter(
    (item) => item.severity === "High",
  ).length;
  if (critical)
    return [
      "Not ready",
      `The scan found ${critical} Critical issue${critical === 1 ? "" : "s"} that should be addressed before relying on coding agents.`,
    ];
  if (high)
    return [
      "Partly ready",
      `The scan found ${high} High-priority issue${high === 1 ? "" : "s"} that could make agent changes hard to verify.`,
    ];
  return [
    "Ready for coding agents",
    "The scan found no Critical or High issues; review the remaining leads before relying on agents.",
  ];
}

function evidence(item: EvidenceItem): string {
  switch (item.kind) {
    case "file":
      return `\`${item.path}:${item.line}\`${item.excerpt ? ` — ${item.excerpt}` : ""}`;
    case "command":
    case "absence":
      return `\`${item.command}\` → ${item.result}`;
    case "scanner":
      return `Scanner says: ${item.text}`;
  }
}

function dayRange(finding: Finding): string {
  return finding.days
    ? `${finding.days.low}–${finding.days.high} engineer-days`
    : "time estimate unavailable";
}

function orderedFindings(findings: Finding[]): Finding[] {
  const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  return [...findings]
    .filter((finding) => !finding.contested)
    .sort(
      (a, b) =>
        rank[a.severity] - rank[b.severity] ||
        (a.days?.low ?? Number.POSITIVE_INFINITY) -
          (b.days?.low ?? Number.POSITIVE_INFINITY) ||
        a.id.localeCompare(b.id),
    );
}

function dayIds(
  findings: Finding[],
  severities: Finding["severity"][],
): string {
  const matches = findings.filter((finding) =>
    severities.includes(finding.severity),
  );
  return matches.length
    ? matches
        .map((finding) => `\`${finding.id}\` (${dayRange(finding)})`)
        .join(", ")
    : "None from this scan";
}

export function renderSummary(document: FindingsDocument): string {
  const [title, why] = headline(document);
  const priorities = orderedFindings(document.findings);
  const lines = [`# ${title}`, "", why, "", "## Three decisions to make"];
  for (const finding of priorities.slice(0, 3)) {
    lines.push(
      `- Decide whether to address **${finding.title}** now (${finding.id}). ${finding.observation}`,
    );
  }
  if (!priorities.length)
    lines.push(
      "- No open, uncontested findings need a decision based on this scan.",
    );

  lines.push("", "## Top findings");
  const top = priorities.slice(0, 5);
  if (!top.length) lines.push("No uncontested findings.");
  for (const finding of top) {
    lines.push(
      `- **${finding.title}** (${finding.id}, ${finding.severity}; ${dayRange(finding)}). ${finding.observation}`,
    );
    for (const item of finding.evidence)
      lines.push(`  - Evidence: ${evidence(item)}`);
  }

  lines.push("", "## What's in good shape");
  if (!document.strengths.length)
    lines.push("No strengths were identified by this scan.");
  for (const strength of document.strengths.slice(0, 5)) {
    lines.push(`- **${strength.title}**`);
    for (const item of strength.evidence)
      lines.push(`  - Evidence: ${evidence(item)}`);
  }

  lines.push(
    "",
    "## 30/60/90 days",
    `- **Days 1–30:** address Critical and High findings: ${dayIds(document.findings, ["Critical", "High"])}.`,
    `- **Days 31–60:** address Medium findings: ${dayIds(document.findings, ["Medium"])}.`,
    `- **Days 61–90:** address Low findings and keep agent instructions current: ${dayIds(document.findings, ["Low"])}.`,
    "",
    "## What this scan can't see",
  );
  for (const item of document.notAssessed) lines.push(`- ${item}`);
  const scannerVersions = document.scanners
    .map((scanner) => `${scanner.id} ${scanner.version}`)
    .join(", ");
  lines.push(
    "",
    `Commit: \`${document.repo.commit}\``,
    `readyrepo ${document.tool.version}; ${scannerVersions}; mappingVersion ${document.tool.mappingVersion}.`,
    "",
    "Scanner results are leads; re-run the commands in findings.json to check them.",
  );
  return lines.map((line) => line.trimEnd()).join("\n");
}
