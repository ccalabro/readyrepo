import { dirname, posix } from "node:path";
import { isGeneratedFilePath, isTestPath } from "../facts/pathPolicy.js";
import type { SendableFile } from "./redact.js";
import type { RepositoryGraph } from "./repositoryGraph.js";

export type ReadingRole =
  | "root-guide"
  | "docs-entry"
  | "runtime-entry"
  | "composition-root"
  | "service-guide"
  | "spec";
export interface ReadingPackFile {
  path: string;
  role: ReadingRole;
  content: string;
  specKind?: "architecture" | "feature";
}
export interface ReadingPack {
  files: ReadingPackFile[];
  missingSpec: boolean;
  missingRuntime?: boolean;
}

const rootGuideNames = ["README.md", "AGENTS.md", "CLAUDE.md", "GEMINI.md"];
function fileName(path: string): string {
  return path.split("/").at(-1) ?? path;
}
function stem(path: string): string {
  const name = fileName(path);
  const dot = name.indexOf(".");
  return (dot < 0 ? name : name.slice(0, dot)).toLowerCase();
}
function resolveMarkdownLink(
  from: string,
  destination: string,
): string | undefined {
  let value = destination.trim().replace(/^<|>$/g, "");
  if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(value)) return undefined;
  value = value.split(/[?#]/, 1)[0] ?? "";
  try {
    value = decodeURIComponent(value);
  } catch {
    return undefined;
  }
  if (!value) return undefined;
  const target = posix.normalize(posix.join(dirname(from), value));
  return target === ".." || target.startsWith("../") ? undefined : target;
}
function linkedPaths(from: string, content: string): string[] {
  return [...content.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)].flatMap((match) => {
    const target = resolveMarkdownLink(from, match[1] ?? "");
    return target ? [target] : [];
  });
}
function isMarkdown(path: string): boolean {
  return /\.(?:md|mdx|rst|adoc)$/i.test(path);
}
function archived(path: string): boolean {
  return path.split("/").some((part) => part.toLowerCase() === "archive");
}
function isPrimarySpec(path: string): boolean {
  return /^specs\/(?:.*\/)?spec\.md$/i.test(path) && !archived(path);
}
function architectureDoc(path: string): boolean {
  return /architecture/i.test(path);
}
function isAdr(path: string): boolean {
  return /^docs\/adr\/[^/]+\.md$/i.test(path);
}
function isToolingPath(path: string): boolean {
  return /^(?:(?:\.github|\.claude|\.cursor|\.agents|scripts|tools|bin|examples?|demos?)\/|docs\/(?:media|assets|examples|snippets)\/)/i.test(
    path,
  );
}

