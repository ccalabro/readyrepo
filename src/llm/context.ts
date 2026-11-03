import type { Finding } from "../findings/schema.js";
import type { SendableFile } from "./redact.js";

export const maxGenerationPromptChars = 32_000;
const maxGenerationFiles = 32;
const maxGenerationFileChars = 6_000;
const truncationNote = "\n[truncated for provider context]";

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
): SendableFile[] {
  const citedPaths = findingPaths(findings);
  const candidates = files
    .map((file) => ({ file, score: filePriority(file.path, citedPaths) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path))
    .slice(0, maxGenerationFiles);

  if (buildPrompt([]).length > maxGenerationPromptChars)
    throw new Error(
      "The repository findings and generation instructions exceed the 32,000-character provider input limit. Reduce the findings or request fewer generated details.",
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
      if (
        buildPrompt([...selected, candidate]).length <= maxGenerationPromptChars
      ) {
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
