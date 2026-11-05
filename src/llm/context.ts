import type { Finding } from "../findings/schema.js";
import type { SendableFile } from "./redact.js";
import type { GraphFileCategory, RepositoryGraph } from "./repositoryGraph.js";

export const maxGenerationPromptChars = 32_000;
const maxGenerationFiles = 32;
const maxGenerationFileChars = 6_000;
const maxCoverageFileChars = 4_000;
const maxServiceEvidenceFileChars = 2_500;
const maxToolingExcerptChars = 800;
const maxPriorityServiceFiles = 4;
const truncationNote = "\n[truncated for provider context]";

export interface DocumentationSelection {
  files: SendableFile[];
  categories: Record<GraphFileCategory, number>;
  truncatedPaths: string[];
}

function findingPaths(findings: Finding[]): Set<string> {
  return new Set(
    findings.flatMap((finding) =>
      finding.evidence.flatMap((evidence) =>
        evidence.kind === "file" ? [evidence.path] : [],
      ),
    ),
  );
}

function filePriority(path: string, citedPaths: Set<string>): number {
  if (citedPaths.has(path)) return 100;
  const normalized = path.toLowerCase();
  const name = normalized.split("/").at(-1) ?? normalized;
  if (
    /^(?:\.claude|\.specify|specs\/archive|node_modules|vendor|dist|build)\//.test(
      normalized,
    ) ||
    /(?:^|\/)(?:lock|\.lock)\./.test(normalized)
  )
    return 0;
  if (/^\.github\/workflows\/[^/]+\.(?:yml|yaml)$/.test(normalized)) return 85;
  if (
    /^(?:\.circleci\/config\.yml|\.buildkite\/pipeline\.yml)$/.test(normalized)
  )
    return 85;
  if (["readme.md", "agents.md", "claude.md", "gemini.md"].includes(name))
    return 80;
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
      "deno.json",
      "tsconfig.json",
    ].includes(name)
  )
    return 75;
  if (
    /(?:vitest|jest|pytest|tox|ruff|eslint|biome|tsconfig|vite|webpack|rollup)/.test(
      name,
    )
  )
    return 65;
  if (/^(?:docs|doc)\//.test(normalized)) return 60;
  if (/^(?:src|lib|app|server|api|dashboard|scripts)\//.test(normalized))
    return 45;
  if (/^(?:test|tests|__tests__)\//.test(normalized)) return 35;
  return 0;
}

export function selectContextFiles(
  files: SendableFile[],
  findings: Finding[],
  buildPrompt: (files: SendableFile[]) => string,
  promptLimit = maxGenerationPromptChars,
): SendableFile[] {
  const citedPaths = findingPaths(findings);
  const candidates = files
    .map((file) => ({ file, score: filePriority(file.path, citedPaths) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path))
    .slice(0, maxGenerationFiles);

  if (buildPrompt([]).length > promptLimit)
    throw new Error(
      `The repository findings and generation instructions exceed the ${promptLimit.toLocaleString()}-character input limit. Reduce the findings or request fewer generated details.`,
    );

  const selected: SendableFile[] = [];
  for (const { file } of candidates) {
    if (selected.length >= maxGenerationFiles) break;
    let low = 1;
    let high = Math.min(
      file.content.length,
      maxGenerationFileChars - truncationNote.length,
    );
    let best: SendableFile | undefined;
    while (low <= high) {
      const length = Math.floor((low + high) / 2);
      const content =
        length < file.content.length
          ? `${file.content.slice(0, length)}${truncationNote}`
          : file.content;
      const candidate = { path: file.path, content };
      if (buildPrompt([...selected, candidate]).length <= promptLimit) {
        best = candidate;
        low = length + 1;
      } else {
        high = length - 1;
      }
    }
    if (best) selected.push(best);
  }
  return selected;
}

function isReviewOrAgentTooling(path: string): boolean {
  const normalized = path.toLowerCase();
  const name = normalized.split("/").at(-1) ?? normalized;
  return (
    /^(?:\.claude|\.codex|\.cursor|\.specify|specs\/archive)\//.test(
      normalized,
    ) ||
    name === ".coderabbit.yaml" ||
    name === ".coderabbit.yml"
  );
}

function isReadme(path: string): boolean {
  return /^readme(?:\.[^/]*)?$/i.test(path.split("/").at(-1) ?? path);
}

function isProjectReadme(path: string, graph: RepositoryGraph): boolean {
  const directory = path.includes("/")
    ? path.slice(0, path.lastIndexOf("/"))
    : "";
  if (!directory) return true;
  const prefix = `${directory}/`;
  return graph.files.some(
    (file) =>
      file.path.startsWith(prefix) &&
      ["manifest", "source", "test"].includes(file.category),
  );
}

function documentationPriority(
  path: string,
  category: GraphFileCategory,
  linkedDocs: Set<string>,
  citedPaths: Set<string>,
  servicePaths: Set<string>,
  connectedSourcePaths: Set<string>,
  graph: RepositoryGraph,
): number {
  if (citedPaths.has(path)) return 130;
  if (isReviewOrAgentTooling(path)) return 0;
  const normalized = path.toLowerCase();
  const name = normalized.split("/").at(-1) ?? normalized;
  // Prioritize relevant service evidence within its category, while letting
  // round-robin selection reserve room for docs, manifests, and source files.
  if (servicePaths.has(path)) return 125;
  if (category === "docs") {
    if (linkedDocs.has(path)) return 115;
    if (["agents.md", "claude.md", "gemini.md"].includes(name)) return 110;
    if (isReadme(path) && !isProjectReadme(path, graph)) return 0;
    if (isReadme(path)) return path.includes("/") ? 90 : 112;
    if (
      /^(?:architecture|development|contributing|getting[-_]started)\./i.test(
        name,
      )
    )
      return 95;
    return 75;
  }
  if (category === "manifest") return 100;
  if (category === "config") return 90;
  if (category === "source") {
    if (connectedSourcePaths.has(path)) return 85;
    if (/(?:^|\/)(?:index|main|app|server|manage)\.[^.]+$/i.test(path))
      return 80;
    return 65;
  }
  if (category === "test") return 45;
  return 0;
}

function roundRobinByCategory<T extends { category: GraphFileCategory }>(
  files: T[],
): T[] {
  const categoryOrder: GraphFileCategory[] = [
    "docs",
    "manifest",
    "config",
    "source",
    "test",
    "other",
  ];
  const queues = new Map(
    categoryOrder.map((category) => [
      category,
      files.filter((file) => file.category === category),
    ]),
  );
  const ordered: T[] = [];
  while ([...queues.values()].some((queue) => queue.length > 0)) {
    for (const category of categoryOrder) {
      const file = queues.get(category)?.shift();
      if (file) ordered.push(file);
    }
  }
  return ordered;
}

function priorityServicePaths(graph: RepositoryGraph): Set<string> {
  const categories = new Map(
    graph.files.map((file) => [file.path, file.category]),
  );
  const bestPathByCandidate = graph.serviceCandidates.flatMap((candidate) => {
    const evidence = candidate.evidence
      .map((item) => {
        const category = categories.get(item.path);
        // Documentation can mention services as examples. Keep those candidates
        // in the graph summary, but only source/config/manifest evidence should
        // move a full file to the front of the provider context.
        if (isReviewOrAgentTooling(item.path))
          return { path: item.path, strength: 0 };
        const eligible = ["source", "manifest", "config"].includes(
          category ?? "",
        );
        const strength = !eligible
          ? 0
          : item.signal.startsWith("dependency or SDK reference")
            ? 100
            : item.signal.startsWith("environment variable")
              ? 90
              : category === "source"
                ? 80
                : category === "manifest"
                  ? 75
                  : category === "config"
                    ? 70
                    : 0;
        return { path: item.path, strength };
      })
      .filter(({ strength }) => strength > 0)
      .sort((a, b) => b.strength - a.strength || a.path.localeCompare(b.path));
    const best = evidence[0];
    return best ? [best] : [];
  });
  return new Set(
    bestPathByCandidate
      .sort((a, b) => b.strength - a.strength || a.path.localeCompare(b.path))
      .slice(0, maxPriorityServiceFiles)
      .map(({ path }) => path),
  );
}

export function selectDocumentationContext(
  files: SendableFile[],
  findings: Finding[],
  graph: RepositoryGraph,
  buildPrompt: (files: SendableFile[], graph: RepositoryGraph) => string,
): DocumentationSelection {
  const citedPaths = findingPaths(findings);
  const servicePaths = priorityServicePaths(graph);
  const linkedDocs = new Set(
    graph.edges
      .filter((edge) => edge.kind === "doc-link")
      .map((edge) => edge.to),
  );
  const connectedSourcePaths = new Set(
    graph.edges
      .filter((edge) => edge.kind === "import")
      .flatMap((edge) => [edge.from, edge.to]),
  );
  const sendableByPath = new Map(files.map((file) => [file.path, file]));
  const candidates = graph.files
    .map((graphFile) => {
      const file = sendableByPath.get(graphFile.path);
      return file
        ? {
            file,
            category: graphFile.category,
            score: documentationPriority(
              file.path,
              graphFile.category,
              linkedDocs,
              citedPaths,
              servicePaths,
              connectedSourcePaths,
              graph,
            ),
          }
        : undefined;
    })
    .filter((candidate): candidate is NonNullable<typeof candidate> =>
      Boolean(candidate && candidate.score > 0),
    )
    .sort(
      (a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path),
    );

  // Reserve one excerpt for repository docs, manifests, config, and source
  // before expanding any category. Then prioritize remaining service evidence
  // ahead of generic files such as tests.
  const coverageCategories: GraphFileCategory[] = [
    "docs",
    "manifest",
    "config",
    "source",
  ];
  const coverage = coverageCategories.flatMap((category) => {
    const candidate = candidates.find(
      (item) =>
        item.category === category && !isReviewOrAgentTooling(item.file.path),
    );
    return candidate ? [candidate] : [];
  });
  const coveragePaths = new Set(coverage.map(({ file }) => file.path));
  const prioritizedServices = candidates.filter(
    ({ file }) => servicePaths.has(file.path) && !coveragePaths.has(file.path),
  );
  const remaining = candidates.filter(
    ({ file }) => !coveragePaths.has(file.path) && !servicePaths.has(file.path),
  );
  const remainingCited = remaining.filter(({ score }) => score >= 130);
  const general = remaining.filter(({ score }) => score < 130);
  const ordered = [
    ...coverage,
    ...prioritizedServices,
    ...roundRobinByCategory(remainingCited),
    ...roundRobinByCategory(general),
  ];
  const categories: Record<GraphFileCategory, number> = {
    docs: 0,
    manifest: 0,
    config: 0,
    source: 0,
    test: 0,
    other: 0,
  };
  if (buildPrompt([], graph).length > maxGenerationPromptChars)
    throw new Error(
      "The repository graph and findings exceed the 32,000-character provider input limit. Reduce the findings or repository service evidence before generating docs.",
    );

  const selected: SendableFile[] = [];
  const truncatedPaths: string[] = [];
  let unlinkedReadmeCount = 0;
  for (const candidate of ordered) {
    if (selected.length >= maxGenerationFiles) break;
    const { file, category } = candidate;
    const unlinkedReadme = isReadme(file.path) && !linkedDocs.has(file.path);
    if (unlinkedReadme && unlinkedReadmeCount >= 2) continue;
    const currentCount = categories[category];
    let low = 1;
    const fileCharLimit = isReviewOrAgentTooling(file.path)
      ? maxToolingExcerptChars
      : servicePaths.has(file.path)
        ? maxServiceEvidenceFileChars
        : coveragePaths.has(file.path)
          ? maxCoverageFileChars
          : maxGenerationFileChars;
    let high = Math.min(
      file.content.length,
      fileCharLimit - truncationNote.length,
    );
    let best: SendableFile | undefined;
    while (low <= high) {
      const length = Math.floor((low + high) / 2);
      const content =
        length < file.content.length
          ? `${file.content.slice(0, length)}${truncationNote}`
          : file.content;
      const candidateFile = { path: file.path, content };
      if (
        buildPrompt([...selected, candidateFile], graph).length <=
        maxGenerationPromptChars
      ) {
        best = candidateFile;
        low = length + 1;
      } else {
        high = length - 1;
      }
    }
    if (!best) continue;
    selected.push(best);
    categories[category] = currentCount + 1;
    if (unlinkedReadme) unlinkedReadmeCount += 1;
    if (best.content.includes(truncationNote)) truncatedPaths.push(file.path);
  }

  return { files: selected, categories, truncatedPaths };
}
