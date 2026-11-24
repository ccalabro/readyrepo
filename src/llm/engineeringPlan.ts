import { z } from "zod";
import type { RepositoryCommand } from "../facts/commands.js";
import type { RepoContext } from "../facts/repoContext.js";
import type { Finding } from "../findings/schema.js";
import {
  buildWorkPlanPrompt,
  type DroppedPlanTask,
  validateWorkPlanAssessments,
} from "./plan.js";
import { generateStructured, type LlmProvider } from "./provider.js";
import type { SendableFile } from "./redact.js";
import { verifyCitations } from "./verifier.js";

const taskId = z.string().regex(/^TASK-[1-9]\d*$/);
const engineeringTaskSchema = z.object({
  id: taskId,
  title: z.string().min(1),
  text: z.string().min(1),
  kind: z.enum(["verify", "remediate"]),
  findingIds: z.array(z.string().regex(/^AIR-[CHML]\d+$/)).min(1),
  days: z
    .object({ low: z.number().min(0), high: z.number().min(0) })
    .refine(({ low, high }) => low <= high),
  sources: z
    .array(
      z.object({
        path: z.string().min(1),
        line: z.number().int().positive().nullable(),
      }),
    )
    .min(1)
    .max(4),
  steps: z.array(z.string().min(1)).min(1).max(12),
  acceptanceCriteria: z.array(z.string().min(1)).min(1).max(8),
  dependsOn: z.array(taskId).max(19),
  validationCommands: z
    .array(z.object({ command: z.string().min(1), cwd: z.string().min(1) }))
    .max(8),
});

// All provider properties are required, including nullable citation lines.
export const engineeringPlanSchema = z.object({
  summary: z.string().min(1),
  tasks: z.array(engineeringTaskSchema).max(20),
});
export type EngineeringTask = z.infer<typeof engineeringTaskSchema>;
export type EngineeringPlan = z.infer<typeof engineeringPlanSchema>;
export type VerifiedEngineeringTask = Omit<
  EngineeringTask,
  "sources" | "validationCommands"
> & {
  sources: Array<{ path: string; line?: number | undefined }>;
  validationCommands: RepositoryCommand[];
};
export interface VerifiedEngineeringPlan {
  summary: string;
  tasks: VerifiedEngineeringTask[];
}

export const engineeringPlanningGuidance = [
  "Create a practical engineering work plan from the supplied findings and files. Return a summary and at most 20 focused tasks, each suitable for one reviewable change or investigation. Do not assign calendar windows.",
  "Each task requires id (TASK-1, TASK-2, ...), title, text (problem and desired outcome), kind, findingIds, days (low/high engineer-days), sources, steps (ordered concrete implementation steps), acceptanceCriteria (observable completion checks), dependsOn (task IDs, empty when independent), and validationCommands (command and cwd, empty when none are supported).",
  "Prioritize by consequence, dependencies, and effort; identify up to three starting tasks. Group findings addressed by the same change without double-counting effort. Do not invent tasks to fill the plan; return an empty tasks array when no work is justified.",
  "Use kind=remediate only when every linked finding has deterministic verdict supported; use kind=verify for unverified findings. Never schedule false-positive or not-applicable findings. HYG-05, READY-04 and CTX-03 permit verification only until owner policy or actual need is established. Do not override scan assessments.",
  "Every task must cite supplied finding IDs and one to four existing repository-relative source paths, with line numbers when available (null otherwise). Describe affected files in the implementation steps, distinguishing proposed new files from existing evidence. Base concrete changes on supplied evidence; when the exact change is uncertain, investigate rather than invent an implementation.",
  "Acceptance criteria must be specific to the task and distinguish static checks from execution. Include validationCommands only when the exact command and working directory occur in the supplied documented command inventory. Never invent flags, scripts, execution results, or passing tests. Execution is unverified. If no suitable command is supplied, leave the array empty and explain the manual completion check.",
  "Dependencies must reference existing task IDs, contain no cycles, and name actual prerequisites. Each task must include enough evidence, steps, completion checks and prerequisite IDs for a coding agent to work from that task and its prerequisites.",
];

export function buildEngineeringPlanPrompt(
  files: SendableFile[],
  findings: Finding[],
  commands: RepositoryCommand[] = [],
): string {
  return buildWorkPlanPrompt(
    files,
    findings,
    commands,
    engineeringPlanningGuidance,
  );
}

export async function generateEngineeringPlan(
  provider: LlmProvider,
  files: SendableFile[],
  findings: Finding[],
  commands: RepositoryCommand[] = [],
) {
  return generateStructured(
    provider,
    engineeringPlanSchema,
    buildEngineeringPlanPrompt(files, findings, commands),
  );
}

