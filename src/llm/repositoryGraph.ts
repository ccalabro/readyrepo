import { dirname, posix } from "node:path";
import type { SendableFile } from "./redact.js";

export type GraphFileCategory =
  | "docs"
  | "manifest"
  | "config"
  | "source"
  | "test"
  | "other";

export interface GraphFile {
  path: string;
  category: GraphFileCategory;
  title?: string;
  headings: string[];
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: "doc-link" | "import";
}

export interface ServiceEvidence {
  path: string;
  line: number;
  signal: string;
}

export interface ServiceCandidate {
  name: string;
  evidence: ServiceEvidence[];
}

export interface RepositoryGraph {
  files: GraphFile[];
  edges: GraphEdge[];
  serviceCandidates: ServiceCandidate[];
}

const generatedDirectoryNames = new Set([
  ".next",
  ".nuxt",
  ".output",
  ".svelte-kit",
  ".turbo",
  "build",
  "coverage",
  "dist",
  "generated",
  "node_modules",
  "out",
  "target",
  "vendor",
]);

const manifestNames = new Set([
  "cargo.toml",
  "composer.json",
  "go.mod",
  "package.json",
  "pom.xml",
  "pyproject.toml",
]);

const sourceExtensions = new Set([
  ".cjs",
  ".go",
  ".java",
  ".js",
  ".jsx",
  ".kt",
  ".mjs",
  ".php",
  ".py",
  ".rb",
  ".rs",
  ".sh",
  ".ts",
  ".tsx",
]);

const javascriptExtensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];

const serviceIndicators = [
  { name: "Databricks", pattern: /databricks/i },
  { name: "PostgreSQL", pattern: /postgres(?:ql)?/i },
  { name: "OpenSearch", pattern: /opensearch/i },
  { name: "Amazon Cognito", pattern: /cognito/i },
  {
    name: "AWS Systems Manager Parameter Store",
    pattern: /parameter store|\bssm\b/i,
  },
  { name: "AWS", pattern: /(?<![A-Z0-9])aws(?![A-Z0-9])/i },
  { name: "Zyte", pattern: /zyte/i },
  { name: "Redis", pattern: /(?<![A-Z0-9])redis(?![A-Z0-9])/i },
  { name: "MySQL", pattern: /(?<![A-Z0-9])mysql(?![A-Z0-9])/i },
  { name: "MongoDB", pattern: /(?<![A-Z0-9])mongodb(?![A-Z0-9])/i },
  { name: "Elasticsearch", pattern: /elasticsearch/i },
  { name: "Snowflake", pattern: /snowflake/i },
  {
    name: "Google Cloud",
    pattern: /google cloud|(?<![A-Z0-9])gcp(?![A-Z0-9])/i,
  },
  { name: "Azure", pattern: /(?<![A-Z0-9])azure(?![A-Z0-9])/i },
];

function isGeneratedPath(path: string): boolean {
  const segments = path.toLowerCase().split("/");
  return (
    segments.some((segment) => generatedDirectoryNames.has(segment)) ||
    segments.some(
      (segment) => segment === "__pycache__" || segment === ".venv",
    ) ||
    /(?:\.generated|\.min)\.[^.]+$/i.test(path)
  );
}

function isEnvironmentFilePath(path: string): boolean {
  return (path.split("/").at(-1) ?? path).toLowerCase().startsWith(".env");
}

function isTestPath(path: string): boolean {
  if (/^specs\/(?:.*\/)?spec\.md$/i.test(path)) return false;
  return (
    /^(?:test|tests|__tests__)\//i.test(path) ||
    /(?:^|[/.])(?:test|spec)\.[^.]+$/i.test(path)
  );
}

