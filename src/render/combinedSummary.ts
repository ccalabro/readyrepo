import { findingVerdict, isActionableFinding } from "../findings/assessment.js";
import type {
  CrossRepoFinding,
  Finding,
  FindingsDocument,
  IndexDocument,
} from "../findings/schema.js";
import { renderActionPlan } from "./actionPlan.js";

interface SummaryRepo {
  name: string;
  role?: string;
  document: FindingsDocument;
}

const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 } as const;

function summaryHeadline(documents: FindingsDocument[]): [string, string] {
  const all = documents.flatMap((document) => document.findings);
  const critical = all.filter(
    (finding) =>
      isActionableFinding(finding) && finding.severity === "Critical",
  ).length;
  const high = all.filter(
    (finding) => isActionableFinding(finding) && finding.severity === "High",
  ).length;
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
  if (
    document.findings.some(
      (finding) =>
        isActionableFinding(finding) && finding.severity === "Critical",
    )
  )
    return "Not ready";
  if (
    document.findings.some(
      (finding) => isActionableFinding(finding) && finding.severity === "High",
    )
  )
    return "Partly ready";
  return "Ready";
}

function sorted(findings: Finding[]): Finding[] {
  return [...findings]
    .filter(isActionableFinding)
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
    "| Repo | Role | Commit | harness-score result | Critical | High | Medium | Low | Rejected | Headline |",
    "|---|---|---|---|---:|---:|---:|---:|---:|---|",
  ];
  for (const entry of index.repos) {
    const repo = repos.find((item) => item.name === entry.name);
    const c = entry.counts;
    const level = entry.scanners.map((scanner) => scanner.level).join(", ");
    lines.push(
      `| ${entry.name} | ${entry.role ?? "—"} | \`${entry.commit.slice(0, 12)}\` | ${level} | ${c.Critical} | ${c.High} | ${c.Medium} | ${c.Low} | ${c.rejected ?? 0} | ${repo ? repoHeadline(repo.document) : "Not scanned"} |`,
    );
  }
  for (const error of index.errors)
    lines.push(
      `| ${error.name} | — | — | Not scanned | — | — | — | — | — | ${error.message} |`,
    );

  const rejected = documents.flatMap((document) =>
    document.findings
      .filter((finding) => !isActionableFinding(finding))
      .map((finding) => ({ repo: document.repo.name, finding })),
  );
  lines.push(
    "",
    `Rejected findings: ${rejected.length}`,
    "",
    "## Reviewed / dismissed findings",
  );
  if (!rejected.length) lines.push("None.");
  for (const { repo, finding } of rejected)
    lines.push(
      `- ${repo}: **${finding.title}** (${finding.id}; ${findingVerdict(finding)}). ${finding.assessment?.reason ?? "Reviewed as not actionable."}`,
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
      `- ${findingVerdict(finding) === "unverified" ? "Review evidence for" : "Decide whether to address"} **${finding.title}** for ${repo} now (${repo} · ${finding.id}).`,
    );
  }
  if (!decisionItems.length)
    lines.push("No open findings require a decision based on this scan.");

  lines.push("", "## Top findings by repository");
  for (const repo of repos) {
    const top = sorted(repo.document.findings).slice(0, 3);
    lines.push(`### ${repo.name}`);
    if (!top.length) lines.push("No actionable findings.");
    for (const finding of top)
      lines.push(
        `- [${finding.title} (${finding.id})](${repo.name}/summary.md) — ${evidence(finding)}`,
      );
  }

  const planItems = [
    ...repos.flatMap((repo) =>
      repo.document.findings.map((finding) => ({ finding, repo: repo.name })),
    ),
    ...crossFindings.map((finding) => ({ finding, repo: "cross-repo" })),
  ];
  lines.push(
    "",
    ...renderActionPlan(planItems),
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
