import type { Finding } from "../findings/schema.js";
import { generateStructured, type LlmProvider } from "./provider.js";
import type { SendableFile } from "./redact.js";
import { providerAgentAdditionSchema } from "./schemas.js";

export function buildAgentAdditionsPrompt(
  files: SendableFile[],
  deterministic: Map<string, string>,
  findings: Finding[],
) {
  return [
    "Return only the requested structured object. Suggest only concrete repository conventions, boundaries, Claude-specific notes, or scoped Cursor rules supported by cited files.",
    "Each claim must cite one or more exact repository-relative paths and, when possible, line numbers. Do not invent commands, paths, secrets, or facts.",
    "The deterministic Commands, Boundaries, and Before you finish sections are authoritative. Do not propose replacements for commands.",
    "Candidate commands — confirm before use are inferred only; never move them into required checks or describe them as documented.",
    "Cursor rules must be genuinely scoped, use narrow globs, and never set alwaysApply.",
    `Verified findings: ${JSON.stringify(findings.map(({ id, title, severity }) => ({ id, title, severity })))}`,
    `Deterministic files: ${JSON.stringify([...deterministic])}`,
    `Repository files: ${JSON.stringify(files)}`,
  ].join("\n\n");
}

export async function generateAgentAdditions(
  provider: LlmProvider,
  files: SendableFile[],
  deterministic: Map<string, string>,
  findings: Finding[],
) {
  return generateStructured(
    provider,
    providerAgentAdditionSchema,
    buildAgentAdditionsPrompt(files, deterministic, findings),
  );
}
