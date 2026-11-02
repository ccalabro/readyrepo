import { dirname, posix } from "node:path";
import type { RepoContext } from "../facts/repoContext.js";
import type { AgentAddition, OnboardingContent } from "../llm/schemas.js";
import type { DroppedClaim } from "../llm/verifier.js";

export interface GenerationRecord {
  version: string;
  date: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  files: string[];
  dropped: DroppedClaim[];
}

function moduleName(path: string): string {
  const directory = dirname(path);
  return directory === "." ? "root" : directory;
}

export async function buildModuleDiagram(
  context: RepoContext,
): Promise<string> {
  const files = (await context.listFiles()).filter((path) =>
    /\.[cm]?[jt]sx?$/.test(path),
  );
  const fileSet = new Set(files);
  const modules = new Set(files.map(moduleName));
  const edges = new Set<string>();
  for (const file of files) {
    const source = moduleName(file);
    const text = await context.readText(file);
    if (text === null) continue;
    for (const match of text.matchAll(
      /(?:from\s*|import\s*)["']([^"']+)["']/g,
    )) {
      const specifier = match[1];
      if (!specifier?.startsWith(".")) continue;
      const base = posix.normalize(
        posix.join(dirname(file), specifier.replace(/\.(?:[cm]?[jt]sx?)$/, "")),
      );
      const target = [
        base,
        ...[".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"].map(
          (ext) => `${base}${ext}`,
        ),
        ...["index.ts", "index.tsx", "index.js", "index.jsx"].map(
          (name) => `${base}/${name}`,
        ),
      ].find((path) => fileSet.has(path));
      if (!target) continue;
      const destination = moduleName(target);
      modules.add(destination);
      if (source !== destination) edges.add(`${source}\0${destination}`);
    }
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

type Citation = { path: string; line?: number | undefined };

function citations(sources: Citation[]): string {
  return sources
    .map(
      (source) => `\`${source.path}${source.line ? `:${source.line}` : ""}\``,
    )
    .join(", ");
}

function claim(text: string, sources: Citation[]): string {
  return `${text} (${citations(sources)})`;
}

export function renderOnboardingDocs(
  content: OnboardingContent,
  diagram: string,
  setupCommands: string[],
  record: GenerationRecord,
): Map<string, string> {
  const architecture = [
    `<!-- Drafted by readyrepo v${record.version} on ${record.date}. Review and edit before committing. -->`,
    "# Architecture",
    "",
    claim(content.purpose.text, content.purpose.sources),
    "",
    "## Components",
    "",
    "| Component | Path | Responsibility |",
    "|---|---|---|",
    ...content.components.map(
      (component) =>
        `| ${component.name} | \`${component.path}\` | ${component.responsibility} |`,
    ),
    "",
    "## Module diagram",
    "",
    "```mermaid",
    diagram,
    "```",
    "",
    "## Main flows",
  ];
  for (const flow of content.flows) {
    architecture.push("", `### ${flow.title}`);
    for (const step of flow.steps)
      architecture.push(
        `- ${claim(step.text, [{ path: step.path, line: step.line }])}`,
      );
  }
  architecture.push("", "## External services");
  if (!content.externalServices.length)
    architecture.push("- None identified from the supplied files.");
  for (const service of content.externalServices)
    architecture.push(
      `- **${service.name}:** ${claim(service.description, service.sources)}${service.envVars.length ? ` Environment variables: ${service.envVars.map((name) => `\`${name}\``).join(", ")}.` : ""}`,
    );
  architecture.push(
    "",
    "## What this document doesn't know",
    "- Whether these components behave correctly at runtime or in production.",
    "- Whether the cited flows cover every user or operational path.",
  );

  const firstWeek = [
    `<!-- Drafted by readyrepo v${record.version} on ${record.date}. Review and edit before committing. -->`,
    "# First week",
    "",
    "## Day 1 setup",
    ...(setupCommands.length
      ? setupCommands.map((command) => `- \`${command}\``)
      : ["- No setup command could be verified from the project files."]),
    "",
    "## Reading path",
    ...content.readingPath.map(
      (item, index) => `${index + 1}. \`${item.path}\` — ${item.reason}`,
    ),
    "",
    "## First small tasks",
    ...(content.firstTasks.length
      ? content.firstTasks.map((task) => `- ${task.text} (${task.findingId})`)
      : [
          "- Review the current findings and choose a small verified improvement.",
        ]),
    "",
    "## Who to ask",
    "[Placeholder: ask the repository maintainer or team lead.]",
  ];
  const output = new Map<string, string>([
    ["ARCHITECTURE.md", `${architecture.join("\n")}\n`],
    ["FIRST_WEEK.md", `${firstWeek.join("\n")}\n`],
    ["GENERATED.md", renderGenerationRecord(record)],
  ]);
  if (content.decisions.length >= 3) {
    const decisions = [
      "<!-- Drafted by readyrepo v0.1.0. Review and edit before committing. -->",
      "# Inferred decisions",
      "",
    ];
    for (const [index, decision] of content.decisions.slice(0, 6).entries())
      decisions.push(
        `## ${index + 1}. ${decision.title}`,
        "",
        "**Status:** Inferred, please confirm",
        "",
        `**Context:** ${decision.context}`,
        "",
        `**Decision:** ${decision.decision}`,
        "",
        `**Consequences:** ${decision.consequences}`,
        "",
        `**Sources:** ${citations(decision.sources)}`,
        "",
      );
    output.set("DECISIONS.md", `${decisions.join("\n")}\n`);
  }
  return output;
}

export function renderGenerationRecord(record: GenerationRecord): string {
  const lines = [
    `<!-- Drafted by readyrepo v${record.version} on ${record.date}. Review and edit before committing. -->`,
    "# Generation record",
    "",
    `- Provider: ${record.provider}`,
    `- Model: ${record.model}`,
    `- Input tokens: ${record.inputTokens}`,
    `- Output tokens: ${record.outputTokens}`,
    `- Files sent: ${record.files.length ? record.files.join(", ") : "None"}`,
    `- Claims dropped: ${record.dropped.length}`,
  ];
  if (record.dropped.length) {
    lines.push("", "## Dropped claims");
    for (const item of record.dropped)
      lines.push(`- ${item.claim}: ${item.reason}`);
  }
  lines.push(
    "",
    "## What a human should review",
    "- Confirm every claim, citation, command, and inferred decision before adopting these files.",
    "- Review the data sent to the selected provider and its model terms.",
  );
  return `${lines.join("\n")}\n`;
}

function claimLines(
  items: Array<{
    text: string;
    sources: Citation[];
  }>,
): string[] {
  return items.map((item) => `- ${claim(item.text, item.sources)}`);
}

function insertSection(
  lines: string[],
  heading: string,
  additions: string[],
): void {
  if (!additions.length) return;
  const current = lines.indexOf(heading);
  if (current < 0) {
    lines.push("", heading, ...additions);
    return;
  }
  let end = current + 1;
  while (end < lines.length && !lines[end]?.startsWith("## ")) end += 1;
  lines.splice(end, 0, ...additions);
}

export function renderAgentAdditions(
  deterministic: Map<string, string>,
  additions: AgentAddition & Pick<GenerationRecord, "version" | "date">,
): Map<string, string> {
  const output = new Map(deterministic);
  const agents = deterministic.get("AGENTS.md") ?? "";
  const lines = agents
    .split("\n")
    .filter(
      (line) =>
        !line.startsWith("<!-- Add only concrete repository rules") &&
        line !== "## Conventions that differ from defaults",
    );
  const conventions = additions.conventions.slice(0, 5);
  insertSection(
    lines,
    "## Conventions that differ from defaults",
    claimLines(conventions),
  );
  const boundaries = additions.boundaries.slice(0, 5);
  insertSection(lines, "## Boundaries", claimLines(boundaries));
  output.set(
    "AGENTS.md",
    `${lines
      .filter((line, index) => line || lines[index - 1])
      .slice(0, 60)
      .join("\n")
      .trimEnd()}\n`,
  );

  const claude = deterministic.get("CLAUDE.md") ?? "@AGENTS.md\n";
  const claudeLines = claude.split("\n");
  const notes = claimLines(additions.claudeNotes.slice(0, 3));
  if (notes.length) claudeLines.push("", "## Claude-specific notes", ...notes);
  output.set("CLAUDE.md", `${claudeLines.join("\n").trimEnd()}\n`);

  for (const rule of additions.cursorRules) {
    const path = `.cursor/rules/${rule.file}`;
    const globs = rule.globs.map((glob) => `  - ${glob}`).join("\n");
    output.set(
      path,
      `---\ndescription: ${rule.text.replace(/[\r\n]+/g, " ")}\nglobs:\n${globs}\nalwaysApply: false\n---\n\n<!-- Drafted by readyrepo v${additions.version} on ${additions.date}. Review and edit before committing. -->\n\n${rule.text} (${citations(rule.sources)})\n`,
    );
  }
  return output;
}

export function commandLinesFromAgentFile(agentFile: string): string[] {
  return [
    ...agentFile.matchAll(
      /^- (?:Setup|Test|Single test|Lint|Type check|Build): `([^`]+)`$/gm,
    ),
  ].map((match) => match[1] ?? "");
}
