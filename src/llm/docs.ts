import { findingVerdict } from "../findings/assessment.js";
import type { Finding } from "../findings/schema.js";
import { maxGenerationPromptChars } from "./context.js";
import { generateStructured, type LlmProvider } from "./provider.js";
import type { ReadingPack, ReadingRole } from "./readingPack.js";
import { selectReadingPack } from "./readingPack.js";
import type { SendableFile } from "./redact.js";
import type { RepositoryGraph } from "./repositoryGraph.js";
import { providerOnboardingSchema } from "./schemas.js";

const truncationNote = "\n[truncated for provider context]";
const shortenOrder: ReadingRole[] = [
  "spec",
  "service-guide",
  "docs-entry",
  "composition-root",
  "runtime-entry",
  "root-guide",
];
const graphFileLimit = 60;
const graphEdgeLimit = 80;
const graphServiceLimit = 16;
const graphEvidenceLimit = 2;
const graphSummaryCharLimit = 10_000;

function compactGraphSummary(
  graph: RepositoryGraph,
  selectedFiles: SendableFile[] = [],
): string {
  const graphPaths = new Set(graph.files.map(({ path }) => path));
  const selectedPaths = selectedFiles
    .map(({ path }) => path)
    .filter((path) => graphPaths.has(path));
  const neighbors = new Set(
    graph.edges
      .filter(
        (edge) =>
          edge.kind === "import" &&
          (selectedPaths.includes(edge.from) ||
            selectedPaths.includes(edge.to)),
      )
      .flatMap((edge) =>
        selectedPaths.includes(edge.from) ? [edge.to] : [edge.from],
      ),
  );
  const prioritized = [
    ...new Set([...selectedPaths, ...[...neighbors].sort()]),
  ];
  const byPath = new Map(graph.files.map((file) => [file.path, file]));
  const summaryFiles = [
    ...prioritized.flatMap((path) => {
      const file = byPath.get(path);
      return file ? [file] : [];
    }),
    ...graph.files.filter((file) => !prioritized.includes(file.path)),
  ].slice(0, graphFileLimit);
  const summaryPaths = new Set(summaryFiles.map(({ path }) => path));
  const services = graph.serviceCandidates
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, graphServiceLimit);
  const summary = {
    files: summaryFiles.map(({ path, category, title, headings }) => ({
      path,
      category,
      ...(title ? { title: title.slice(0, 160) } : {}),
      headings: headings.slice(0, 4).map((heading) => heading.slice(0, 120)),
    })),
    edges: graph.edges
      .filter(({ from, to }) => summaryPaths.has(from) && summaryPaths.has(to))
      .sort(
        (a, b) =>
          Number(!selectedPaths.includes(a.from)) -
            Number(!selectedPaths.includes(b.from)) ||
          a.from.localeCompare(b.from) ||
          a.to.localeCompare(b.to),
      )
      .slice(0, graphEdgeLimit),
    serviceCandidates: services.flatMap((candidate) => {
      const evidence = candidate.evidence
        .filter(({ path }) => graphPaths.has(path))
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
        status: evidence.every(({ signal }) =>
          signal.startsWith("reference-only:"),
        )
          ? "reference-only; mention appears only in tests or review/tooling files"
          : "candidate; verify whether this integration is active",
        evidence: evidence.slice(0, graphEvidenceLimit),
        additionalEvidence: Math.max(0, evidence.length - graphEvidenceLimit),
      };
    }),
    omitted: {
      files: Math.max(0, graph.files.length - summaryFiles.length),
      services: Math.max(0, graph.serviceCandidates.length - graphServiceLimit),
    },
  };
  // Graph annotations must not evict the actual guide/runtime reading bodies.
  const selected = new Set(selectedPaths);
  while (
    JSON.stringify(summary).length > graphSummaryCharLimit &&
    summary.files.some((file) => !selected.has(file.path))
  ) {
    let index = summary.files.length - 1;
    while (index >= 0 && selected.has(summary.files[index]?.path ?? ""))
      index -= 1;
    summary.files.splice(index, 1);
    const kept = new Set(summary.files.map((file) => file.path));
    summary.edges = summary.edges.filter(
      (edge) => kept.has(edge.from) && kept.has(edge.to),
    );
    summary.omitted.files = graph.files.length - summary.files.length;
  }
  while (
    JSON.stringify(summary).length > graphSummaryCharLimit &&
    summary.edges.length
  )
    summary.edges.pop();
  while (
    JSON.stringify(summary).length > graphSummaryCharLimit &&
    summary.serviceCandidates.length
  ) {
    summary.serviceCandidates.pop();
    summary.omitted.services =
      graph.serviceCandidates.length - summary.serviceCandidates.length;
  }
  return JSON.stringify(summary);
}