export function validateEngineeringPlan(
  plan: EngineeringPlan,
  findings: Finding[],
  commands: RepositoryCommand[],
  invalidTaskIds: Set<string> = new Set(),
): { plan: VerifiedEngineeringPlan; dropped: DroppedPlanTask[] } {
  const byId = new Map(plan.tasks.map((task) => [task.id, task]));
  if (byId.size !== plan.tasks.length)
    throw new Error("Generated plan contains duplicate task IDs.");
  const findingById = new Map(findings.map((finding) => [finding.id, finding]));
  for (const task of plan.tasks)
    for (const id of task.findingIds)
      if (!findingById.has(id))
        throw new Error(`Generated plan refers to unknown finding ${id}.`);
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function visit(id: string): void {
    if (visiting.has(id))
      throw new Error("Generated plan contains cyclic task dependencies.");
    if (visited.has(id)) return;
    const task = byId.get(id);
    if (!task)
      throw new Error(`Generated plan refers to unknown prerequisite ${id}.`);
    visiting.add(id);
    for (const prerequisite of task.dependsOn) visit(prerequisite);
    visiting.delete(id);
    visited.add(id);
  }
  for (const task of plan.tasks) visit(task.id);

  const dropped: DroppedPlanTask[] = [];
  const kept = new Map<string, VerifiedEngineeringTask>();
  for (const task of plan.tasks) {
    if (invalidTaskIds.has(task.id)) continue;
    const sources = task.sources.map(({ path, line }) => ({
      path,
      ...(line === null ? {} : { line }),
    }));
    const assessed = validateWorkPlanAssessments(
      {
        summary: plan.summary,
        phases: {
          days1to30: [{ ...task, sources }],
          days31to60: [],
          days61to90: [],
        },
      },
      findings,
    );
    if (assessed.dropped.length) {
      dropped.push(
        ...assessed.dropped.map((entry) => ({
          ...entry,
          claim: `${task.id}: ${entry.claim}`,
        })),
      );
      continue;
    }
    const validationCommands: RepositoryCommand[] = [];
    for (const candidate of task.validationCommands) {
      const known = commands.find(
        (entry) =>
          entry.provenance === "documented" &&
          entry.command === candidate.command &&
          entry.cwd === candidate.cwd,
      );
      if (known) validationCommands.push(known);
      else
        dropped.push({
          claim: `${task.id}: validation command`,
          reason:
            "Not an exact supplied documented command and working directory; omitted. Use the task's manual acceptance criteria.",
        });
    }
    kept.set(task.id, { ...task, sources, validationCommands });
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, task] of kept)
      if (task.dependsOn.some((prerequisite) => !kept.has(prerequisite))) {
        kept.delete(id);
        dropped.push({
          claim: `${id}: ${task.title.slice(0, 140)}`,
          reason:
            "A prerequisite task was dropped; dependent work cannot be scheduled.",
        });
        changed = true;
      }
  }
  const severity = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  const rank = (task: VerifiedEngineeringTask) =>
    Math.min(
      ...task.findingIds.map(
        (id) => severity[findingById.get(id)?.severity ?? "Low"],
      ),
    );
  const tasks: VerifiedEngineeringTask[] = [];
  const ordered = new Set<string>();
  while (kept.size) {
    const ready = [...kept.values()]
      .filter((task) => task.dependsOn.every((id) => ordered.has(id)))
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          a.days.high - b.days.high ||
          a.id.localeCompare(b.id, undefined, { numeric: true }),
      );
    const next = ready[0];
    if (!next)
      throw new Error("Generated plan dependencies could not be ordered.");
    tasks.push(next);
    ordered.add(next.id);
    kept.delete(next.id);
  }
  return { plan: { summary: plan.summary, tasks }, dropped };
}

export async function verifyEngineeringPlan(
  plan: EngineeringPlan,
  context: RepoContext,
  findings: Finding[],
  commands: RepositoryCommand[],
  files: SendableFile[],
) {
  // Verify only citations here. Commands are checked against the exact supplied inventory,
  // rather than a looser search of unrelated repository documentation.
  const allowed = new Set(files.map(({ path }) => path));
  const scopedContext: RepoContext = {
    ...context,
    listFiles: async () =>
      (await context.listFiles()).filter((path) => allowed.has(path)),
  };
  const verified = await verifyCitations(
    plan.tasks.map((task) => ({
      id: task.id,
      text: `${task.id}: ${task.title}`,
      sources: task.sources.map(({ path, line }) => ({
        path,
        ...(line === null ? {} : { line }),
      })),
    })),
    scopedContext,
    findings.map(({ id }) => id),
  );
  const byId = new Map(verified.value.map((task) => [task.id, task.sources]));
  const invalidTaskIds = new Set(
    plan.tasks.filter((task) => !byId.has(task.id)).map(({ id }) => id),
  );
  const validated = validateEngineeringPlan(
    {
      ...plan,
      tasks: plan.tasks.map((task) => ({
        ...task,
        sources:
          byId
            .get(task.id)
            ?.map(({ path, line }) => ({ path, line: line ?? null })) ??
          task.sources,
      })),
    },
    findings,
    commands,
    invalidTaskIds,
  );
  return { ...validated, evidenceDropped: verified.dropped };
}
