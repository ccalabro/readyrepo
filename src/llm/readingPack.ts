import { dirname, posix } from "node:path";
import type { SendableFile } from "./redact.js";
import type { RepositoryGraph } from "./repositoryGraph.js";

export type ReadingRole =
  | "root-guide"
  | "docs-entry"
  | "runtime-entry"
  | "spec";

export interface ReadingPackFile {
  path: string;
  role: ReadingRole;
  content: string;
}

export interface ReadingPack {
  files: ReadingPackFile[];
  missingSpec: boolean;
}

const rootGuideNames = ["README.md", "AGENTS.md", "CLAUDE.md", "GEMINI.md"];
const runtimeStems = ["handler", "composition_root", "main", "index", "app"];

function fileName(path: string): string {
  return path.split("/").at(-1) ?? path;
}

function stem(path: string): string {
  const name = fileName(path);
  const dot = name.indexOf(".");
  return (dot === -1 ? name : name.slice(0, dot)).toLowerCase();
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
  if (target === ".." || target.startsWith("../")) return undefined;
  return target;
}

function linkedPaths(from: string, content: string): string[] {
  const paths: string[] = [];
  for (const match of content.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = resolveMarkdownLink(from, match[1] ?? "");
    if (target) paths.push(target);
  }
  return paths;
}

function isPrimarySpec(path: string): boolean {
  return (
    /^specs\/(?:.*\/)?spec\.md$/i.test(path) &&
    !path.split("/").some((segment) => segment.toLowerCase() === "archive")
  );
}

function isArchitectureDoc(path: string): boolean {
  return /architecture|getting-started|getting_started/i.test(path);
}

function isMarkdownDocument(path: string): boolean {
  return /\.(?:md|mdx|rst|adoc)$/i.test(path);
}

function isArchivedPath(path: string): boolean {
  return path.split("/").some((segment) => segment.toLowerCase() === "archive");
}

function isAdr(path: string): boolean {
  return /^docs\/adr\/[^/]+\.md$/i.test(path);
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
  const seat = (path: string | undefined, role: ReadingRole) => {
    if (!path || seated.has(path)) return;
    const file = available.get(path);
    if (!file) return;
    seated.add(path);
    pack.push({ path, role, content: file.content });
  };

  const rootGuide = files
    .filter(
      (file) =>
        !file.path.includes("/") &&
        rootGuideNames.includes(fileName(file.path)),
    )
    .sort(
      (left, right) =>
        rootGuideNames.indexOf(fileName(left.path)) -
        rootGuideNames.indexOf(fileName(right.path)),
    )[0];
  seat(rootGuide?.path, "root-guide");

  const docsEntry =
    available.get("docs/README.md") ??
    available.get("docs/index.md") ??
    (rootGuide
      ? linkedPaths(rootGuide.path, rootGuide.content)
          .filter((path) => path.startsWith("docs/") && available.has(path))
          .map((path) => available.get(path))
          .find((file) => file !== undefined)
      : undefined);
  seat(docsEntry?.path, "docs-entry");

  const namedRuntime = runtimeStems
    .map(
      (name) =>
        files
          .filter(
            (file) => sourcePaths.has(file.path) && stem(file.path) === name,
          )
          .sort((left, right) => left.path.localeCompare(right.path))[0],
    )
    .find((file) => file !== undefined);
  const importCounts = new Map<string, number>();
  for (const edge of graph.edges) {
    if (edge.kind !== "import" || !sourcePaths.has(edge.to)) continue;
    importCounts.set(edge.to, (importCounts.get(edge.to) ?? 0) + 1);
  }
  const mostImported = files
    .filter((file) => sourcePaths.has(file.path))
    .sort((left, right) => {
      const byCount =
        (importCounts.get(right.path) ?? 0) -
        (importCounts.get(left.path) ?? 0);
      return byCount || left.path.localeCompare(right.path);
    })[0];
  seat(namedRuntime?.path ?? mostImported?.path, "runtime-entry");

  const primarySpec = files
    .filter((file) => isPrimarySpec(file.path))
    .sort((left, right) => left.path.localeCompare(right.path))[0];
  const linkedArchitecture = [rootGuide, docsEntry]
    .filter((file): file is SendableFile => file !== undefined)
    .flatMap((file) => linkedPaths(file.path, file.content))
    .map((path) => available.get(path))
    .find(
      (file): file is SendableFile =>
        file !== undefined &&
        isMarkdownDocument(file.path) &&
        !isArchivedPath(file.path) &&
        isArchitectureDoc(file.path) &&
        !seated.has(file.path),
    );
  const adr = files
    .filter((file) => isAdr(file.path))
    .sort((left, right) => left.path.localeCompare(right.path))[0];
  seat(primarySpec?.path ?? linkedArchitecture?.path ?? adr?.path, "spec");

  return {
    files: pack,
    missingSpec: !pack.some((file) => file.role === "spec"),
  };
}
