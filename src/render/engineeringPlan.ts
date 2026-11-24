import type { RepositoryCommand } from "../facts/commands.js";
import { findingVerdict } from "../findings/assessment.js";
import type { Finding } from "../findings/schema.js";
import {
  engineeringPlanningGuidance,
  type VerifiedEngineeringPlan,
} from "../llm/engineeringPlan.js";
import type { ProviderName } from "../llm/provider.js";
import type { SendableFile } from "../llm/redact.js";
import { renderWorkPlanAgentPrompt } from "./workPlanAgentPrompt.js";

export function renderEngineeringPlanAgentPrompt(
  repositoryName: string,
  files: SendableFile[],
  findings: Finding[],
  commands: RepositoryCommand[] = [],
): string {
  return renderWorkPlanAgentPrompt(repositoryName, files, findings, commands, {
    title: "Engineering Work Plan",
    guidance: [
      ...engineeringPlanningGuidance,
      "Return Markdown with Start here (up to three tasks), followed by the full ordered task backlog. Include every task field above in readable sections. Show documented command provenance and mark Execution unverified. Include a triage section for findings excluded from the work. These are instructions for the generated document; do not return raw JSON.",
    ],
  });
}

export function renderEngineeringPlan(
  plan: VerifiedEngineeringPlan,
  metadata: {
    repo: string;
    commit: string;
    provider: ProviderName;
    model: string;
  },
  findings: Finding[] = [],
): string {
  const lines = [
    `# Engineering work plan: ${metadata.repo}`,
    "",
    plan.summary,
    "",
    "## Start here",
    "",
  ];
  if (!plan.tasks.length)
    lines.push(
      "No actionable tasks survived validation. Review triage and the generation record before drawing conclusions.",
    );
  else
    for (const task of plan.tasks.slice(0, 3))
      lines.push(
        `- **${task.id}: ${task.title}** [${task.kind}] — ${task.days.low}–${task.days.high} engineer-days${task.dependsOn.length ? `; after ${task.dependsOn.join(", ")}` : ""}.`,
      );
  lines.push("", "## Task backlog");
  for (const task of plan.tasks) {
    lines.push(
      "",
      `### ${task.id}: ${task.title}`,
      "",
      task.text,
      "",
      `- Kind: ${task.kind}`,
      `- Findings: ${task.findingIds.join(", ")}`,
      `- Estimated effort: ${task.days.low}–${task.days.high} engineer-days (effort, not calendar time)`,
      `- Prerequisites: ${task.dependsOn.join(", ") || "none"}`,
      "",
      "Evidence:",
    );
    for (const source of task.sources)
      lines.push(`- \`${source.path}${source.line ? `:${source.line}` : ""}\``);
    lines.push("", "Implementation steps:");
    task.steps.forEach((step, index) => {
      lines.push(`${index + 1}. ${step}`);
    });
    lines.push("", "Acceptance criteria:");
    for (const criterion of task.acceptanceCriteria)
      lines.push(`- [ ] ${criterion}`);
    lines.push("", "Validation commands — Execution unverified:");
    if (!task.validationCommands.length)
      lines.push(
        "No suitable documented command was retained. Use the manual acceptance criteria; no execution result is claimed.",
      );
    for (const command of task.validationCommands)
      lines.push(
        `- \`${command.command}\` (cwd: \`${command.cwd}\`; documented in \`${command.source.path}:${command.source.line}\`).`,
      );
  }
  lines.push("", "## Triage");
  const scheduled = new Set(plan.tasks.flatMap((task) => task.findingIds));
  const triage = findings.filter((finding) => !scheduled.has(finding.id));
  if (!triage.length)
    lines.push("No findings remain outside the task backlog.");
  for (const finding of triage)
    lines.push(
      `- ${finding.id} (${findingVerdict(finding)}): ${finding.assessment?.reason ?? "No deterministic assessment; verify before acting."}`,
    );
  lines.push(
    "",
    "## Review",
    "These tasks and effort estimates are AI-generated recommendations. Source checks and deterministic assessments do not prove semantic correctness or successful execution. Review each task and its prerequisites before implementation.",
    "",
    `Generated for commit \`${metadata.commit}\` using ${metadata.provider} model \`${metadata.model}\`.`,
  );
  return lines.join("\n");
}
