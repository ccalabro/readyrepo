import type {
  CrossRepoFinding,
  Finding,
  FindingsDocument,
  IndexDocument,
} from "../findings/schema.js";

interface SummaryRepo {
  name: string;
  role?: string;
  document: FindingsDocument;
}

const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 } as const;

function summaryHeadline(documents: FindingsDocument[]): [string, string] {
  const all = documents.flatMap((document) => document.findings);
  const critical = all.filter(
    (finding) => finding.severity === "Critical",
  ).length;
  const high = all.filter((finding) => finding.severity === "High").length;
  if (critical)
    return [
      "Not ready",
      `The scan found ${critical} Critical issue${critical === 1 ? "" : "s"} across these repositories.`,
    ];
  if (high)
    return [
      "Partly ready",
      `The scan found ${high} High-priority issue${high === 1 ? "" : "s"} that could make agent changes hard to verify.`,
    ];
  return [
    "Ready for coding agents",
    "No Critical or High issues were found in the repositories that were scanned.",
  ];
}

function repoHeadline(document: FindingsDocument): string {
  if (document.findings.some((finding) => finding.severity === "Critical"))
    return "Not ready";
  if (document.findings.some((finding) => finding.severity === "High"))
    return "Partly ready";
  return "Ready";
}

function sorted(findings: Finding[]): Finding[] {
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

function evidence(finding: Finding): string {
  return finding.evidence
    .map((item) => {
      if (item.kind === "file") return `\`${item.path}:${item.line}\``;
      if (item.kind === "scanner") return `scanner says: ${item.text}`;
      return `\`${item.command}\` → ${item.result}`;
    })
    .join("; ");
}

function crossEvidence(finding: CrossRepoFinding): string {
  return finding.evidence
    .map((item) => {
      if (item.kind === "file")
        return `${item.repo}: \`${item.path}:${item.line}\``;
      if (item.kind === "scanner")
        return `${item.repo}: scanner says ${item.text}`;
      return `${item.repo}: \`${item.command}\` → ${item.result}`;
    })
    .join("; ");
}

function range(finding: Finding | CrossRepoFinding): string {
  return finding.days
    ? `${finding.days.low}–${finding.days.high} days`
    : "estimate unavailable";
}

function ids(
  findings: Array<Finding | CrossRepoFinding>,
  severities: Array<Finding["severity"]>,
): string {
  const matching = findings.filter((finding) =>
    severities.includes(finding.severity),
  );
  return matching.length
    ? matching
        .map((finding) => `\`${finding.id}\` (${range(finding)})`)
        .join(", ")
    : "None from this scan";
}

export function renderCombinedSummary(
  index: IndexDocument,
  repos: SummaryRepo[],
  crossFindings: CrossRepoFinding[],
): string {
  const documents = repos.map((repo) => repo.document);
  const [title, why] = summaryHeadline(documents);
  const lines = [
    `# ${title}`,
    "",
    why,
    "",
    "## Repositories",
    "",
    "| Repo | Role | Commit | harness-score result | Critical | High | Medium | Low | Headline |",
    "|---|---|---|---|---:|---:|---:|---:|---|",
  ];
  for (const entry of index.repos) {
    const repo = repos.find((item) => item.name === entry.name);
    const c = entry.counts;
    const level = entry.scanners.map((scanner) => scanner.level).join(", ");
    lines.push(
      `| ${entry.name} | ${entry.role ?? "—"} | \`${entry.commit.slice(0, 12)}\` | ${level} | ${c.Critical} | ${c.High} | ${c.Medium} | ${c.Low} | ${repo ? repoHeadline(repo.document) : "Not scanned"} |`,
    );
  }
  for (const error of index.errors)
    lines.push(
      `| ${error.name} | — | — | Not scanned | — | — | — | — | ${error.message} |`,
    );

  lines.push("", "## Cross-repo findings");
  if (!crossFindings.length) lines.push("No cross-repo findings.");
  for (const finding of crossFindings)
    lines.push(
      `- **${finding.title}** (${finding.id}, ${finding.severity}). ${finding.observation} Evidence: ${crossEvidence(finding)}`,
    );

  const localDecisions = repos.flatMap((repo) =>
    sorted(repo.document.findings).map((finding) => ({
      finding,
      repo: repo.name,
    })),
  );
  const decisionItems: Array<{
    finding: Finding | CrossRepoFinding;
    repo: string;
  }> = [];
  if (crossFindings[0])
    decisionItems.push({ finding: crossFindings[0], repo: "cross-repo" });
  if (localDecisions[0]) decisionItems.push(localDecisions[0]);
  for (const item of [
    ...localDecisions.slice(1),
    ...crossFindings
      .slice(1)
      .map((finding) => ({ finding, repo: "cross-repo" })),
  ].sort(
    (a, b) =>
      rank[a.finding.severity] - rank[b.finding.severity] ||
      a.finding.id.localeCompare(b.finding.id),
  )) {
    if (decisionItems.length >= 3) break;
    decisionItems.push(item);
  }
  lines.push("", "## Three decisions for the company");
  for (const { finding, repo } of decisionItems) {
    lines.push(
      `- Decide whether to address **${finding.title}** for ${repo} now (${repo} · ${finding.id}).`,
    );
  }
  if (!decisionItems.length)
    lines.push("No open findings require a decision based on this scan.");

  lines.push("", "## Top findings by repository");
  for (const repo of repos) {
    const top = sorted(repo.document.findings).slice(0, 3);
    lines.push(`### ${repo.name}`);
    if (!top.length) lines.push("No uncontested findings.");
    for (const finding of top)
      lines.push(
        `- [${finding.title} (${finding.id})](${repo.name}/summary.md) — ${evidence(finding)}`,
      );
  }

  const allFindings: Array<Finding | CrossRepoFinding> = [
    ...repos.flatMap((repo) => repo.document.findings),
    ...crossFindings,
  ];
  lines.push(
    "",
    "## 30/60/90 days",
    `- **Days 1–30:** Critical and High: ${ids(allFindings, ["Critical", "High"])}.`,
    `- **Days 31–60:** Medium: ${ids(allFindings, ["Medium"])}.`,
    `- **Days 61–90:** Low findings and agent-file upkeep: ${ids(allFindings, ["Low"])}.`,
    "",
    "## What this scan can't see",
  );
  const notAssessed = [
    ...new Set(repos.flatMap((repo) => repo.document.notAssessed)),
  ];
  for (const item of notAssessed) lines.push(`- ${item}`);
  if (index.errors.length) {
    lines.push("", "## Targets not scanned");
    for (const error of index.errors)
      lines.push(`- ${error.name}: ${error.message}`);
  }
  const scannerVersions = [
    ...new Set(
      documents.flatMap((document) =>
        document.scanners.map((scanner) => `${scanner.id} ${scanner.version}`),
      ),
    ),
  ].join(", ");
  lines.push(
    "",
    `readyrepo ${index.tool.version}; ${scannerVersions}; mappingVersion ${index.tool.mappingVersion}.`,
    "",
    "Scanner results are leads; re-run the commands in findings.json to check them.",
  );
  return lines.join("\n");
}
