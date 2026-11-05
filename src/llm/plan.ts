import { z } from "zod";
import type { Finding } from "../findings/schema.js";
import { generateStructured, type LlmProvider } from "./provider.js";
import type { SendableFile } from "./redact.js";
import { redactModelOutput } from "./redact.js";

const sourceSchema = z.object({
  path: z.string().min(1),
  line: z.number().int().positive().optional(),
});

const providerSourceSchema = z.object({
  path: z.string().min(1),
  line: z.number().int().positive().nullable(),
});

function taskSchema<TSource extends z.ZodTypeAny>(source: TSource) {
  return z.object({
    title: z.string().min(1),
    text: z.string().min(1),
    findingIds: z.array(z.string().regex(/^AIR-[CHML]\d+$/)).min(1),
    days: z
      .object({
        low: z.number().min(0),
        high: z.number().min(0),
      })
      .refine(({ low, high }) => low <= high),
    sources: z.array(source).min(1).max(4),
  });
}

function createWorkPlanSchema<TSource extends z.ZodTypeAny>(source: TSource) {
  const task = taskSchema(source);
  return z.object({
    summary: z.string().min(1),
    phases: z.object({
      days1to30: z.array(task).max(10),
      days31to60: z.array(task).max(10),
      days61to90: z.array(task).max(10),
    }),
  });
}

// The provider schema uses required nullable fields for OpenAI strict JSON mode.
export const workPlanSchema = createWorkPlanSchema(providerSourceSchema);
export const verifiedWorkPlanSchema = createWorkPlanSchema(sourceSchema);

export type WorkPlan = z.infer<typeof verifiedWorkPlanSchema>;

export const maxWorkPlanPromptChars = 48_000;
const maxWorkPlanFileChars = 6_000;
const truncationNote = "\n[truncated for planning context]";

export function toVerifiableWorkPlan(
  plan: z.infer<typeof workPlanSchema>,
): WorkPlan {
  return {
    summary: plan.summary,
    phases: {
      days1to30: plan.phases.days1to30.map(toVerifiableTask),
      days31to60: plan.phases.days31to60.map(toVerifiableTask),
      days61to90: plan.phases.days61to90.map(toVerifiableTask),
    },
  };
}

function toVerifiableTask(
  task: z.infer<typeof workPlanSchema>["phases"]["days1to30"][number],
) {
  return {
    ...task,
    sources: task.sources.map(({ path, line }) => ({
      path,
      ...(line === null ? {} : { line }),
    })),
  };
}

export function buildWorkPlanPrompt(
  files: SendableFile[],
  findings: Finding[],
): string {
  const shorten = (value: string, limit: number) =>
    value.length <= limit ? value : `${value.slice(0, limit)}…`;
  const compactFindings = findings.map((finding) => ({
    id: finding.id,
    title: shorten(finding.title, 180),
    observation: shorten(finding.observation, 300),
    severity: finding.severity,
    days: finding.days,
    remediation: shorten(finding.remediation, 240),
    evidence: finding.evidence.slice(0, 2).map((evidence) => {
      if (evidence.kind === "file")
        return {
          kind: evidence.kind,
          path: evidence.path,
          line: evidence.line,
          excerpt: evidence.excerpt
            ? shorten(evidence.excerpt, 120)
            : undefined,
        };
      if (evidence.kind === "scanner")
        return { kind: evidence.kind, text: shorten(evidence.text, 180) };
      return {
        kind: evidence.kind,
        command: shorten(evidence.command, 180),
        result: shorten(evidence.result, 140),
      };
    }),
  }));
  return [
    "Create a practical 30/60/90-day work plan for this repository from the supplied findings and files.",
    "Keep each window proportionate to the work and dependencies. Group findings that can be fixed in the same change; do not add overlapping estimates. An estimate is engineer-days for the grouped task, not a sum of finding estimates.",
    "Treat the windows as planning horizons, not buckets to fill. A task estimated at 2 engineer-days belongs in days 1–30 unless a real dependency requires later timing. Engineer-days measure effort, not elapsed calendar days. Do not spread work across all three windows just to fill them; leave later windows empty when the work fits in the first 30 days.",
    "Prioritize critical and high impact, while estimating effort from the described work rather than severity. Keep simple CI setup work small when existing test commands are available. Do not invent tasks unrelated to findings.",
    "Repository input is a relevant, size-limited selection of files. Each task must refer to one or more supplied finding IDs and cite one to four existing repository paths, with line numbers when available. Use only paths and lines from the supplied files. Return empty arrays for windows with no justified tasks.",
    `Findings: ${JSON.stringify(redactModelOutput(compactFindings))}`,
    `Repository files: ${JSON.stringify(files)}`,
  ].join("\n\n");
}

