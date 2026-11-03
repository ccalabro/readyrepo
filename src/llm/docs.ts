import type { Finding } from "../findings/schema.js";
import { generateStructured, type LlmProvider } from "./provider.js";
import type { SendableFile } from "./redact.js";
import type { RepositoryGraph } from "./repositoryGraph.js";
import { providerOnboardingSchema } from "./schemas.js";

function compactGraphSummary(
  files: SendableFile[],
  graph: RepositoryGraph,
): string {
  const selectedPaths = new Set(files.map(({ path }) => path));
  return JSON.stringify({
    files: graph.files
      .filter(({ path }) => selectedPaths.has(path))
      .map(({ path, category, title, headings }) => ({
        path,
        category,
        ...(title ? { title } : {}),
        headings: headings.slice(0, 8),
      })),
    edges: graph.edges
      .filter(
        ({ from, to }) => selectedPaths.has(from) && selectedPaths.has(to),
      )
      .slice(0, 40),
    serviceCandidates: graph.serviceCandidates.flatMap((candidate) => {
      const evidence = candidate.evidence
        .filter(({ path }) => selectedPaths.has(path))
        .sort((a, b) => {
          const rank = (signal: string) =>
            signal.startsWith("dependency or SDK reference")
              ? 0
              : signal.startsWith("environment variable")
                ? 1
                : signal.startsWith("repository reference")
                  ? 2
                  : 3;
          return (
            rank(a.signal) - rank(b.signal) || a.path.localeCompare(b.path)
          );
        });
      if (!evidence.length) return [];
      return {
        name: candidate.name,
        status: "candidate; verify whether this integration is active",
        evidence: evidence.slice(0, 1),
        additionalEvidence: Math.max(0, evidence.length - 1),
      };
    }),
  });
}

export function buildOnboardingPrompt(
  files: SendableFile[],
  findings: Finding[],
  includeDecisions: boolean,
  graph: RepositoryGraph,
) {
  return [
    "Return only the requested structured onboarding document data. Every descriptive claim must cite existing paths and, when useful, line numbers.",
    "Flows must have 1–3 steps with exact path and line citations. Choose 8–15 existing files in a useful first-week reading path. First tasks must use only the supplied finding IDs.",
    "Name external services and environment variable names only when evidenced in the supplied files or repository map. Treat detected service references as candidates, not proof of active production use. Do not invent commands or claims. The caller will verify every citation and drop unsupported claims.",
    includeDecisions
      ? "Return 3–6 inferred decision records, each with at least two cited files. Mark no decision as certain."
      : "Return an empty decisions array.",
    `Findings: ${JSON.stringify(findings.map(({ id, title, severity }) => ({ id, title, severity })))}`,
    `Repository map: ${compactGraphSummary(files, graph)}`,
    `Repository files: ${JSON.stringify(files)}`,
  ].join("\n\n");
}

export async function generateOnboardingContent(
  provider: LlmProvider,
  files: SendableFile[],
  findings: Finding[],
  includeDecisions: boolean,
  graph: RepositoryGraph,
) {
  return generateStructured(
    provider,
    providerOnboardingSchema,
    buildOnboardingPrompt(files, findings, includeDecisions, graph),
  );
}