export function buildOnboardingPrompt(
  files: SendableFile[],
  findings: Finding[],
  includeDecisions: boolean,
  graph: RepositoryGraph,
) {
  const readingPack = selectReadingPack(files, graph);
  const supported = findings.filter(
    (finding) => findingVerdict(finding) === "supported",
  );
  const triage = findings.filter(
    (finding) => findingVerdict(finding) !== "supported",
  );
  const findingContext = ({
    id,
    title,
    severity,
    source,
    observation,
    evidence,
    assessment,
  }: Finding) => ({
    id,
    title,
    severity,
    source,
    observation,
    evidence,
    assessment: assessment ?? {
      verdict: "unverified",
      reason: "No deterministic assessment is recorded.",
      evidence: [],
    },
  });
  return [
    "Return only the requested structured onboarding document data. Every descriptive claim must cite existing paths and, when useful, line numbers. Prefer the supplied deterministic reading paths and do not infer a runtime entry when none is selected.",
    "Flows must have 1–3 steps with exact path and line citations. Choose 4–6 existing files for the reading path. Start with the repository guide (README, AGENTS.md, or CLAUDE.md), then the runtime entry point, then one domain flow. Do not include review-bot config, ticket specs, or workflow tooling unless that file is the repository's architecture guide.",
    "Finding-backed chores are Suggested fixes, not the orientation path. First tasks must use only the supplied finding IDs.",
    "Only findings with deterministic supported assessment may become Suggested fixes. Treat unverified findings as review items and false-positive or not-applicable findings as Triage; never turn them into chores. AI verdicts do not change assessment. Citation/path validation and static assessment are not semantic proof.",
    readingPack.missingRuntime
      ? "No credible runtime entry was found in the maintained source files; do not invent one."
      : "A statically selected runtime entry is included as a reading aid, not as evidence of successful runtime behavior.",
    "Name external services and environment variable names only when evidenced in the supplied files or repository map. Treat detected service references as candidates, not proof of active production use. Do not invent commands or claims. The caller will verify every citation and drop unsupported claims.",
    includeDecisions
      ? "Return 3–6 inferred decision records, each with at least two cited files. Mark no decision as certain."
      : "Return an empty decisions array.",
    supported.length
      ? "Populate firstTasks only from Allowed suggested fixes. A short or empty list is valid; do not add tasks to reach a quota."
      : "Return firstTasks: []. There are no supported suggested fixes. Keep review leads in Triage; do not invent replacement chores.",
    `Allowed suggested fixes: ${JSON.stringify(supported.map((finding) => ({ ...findingContext(finding), remediation: finding.remediation })))}`,
    `Triage findings (not tasks): ${JSON.stringify(triage.map(findingContext))}`,
    `Repository map: ${compactGraphSummary(graph, files)}`,
    `Repository files: ${JSON.stringify(files)}`,
  ].join("\n\n");
}

export function filterSupportedFirstTasks<T extends { findingId: string }>(
  tasks: T[],
  findings: Finding[],
): { tasks: T[]; dropped: Array<{ claim: string; reason: string }> } {
  const byId = new Map(findings.map((finding) => [finding.id, finding]));
  const dropped: Array<{ claim: string; reason: string }> = [];
  const accepted = tasks.filter((task) => {
    const finding = byId.get(task.findingId);
    if (finding && findingVerdict(finding) === "supported") return true;
    dropped.push({
      claim: String(task.findingId).slice(0, 100),
      reason: finding
        ? `Suggested fix removed because finding assessment is ${findingVerdict(finding)}; review it in Triage.`
        : "Suggested fix removed because its finding ID is unknown.",
    });
    return false;
  });
  return { tasks: accepted, dropped };
}

export function fitReadingPack(
  pack: ReadingPack,
  findings: Finding[],
  includeDecisions: boolean,
  graph: RepositoryGraph,
): { files: SendableFile[]; truncatedPaths: string[] } {
  const files = pack.files.map((file) => ({ ...file }));
  if (
    buildOnboardingPrompt([], findings, includeDecisions, graph).length >
    maxGenerationPromptChars
  )
    throw new Error(
      "The findings and repository graph alone exceed the 32,000-character provider input limit.",
    );
  const promptLength = () =>
    buildOnboardingPrompt(
      files.map(({ path, content }) => ({ path, content })),
      findings,
      includeDecisions,
      graph,
    ).length;
  const truncatedPaths: string[] = [];
  for (const role of shortenOrder) {
    if (promptLength() <= maxGenerationPromptChars) break;
    const file = files.find((item) => item.role === role);
    if (!file || file.content.length === 0) continue;
    const original = file.content;
    let low = 0;
    let high = original.length;
    let best: number | undefined;
    while (low <= high) {
      const length = Math.floor((low + high) / 2);
      file.content =
        length < original.length
          ? `${original.slice(0, length)}${truncationNote}`
          : original;
      if (promptLength() <= maxGenerationPromptChars) {
        best = length;
        low = length + 1;
      } else {
        high = length - 1;
      }
    }
    if (best === undefined) {
      file.content = truncationNote;
      truncatedPaths.push(file.path);
    } else if (best < original.length) {
      file.content = `${original.slice(0, best)}${truncationNote}`;
      truncatedPaths.push(file.path);
    } else {
      file.content = original;
    }
  }
  for (const role of [...shortenOrder].reverse()) {
    if (promptLength() <= maxGenerationPromptChars) break;
    const index = files.findIndex((item) => item.role === role);
    if (index < 0) continue;
    const [removed] = files.splice(index, 1);
    if (removed && !truncatedPaths.includes(removed.path))
      truncatedPaths.push(removed.path);
  }
  if (promptLength() > maxGenerationPromptChars)
    throw new Error(
      "The prompt scaffolding exceeds the 32,000-character provider input limit after omitting optional reading files.",
    );
  return {
    files: files.map(({ path, content }) => ({ path, content })),
    truncatedPaths,
  };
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
