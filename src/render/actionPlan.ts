import { findingVerdict, isActionableFinding } from "../findings/assessment.js";
import type { CrossRepoFinding, Finding } from "../findings/schema.js";

export interface ActionPlanItem {
  finding: Finding | CrossRepoFinding;
  repo?: string;
}

const severityRank = { Critical: 0, High: 1, Medium: 2, Low: 3 } as const;

function estimate(finding: Finding | CrossRepoFinding): string {
  return finding.days
    ? `${finding.days.low}–${finding.days.high} engineer-days`
    : "estimate unavailable";
}

function ordered(items: ActionPlanItem[]): ActionPlanItem[] {
  return [...items].sort(
    (a, b) =>
      severityRank[a.finding.severity] - severityRank[b.finding.severity] ||
      (a.finding.days?.low ?? Number.POSITIVE_INFINITY) -
        (b.finding.days?.low ?? Number.POSITIVE_INFINITY) ||
      a.finding.id.localeCompare(b.finding.id),
  );
}

function groupKey(item: ActionPlanItem): string | null {
  if (findingVerdict(item.finding) === "unverified") return null;
  const repo = item.repo ?? "";
  const check = item.finding.source.check;
  if (["CI-01", "CI-02", "CI-03"].includes(check)) return `${repo}:ci`;
  if (check === "READY-01") return `${repo}:ready-01`;
  return null;
}

function titleFor(items: ActionPlanItem[]): string {
  const check = items[0]?.finding.source.check;
  if (["CI-01", "CI-02", "CI-03"].includes(check ?? ""))
    return "Set up CI pipeline checks";
  if (check === "READY-01")
    return "Align agent instructions with available commands";
  return items[0]?.finding.title ?? "Address finding";
}

function renderItem(item: ActionPlanItem): string {
  const { finding, repo } = item;
  const scope = repo ? ` (${repo})` : "";
  return `  - ${finding.id} (${finding.severity}; ${estimate(finding)})${scope}: ${finding.observation}`;
}

export function renderActionPlan(items: ActionPlanItem[]): string[] {
  const open = ordered(
    items.filter(({ finding }) => isActionableFinding(finding)),
  );
  const grouped = new Map<string, ActionPlanItem[]>();
  const entries: Array<{ key: string; items: ActionPlanItem[] }> = [];
  for (const item of open) {
    const key = groupKey(item);
    if (!key) {
      entries.push({ key: item.finding.id, items: [item] });
      continue;
    }
    const group = grouped.get(key);
    if (group) group.push(item);
    else {
      const newGroup = [item];
      grouped.set(key, newGroup);
      entries.push({ key, items: newGroup });
    }
  }
  entries.sort((a, b) => {
    const left = ordered(a.items)[0]?.finding;
    const right = ordered(b.items)[0]?.finding;
    return (
      severityRank[left?.severity ?? "Low"] -
        severityRank[right?.severity ?? "Low"] ||
      (left?.days?.low ?? Number.POSITIVE_INFINITY) -
        (right?.days?.low ?? Number.POSITIVE_INFINITY) ||
      a.key.localeCompare(b.key)
    );
  });

  const lines = ["## Suggested work order"];
  if (!entries.length) lines.push("No actionable findings need action.");
  for (const { items: group } of entries) {
    const reviewOnly = group.every(
      ({ finding }) => findingVerdict(finding) === "unverified",
    );
    lines.push(
      `- **${reviewOnly ? "Review evidence before deciding" : titleFor(group)}**`,
    );
    for (const item of group)
      lines.push(
        reviewOnly
          ? `  - ${item.finding.id} (${item.finding.severity})${item.repo ? ` (${item.repo})` : ""}: ${item.finding.title}. ${item.finding.observation}`
          : renderItem(item),
      );
    if (group.length > 1)
      lines.push("  - These estimates overlap; do not add them together.");
  }

  const quickWins = open.filter(
    ({ finding }) =>
      findingVerdict(finding) === "supported" &&
      finding.days &&
      finding.days.high <= 0.5,
  );
  lines.push("", "## Quick wins");
  if (!quickWins.length)
    lines.push("No findings have an estimate of half a day or less.");
  for (const item of quickWins)
    lines.push(
      `- ${item.finding.id} (${estimate(item.finding)}): ${item.finding.title}${item.repo ? ` (${item.repo})` : ""}`,
    );
  return lines;
}
