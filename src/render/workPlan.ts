import { findingVerdict } from "../findings/assessment.js";
import type { Finding } from "../findings/schema.js";
import type { WorkPlan } from "../llm/plan.js";
import type { ProviderName } from "../llm/provider.js";

interface WorkPlanMetadata {
  repo: string;
  commit: string;
  provider: ProviderName;
  model: string;
}

const phases = [
  ["Days 1–30", "days1to30"],
  ["Days 31–60", "days31to60"],
  ["Days 61–90", "days61to90"],
] as const;

export function renderWorkPlan(
  plan: WorkPlan,
  metadata: WorkPlanMetadata,
  findings: Finding[] = [],
): string {
  const lines = [
    `# 30/60/90-day work plan: ${metadata.repo}`,
    "",
    plan.summary,
  ];
  for (const [title, key] of phases) {
    lines.push("", `## ${title}`);
    const tasks = plan.phases[key];
    if (!tasks.length) {
      lines.push(
        "No work is scheduled in this window based on the current findings.",
      );
      continue;
    }
    for (const task of tasks) {
      lines.push(
        `- **${task.title}** [${task.kind}] (${task.findingIds.join(", ")}; ${task.days.low}–${task.days.high} engineer-days): ${task.text}`,
      );
      if (key !== "days1to30")
        lines.push(`  - Scheduling reason: ${task.schedulingReason}`);
      for (const source of task.sources)
        lines.push(
          `  - Evidence: \`${source.path}${source.line ? `:${source.line}` : ""}\``,
        );
    }
  }
  lines.push("", "## Triage");
  const triage = findings.filter(
    (finding) => findingVerdict(finding) !== "supported",
  );
  if (triage.length) {
    for (const finding of triage)
      lines.push(
        `- ${finding.id} (${findingVerdict(finding)}): ${finding.assessment?.reason ?? "No deterministic assessment is recorded; verify before acting."}`,
      );
  } else {
    lines.push("No findings require review outside the scheduled tasks.");
  }
  lines.push(
    "",
    "## Review",
    "This plan and its effort estimates are AI-generated recommendations. Citation/path validation and static assessment do not prove semantic correctness. Verify the evidence, dependencies, and estimates with the team before scheduling work.",
    "",
    `Generated for commit \`${metadata.commit}\` using ${metadata.provider} model \`${metadata.model}\`.`,
  );
  return lines.join("\n");
}