function fileCategory(path: string): GraphFileCategory {
  const name = path.split("/").at(-1)?.toLowerCase() ?? path.toLowerCase();
  const extension = posix.extname(name);
  if (isTestPath(path)) return "test";
  if ([".md", ".mdx", ".rst", ".adoc"].includes(extension)) return "docs";
  if (
    manifestNames.has(name) ||
    /^requirements(?:-[a-z0-9_-]+)?\.txt$/.test(name)
  )
    return "manifest";
  if (
    name === "makefile" ||
    name === "justfile" ||
    [".ini", ".json", ".toml", ".yaml", ".yml"].includes(extension) ||
    /^(?:dockerfile|docker-compose(?:\.[^.]+)?\.ya?ml)$/.test(name)
  )
    return "config";
  if (sourceExtensions.has(extension)) return "source";
  return "other";
}

function markdownHeadings(content: string): {
  title?: string;
  headings: string[];
} {
  const headings = [...content.matchAll(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/gm)]
    .map((match) => match[1]?.trim())
    .filter((heading): heading is string => Boolean(heading))
    .slice(0, 40);
  return {
    ...(headings[0] ? { title: headings[0] } : {}),
    headings,
  };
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

function resolveModuleFile(
  base: string,
  files: Set<string>,
  extensions: string[],
  indexNames: string[],
): string | undefined {
  const candidates = [
    base,
    ...extensions.map((extension) => `${base}${extension}`),
    ...indexNames.map((name) => `${base}/${name}`),
  ];
  return candidates.find((candidate) => files.has(candidate));
}

function resolveJavaScriptImport(
  from: string,
  specifier: string,
  files: Set<string>,
): string | undefined {
  if (!specifier.startsWith(".")) return undefined;
  const normalizedSpecifier = specifier.split(/[?#]/, 1)[0] ?? specifier;
  const exact = posix.normalize(posix.join(dirname(from), normalizedSpecifier));
  if (exact !== ".." && !exact.startsWith("../") && files.has(exact))
    return exact;
  const base = posix.normalize(
    posix.join(
      dirname(from),
      normalizedSpecifier.replace(/\.[cm]?[jt]sx?$/i, ""),
    ),
  );
  if (base === ".." || base.startsWith("../")) return undefined;
  return resolveModuleFile(
    base,
    files,
    javascriptExtensions,
    javascriptExtensions.map((extension) => `index${extension}`),
  );
}

function resolvePythonImport(
  from: string,
  module: string,
  files: Set<string>,
): string | undefined {
  let base: string;
  if (module.startsWith(".")) {
    const dots = /^\.+/.exec(module)?.[0].length ?? 0;
    const suffix = module.slice(dots).replaceAll(".", "/");
    base = dirname(from);
    for (let index = 1; index < dots; index += 1) base = posix.dirname(base);
    if (suffix) base = posix.join(base, suffix);
  } else {
    base = module.replaceAll(".", "/");
  }
  base = posix.normalize(base);
  if (base === ".." || base.startsWith("../")) return undefined;
  return resolveModuleFile(base, files, [".py"], ["__init__.py"]);
}

function maskJavaScriptComments(content: string): string {
  const characters = content.split("");
  let quote: "'" | '"' | "`" | undefined;
  let lineComment = false;
  let blockComment = false;
  let escaped = false;
  for (let index = 0; index < characters.length; index += 1) {
    const character = characters[index];
    const next = characters[index + 1];
    if (lineComment) {
      if (character === "\n") lineComment = false;
      else characters[index] = " ";
      continue;
    }
    if (blockComment) {
      if (character === "*" && next === "/") {
        characters[index] = " ";
        characters[index + 1] = " ";
        index += 1;
        blockComment = false;
      } else if (character !== "\n" && character !== "\r") {
        characters[index] = " ";
      }
      continue;
    }
    if (quote) {
      if (quote === "`" && character !== "\n" && character !== "\r")
        characters[index] = " ";
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = undefined;
      continue;
    }
    if (character === "'" || character === '"' || character === "`") {
      quote = character;
      continue;
    }
    if (character === "/" && next === "/") {
      characters[index] = " ";
      characters[index + 1] = " ";
      index += 1;
      lineComment = true;
    } else if (character === "/" && next === "*") {
      characters[index] = " ";
      characters[index + 1] = " ";
      index += 1;
      blockComment = true;
    }
  }
  return characters.join("");
}

function maskPythonCommentsAndStrings(content: string): string {
  const characters = content.split("");
  let quote: "'" | '"' | "'''" | '"""' | undefined;
  let lineComment = false;
  let escaped = false;
  for (let index = 0; index < characters.length; index += 1) {
    const character = characters[index];
    if (lineComment) {
      if (character === "\n") lineComment = false;
      else characters[index] = " ";
      continue;
    }
    if (quote) {
      if (quote.length === 3 && content.startsWith(quote, index)) {
        characters[index] = " ";
        characters[index + 1] = " ";
        characters[index + 2] = " ";
        index += 2;
        quote = undefined;
        escaped = false;
        continue;
      }
      if (quote.length === 1 && escaped) escaped = false;
      else if (quote.length === 1 && character === "\\") escaped = true;
      else if (quote.length === 1 && character === quote) quote = undefined;
      if (character !== "\n" && character !== "\r") characters[index] = " ";
      continue;
    }
    if (character === "#") {
      characters[index] = " ";
      lineComment = true;
    } else if (
      (character === "'" || character === '"') &&
      content[index + 1] === character &&
      content[index + 2] === character
    ) {
      quote = `${character}${character}${character}` as "'''" | '"""';
      characters[index] = " ";
      characters[index + 1] = " ";
      characters[index + 2] = " ";
      index += 2;
    } else if (character === "'" || character === '"') {
      quote = character;
      characters[index] = " ";
    }
  }
  return characters.join("");
}

function importsFor(file: SendableFile, files: Set<string>): GraphEdge[] {
  const edges: GraphEdge[] = [];
  const extension = posix.extname(file.path).toLowerCase();
  if ([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx"].includes(extension)) {
    const source = maskJavaScriptComments(file.content);
    const importPattern =
      /^\s*(?:import\s+(?:[^;]*?\s+from\s*)?|export\s+(?:(?:type\s+)?(?:\*\s*(?:as\s+[\w$]+\s*)?|\{[^}]*\})\s+from\s*))["']([^"']+)["']\s*;?/gm;
    for (const match of source.matchAll(importPattern)) {
      const specifier = match[1];
      if (!specifier) continue;
      const target = resolveJavaScriptImport(file.path, specifier, files);
      if (target) edges.push({ from: file.path, to: target, kind: "import" });
    }
  } else if (extension === ".py") {
    const importPattern =
      /^\s*(?:from\s+([\w.]+)\s+import\b|import\s+([\w.]+))/gm;
    const source = maskPythonCommentsAndStrings(file.content);
    for (const match of source.matchAll(importPattern)) {
      const module = match[1] ?? match[2];
      if (!module) continue;
      const target = resolvePythonImport(file.path, module, files);
      if (target) edges.push({ from: file.path, to: target, kind: "import" });
    }
  }
  return edges;
}

function serviceSignal(
  path: string,
  line: string,
  name: string,
  pattern: RegExp,
): string | undefined {
  const match = pattern.exec(line);
  if (!match) return undefined;
  const env = new RegExp(
    `\\b${name.split(/\s+/)[0]?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}_?[A-Z0-9_]*\\b`,
  );
  const envMatch = env.exec(line);
  if (envMatch && /^[A-Z][A-Z0-9_]+$/.test(envMatch[0]))
    return `environment variable ${envMatch[0]}`;
  if (
    /(?:package\.json|pyproject\.toml|requirements[^/]*\.txt|go\.mod)$/i.test(
      path,
    )
  )
    return `dependency or SDK reference ${match[0].slice(0, 80)}`;
  return `repository reference ${match[0].slice(0, 80)}`;
}

function discoverServiceCandidates(files: SendableFile[]): ServiceCandidate[] {
  const candidates = new Map<string, Map<string, ServiceEvidence>>();
  for (const file of files) {
    if (isGeneratedPath(file.path)) continue;
    for (const [index, line] of file.content.split(/\r?\n/).entries()) {
      for (const indicator of serviceIndicators) {
        const signal = serviceSignal(
          file.path,
          line,
          indicator.name.toUpperCase(),
          indicator.pattern,
        );
        if (!signal) continue;
        const service = candidates.get(indicator.name) ?? new Map();
        const evidence = {
          path: file.path,
          line: index + 1,
          signal,
        };
        service.set(
          `${evidence.path}\0${evidence.line}\0${evidence.signal}`,
          evidence,
        );
        candidates.set(indicator.name, service);
      }
    }
  }
  return [...candidates]
    .map(([name, evidence]) => ({
      name,
      evidence: [...evidence.values()].sort(
        (a, b) => a.path.localeCompare(b.path) || a.line - b.line,
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function documentationEdges(
  file: SendableFile,
  files: Set<string>,
): GraphEdge[] {
  const edges: GraphEdge[] = [];
  for (const match of file.content.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = resolveMarkdownLink(file.path, match[1] ?? "");
    if (target && files.has(target))
      edges.push({ from: file.path, to: target, kind: "doc-link" });
  }
  return edges;
}

export function buildRepositoryGraph(files: SendableFile[]): RepositoryGraph {
  const maintainedFiles = files.filter(
    ({ path }) => !isGeneratedPath(path) && !isEnvironmentFilePath(path),
  );
  const fileSet = new Set(maintainedFiles.map(({ path }) => path));
  const graphFiles = maintainedFiles.map(({ path, content }) => {
    const category = fileCategory(path);
    const headingData: { title?: string; headings: string[] } =
      category === "docs" ? markdownHeadings(content) : { headings: [] };
    return {
      path,
      category,
      ...(headingData.title ? { title: headingData.title } : {}),
      headings: headingData.headings,
    };
  });
  const edges = maintainedFiles.flatMap((file) => {
    const category = fileCategory(file.path);
    return [
      ...(category === "docs" ? documentationEdges(file, fileSet) : []),
      ...(category === "source" ? importsFor(file, fileSet) : []),
    ];
  });
  const uniqueEdges = new Map(
    edges.map((edge) => [`${edge.from}\0${edge.to}\0${edge.kind}`, edge]),
  );
  return {
    files: graphFiles,
    edges: [...uniqueEdges.values()].sort(
      (a, b) =>
        a.from.localeCompare(b.from) ||
        a.to.localeCompare(b.to) ||
        a.kind.localeCompare(b.kind),
    ),
    serviceCandidates: discoverServiceCandidates(maintainedFiles),
  };
}

function moduleName(path: string): string {
  const directory = dirname(path);
  return directory === "." ? "root" : directory;
}

export function renderRepositoryModuleDiagram(graph: RepositoryGraph): string {
  const sourceFiles = graph.files.filter(
    ({ category, path }) => category === "source" && !isGeneratedPath(path),
  );
  const modules = new Set(sourceFiles.map(({ path }) => moduleName(path)));
  const sourcePaths = new Set(sourceFiles.map(({ path }) => path));
  const edges = new Set<string>();
  for (const edge of graph.edges) {
    if (
      edge.kind !== "import" ||
      isGeneratedPath(edge.from) ||
      isGeneratedPath(edge.to) ||
      !sourcePaths.has(edge.from) ||
      !sourcePaths.has(edge.to)
    )
      continue;
    const source = moduleName(edge.from);
    const destination = moduleName(edge.to);
    if (source !== destination) edges.add(`${source}\0${destination}`);
  }
  const names = [...modules].sort();
  const ids = new Map(names.map((name, index) => [name, `m${index}`]));
  const lines = ["flowchart TD"];
  for (const name of names)
    lines.push(`  ${ids.get(name)}["${name.replaceAll('"', "'")}"]`);
  for (const edge of [...edges].sort()) {
    const [source, destination] = edge.split("\0");
    if (source && destination)
      lines.push(`  ${ids.get(source)} --> ${ids.get(destination)}`);
  }
  return lines.join("\n");
}