export function selectReadingPack(
  files: SendableFile[],
  graph: RepositoryGraph,
): ReadingPack {
  const available = new Map(files.map((file) => [file.path, file]));
  const sourcePaths = new Set(
    graph.files
      .filter((file) => file.category === "source")
      .map((file) => file.path),
  );
  const seated = new Set<string>();
  const pack: ReadingPackFile[] = [];
  const seat = (
    path: string | undefined,
    role: ReadingRole,
    specKind?: "architecture" | "feature",
  ) => {
    if (!path || seated.has(path)) return;
    const file = available.get(path);
    if (!file) return;
    seated.add(path);
    pack.push({
      path,
      role,
      content: file.content,
      ...(specKind ? { specKind } : {}),
    });
  };
  const rootGuide = files
    .filter(
      (file) =>
        !file.path.includes("/") &&
        rootGuideNames.includes(fileName(file.path)),
    )
    .sort(
      (a, b) =>
        rootGuideNames.indexOf(fileName(a.path)) -
        rootGuideNames.indexOf(fileName(b.path)),
    )[0];
  seat(rootGuide?.path, "root-guide");

  const rootLinks = rootGuide
    ? linkedPaths(rootGuide.path, rootGuide.content).filter((path) =>
        available.has(path),
      )
    : [];
  const docsEntry =
    ["docs/README.md", "docs/index.md"]
      .map((path) => available.get(path))
      .find(Boolean) ??
    rootLinks
      .map((path) => available.get(path))
      .find(
        (file) =>
          file &&
          isMarkdown(file.path) &&
          /(?:^|\/)docs\//i.test(file.path) &&
          !architectureDoc(file.path),
      );
  seat(docsEntry?.path, "docs-entry");

  const eligible = files.filter(
    (file) =>
      sourcePaths.has(file.path) &&
      !isGeneratedFilePath(file.path) &&
      !isTestPath(file.path) &&
      !isToolingPath(file.path),
  );
  const byName = (name: string) =>
    eligible
      .filter((file) => stem(file.path) === name)
      .sort((a, b) => a.path.localeCompare(b.path));
  const rootHandler = eligible
    .filter((file) => !file.path.includes("/") && stem(file.path) === "handler")
    .sort((a, b) => a.path.localeCompare(b.path))[0];
  const composition =
    byName("composition_root")[0] ?? byName("compositionroot")[0];
  const serviceRuntime = eligible
    .filter((file) =>
      /^(?:manage|main|server|app|index)$/.test(stem(file.path)),
    )
    .sort((a, b) => {
      const rank = (path: string) =>
        /(?:^|\/)manage\.py$/i.test(path) ? 0 : 1;
      return rank(a.path) - rank(b.path) || a.path.localeCompare(b.path);
    })[0];
  const incoming = new Map<string, number>();
  for (const edge of graph.edges)
    if (
      edge.kind === "import" &&
      sourcePaths.has(edge.from) &&
      eligible.some((file) => file.path === edge.to)
    )
      incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
  const importHub = eligible
    .filter((file) => (incoming.get(file.path) ?? 0) > 0)
    .sort(
      (a, b) =>
        (incoming.get(b.path) ?? 0) - (incoming.get(a.path) ?? 0) ||
        a.path.localeCompare(b.path),
    )[0];
  let declaredCli: SendableFile | undefined;
  try {
    const manifest: unknown = JSON.parse(
      available.get("package.json")?.content ?? "{}",
    );
    const bin =
      manifest && typeof manifest === "object" && "bin" in manifest
        ? manifest.bin
        : undefined;
    const entries =
      typeof bin === "string"
        ? [bin]
        : bin && typeof bin === "object"
          ? Object.values(bin).filter(
              (value): value is string => typeof value === "string",
            )
          : [];
    for (const entry of entries.sort()) {
      const path = posix.normalize(entry.replace(/^\.\//, ""));
      if (posix.isAbsolute(path) || path === ".." || path.startsWith("../"))
        continue;
      const source = path
        .replace(/^(?:dist|build|lib)\//, "src/")
        .replace(/\.[cm]?js$/, "");
      declaredCli =
        eligible.find((file) => file.path === path) ??
        [".ts", ".mts", ".cts", ".js", ".mjs", ".cjs"].flatMap((extension) =>
          eligible.filter((file) => file.path === `${source}${extension}`),
        )[0];
      if (declaredCli) break;
    }
  } catch {
    // Missing, malformed, or truncated manifest: retain the source-based selection.
  }
  const runtime =
    rootHandler ?? composition ?? declaredCli ?? serviceRuntime ?? importHub;
  seat(runtime?.path, "runtime-entry");
  if (composition && composition.path !== runtime?.path)
    seat(composition.path, "composition-root");

  const serviceRootReadme = (path: string) => {
    if (!/(?:^|\/)README\.(?:md|mdx)$/i.test(path) || !path.includes("/"))
      return false;
    const root = dirname(path);
    const hasManifest = files.some(
      (candidate) =>
        dirname(candidate.path) === root &&
        [
          "package.json",
          "pyproject.toml",
          "go.mod",
          "cargo.toml",
          "pom.xml",
          "composer.json",
        ].includes(fileName(candidate.path).toLowerCase()),
    );
    const hasSource = eligible.some((source) =>
      source.path.startsWith(`${root}/`),
    );
    return hasManifest || hasSource;
  };
  const serviceCandidates = files.filter((file) =>
    serviceRootReadme(file.path),
  );
  const guideRank = (path: string) => {
    const prefix = `${dirname(path)}/`;
    return runtime?.path.startsWith(prefix)
      ? 0
      : rootLinks.includes(path)
        ? 1
        : 2;
  };
  const serviceGuide = serviceCandidates.sort(
    (a, b) =>
      guideRank(a.path) - guideRank(b.path) || a.path.localeCompare(b.path),
  )[0];
  seat(serviceGuide?.path, "service-guide");

  const linkedArchitecture = [
    ...new Set([
      ...rootLinks,
      ...(docsEntry ? linkedPaths(docsEntry.path, docsEntry.content) : []),
      ...(serviceGuide
        ? linkedPaths(serviceGuide.path, serviceGuide.content)
        : []),
    ]),
  ]
    .map((path) => available.get(path))
    .find(
      (file) =>
        file &&
        isMarkdown(file.path) &&
        !archived(file.path) &&
        architectureDoc(file.path),
    );
  const serviceArchitecture = serviceGuide
    ? files
        .filter(
          (file) =>
            dirname(file.path) === dirname(serviceGuide.path) &&
            isMarkdown(file.path) &&
            architectureDoc(file.path) &&
            !archived(file.path),
        )
        .sort((a, b) => a.path.localeCompare(b.path))[0]
    : undefined;
  const primarySpec = files
    .filter((file) => isPrimarySpec(file.path))
    .sort((a, b) => a.path.localeCompare(b.path))[0];
  const adr = files
    .filter((file) => isAdr(file.path) && !archived(file.path))
    .sort((a, b) => a.path.localeCompare(b.path))[0];
  if (linkedArchitecture) seat(linkedArchitecture.path, "spec", "architecture");
  else if (serviceArchitecture)
    seat(serviceArchitecture.path, "spec", "architecture");
  else if (primarySpec) seat(primarySpec.path, "spec", "feature");
  else if (adr) seat(adr.path, "spec", "architecture");
  return {
    files: pack.slice(0, 6),
    missingSpec: !pack.some((file) => file.role === "spec"),
    missingRuntime: !pack.some((file) => file.role === "runtime-entry"),
  };
}
