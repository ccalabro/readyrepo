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
        `- **${task.title}** (${task.findingIds.join(", ")}; ${task.days.low}–${task.days.high} engineer-days): ${task.text}`,
      );
      for (const source of task.sources)
        lines.push(
          `  - Evidence: \`${source.path}${source.line ? `:${source.line}` : ""}\``,
        );
    }
  }
  lines.push(
    "",
    "## Review",
    "This plan and its effort estimates are AI-generated recommendations. Verify the evidence, dependencies, and estimates with the team before scheduling work.",
    "",
    `Generated for commit \`${metadata.commit}\` using ${metadata.provider} model \`${metadata.model}\`.`,
  );
  return lines.join("\n");
}
