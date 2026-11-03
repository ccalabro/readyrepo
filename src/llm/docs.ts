import type { Finding } from "../findings/schema.js";
import { generateStructured, type LlmProvider } from "./provider.js";
import type { SendableFile } from "./redact.js";
import { providerOnboardingSchema } from "./schemas.js";

export function buildOnboardingPrompt(
  files: SendableFile[],
  findings: Finding[],
  includeDecisions: boolean,
) {
  return [
    "Return only the requested structured onboarding document data. Every descriptive claim must cite existing paths and, when useful, line numbers.",
    "Flows must have 1–3 steps with exact path and line citations. Choose 8–15 existing files in a useful first-week reading path. First tasks must use only the supplied finding IDs.",
    "Name external services and environment variable names only when evidenced in the supplied files. Do not invent commands or claims. The caller will verify every citation and drop unsupported claims.",
    includeDecisions
      ? "Return 3–6 inferred decision records, each with at least two cited files. Mark no decision as certain."
      : "Return an empty decisions array.",
    `Findings: ${JSON.stringify(findings.map(({ id, title, severity }) => ({ id, title, severity })))}`,
    `Repository files: ${JSON.stringify(files)}`,
  ].join("\n\n");
}

export async function generateOnboardingContent(
  provider: LlmProvider,
  files: SendableFile[],
  findings: Finding[],
  includeDecisions: boolean,
) {
  return generateStructured(
    provider,
    providerOnboardingSchema,
    buildOnboardingPrompt(files, findings, includeDecisions),
  );
}