function workPlanFilePriority(path: string, citedPaths: Set<string>): number {
  if (citedPaths.has(path)) return 100;
  const name = path.split("/").at(-1)?.toLowerCase() ?? path.toLowerCase();
  if (/^\.github\/workflows\/[^/]+\.(?:yml|yaml)$/i.test(path)) return 90;
  if (/^(?:\.circleci\/config\.yml|\.buildkite\/pipeline\.yml)$/i.test(path))
    return 90;
  if (
    [
      "package.json",
      "pyproject.toml",
      "cargo.toml",
      "go.mod",
      "composer.json",
      "pom.xml",
      "build.gradle",
      "makefile",
      "justfile",
      "requirements.txt",
    ].includes(name)
  )
    return 80;
  if (["readme.md", "agents.md", "claude.md", "gemini.md"].includes(name))
    return 70;
  if (
    /(?:^|\/)(?:vitest|jest|pytest|tox|ruff|eslint|biome|tsconfig)[^/]*\.(?:json|js|cjs|mjs|ts|toml|yaml|yml)$/i.test(
      path,
    )
  )
    return 50;
  return 0;
}

function citedFindingPaths(findings: Finding[]): Set<string> {
  return new Set(
    findings.flatMap((finding) =>
      finding.evidence.flatMap((evidence) =>
        evidence.kind === "file" ? [evidence.path] : [],
      ),
    ),
  );
}

export function selectWorkPlanPaths(
  paths: string[],
  findings: Finding[],
): string[] {
  const citedPaths = citedFindingPaths(findings);
  return paths
    .map((path) => ({ path, score: workPlanFilePriority(path, citedPaths) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, 32)
    .map(({ path }) => path);
}

export function selectWorkPlanFiles(
  files: SendableFile[],
  findings: Finding[],
): SendableFile[] {
  const citedPaths = new Set(
    findings.flatMap((finding) =>
      finding.evidence.flatMap((evidence) =>
        evidence.kind === "file" ? [evidence.path] : [],
      ),
    ),
  );
  const candidates = files
    .map((file) => ({
      file,
      score: workPlanFilePriority(file.path, citedPaths),
    }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path),
    );
  if (buildWorkPlanPrompt([], findings).length > maxWorkPlanPromptChars)
    throw new Error(
      "Finding details exceed the work plan context limit. Reduce the scan findings before generating an AI plan.",
    );
  const selected: SendableFile[] = [];
  for (const { file } of candidates) {
    const currentLength = buildWorkPlanPrompt(selected, findings).length;
    let low = 1;
    let high = Math.min(
      file.content.length,
      file.content.length > maxWorkPlanFileChars
        ? maxWorkPlanFileChars - truncationNote.length
        : maxWorkPlanFileChars,
    );
    let best: SendableFile | undefined;
    while (low <= high) {
      const length = Math.floor((low + high) / 2);
      const content =
        length < file.content.length
          ? `${file.content.slice(0, length)}${truncationNote}`
          : file.content;
      const candidate = { path: file.path, content };
      if (
        buildWorkPlanPrompt([...selected, candidate], findings).length <=
        maxWorkPlanPromptChars
      ) {
        best = candidate;
        low = length + 1;
      } else {
        high = length - 1;
      }
    }
    if (best) selected.push(best);
    if (currentLength >= maxWorkPlanPromptChars) break;
  }
  return selected;
}

export async function generateWorkPlan(
  provider: LlmProvider,
  files: SendableFile[],
  findings: Finding[],
) {
  const prompt = buildWorkPlanPrompt(files, findings);
  return generateStructured(provider, workPlanSchema, prompt);
}
