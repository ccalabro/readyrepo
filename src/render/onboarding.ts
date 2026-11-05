import type { DocumentationSelection } from "../llm/context.js";
import {
  type RepositoryGraph,
  renderRepositoryModuleDiagram,
} from "../llm/repositoryGraph.js";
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

type Citation = { path: string; line?: number | undefined };

function signalRank(signal: string): number {
  if (signal.startsWith("dependency or SDK reference")) return 0;
  if (signal.startsWith("environment variable")) return 1;
  return 2;
}

function isStrongServiceSignal(signal: string): boolean {
  return signalRank(signal) < 2;
}

function isSpecificAwsService(name: string): boolean {
  const normalized = name.toLowerCase();
  return (
    normalized !== "aws" &&
    (normalized.includes("aws") || normalized.startsWith("amazon "))
  );
}

function citations(sources: Citation[]): string {
  const visible = sources.slice(0, 3);
  const references = visible
    .map(
      (source) => `\`${source.path}${source.line ? `:${source.line}` : ""}\``,
    )
    .join(", ");
  const omitted = sources.length - visible.length;
  return omitted > 0
    ? `${references} (+${omitted} more locations)`
    : references;
}

function claim(text: string, sources: Citation[]): string {
  return `${text} (${citations(sources)})`;
}

export function renderOnboardingDocs(
  content: OnboardingContent,
  setupCommands: string[],
  graph: RepositoryGraph,
  _selection: DocumentationSelection,
  record: GenerationRecord,
): Map<string, string> {
  const diagram = renderRepositoryModuleDiagram(graph);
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
    "## System map",
    "Grouped by architectural layer. Arrows summarize resolved local imports. HTTP API arrows are heuristics, not verified runtime calls. Counts are distinct module links.",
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
  const modelServices = new Map(
    content.externalServices.map((service) => [
      service.name.toLowerCase(),
      service,
    ]),
  );
  const strongServices = graph.serviceCandidates.filter((service) =>
    service.evidence.some((item) => isStrongServiceSignal(item.signal)),
  );
  const suppressGenericAws = strongServices.some((service) =>
    isSpecificAwsService(service.name),
  );
  const listedServices = strongServices.filter(
    (service) => !(suppressGenericAws && service.name.toLowerCase() === "aws"),
  );
  const proseOnly = graph.serviceCandidates.filter(
    (service) =>
      !service.evidence.some((item) => isStrongServiceSignal(item.signal)),
  );
  if (!listedServices.length && !proseOnly.length)
    architecture.push(
      "- No external service references were detected in the supplied repository files.",
    );
  for (const service of listedServices) {
    const details = modelServices.get(service.name.toLowerCase());
    const evidence = service.evidence
      .filter((item) => isStrongServiceSignal(item.signal))
      .sort(
        (a, b) =>
          signalRank(a.signal) - signalRank(b.signal) ||
          a.path.localeCompare(b.path) ||
          a.line - b.line,
      )
      .map(({ path, line }) => ({ path, line }));
    const evidenceText = evidence.length
      ? citations(evidence)
      : "no retained file evidence";
    architecture.push(
      `- **${service.name}** — candidate; confirm whether this integration is active. Evidence: ${evidenceText}.${details ? ` ${claim(details.description, details.sources)}${details.envVars.length ? ` Environment variables: ${details.envVars.map((name) => `\`${name}\``).join(", ")}.` : ""}` : ""}`,
    );
  }
  if (proseOnly.length)
    architecture.push(
      `- Mentioned in prose only: ${proseOnly.map((service) => service.name).join(", ")}.`,
    );
  architecture.push(
    "",
    "## What this document doesn't know",
    "- Whether these components behave correctly at runtime or in production.",
    "- Whether the cited flows cover every user or operational path.",
  );

  const onboarding = [
    `<!-- Drafted by readyrepo v${record.version} on ${record.date}. Review and edit before committing. -->`,
    "# Onboarding",
    "",
    "Audience: new engineer or coding agent joining this repository.",
    "",
    "## How to use this guide",
    "Start with the verified setup commands, then follow the short reading path. Suggested fixes are scanner findings, not the orientation path; verify each step against the current repository state.",
    "",
    "## Setup commands",
    ...(setupCommands.length
      ? setupCommands.map((command) => `- \`${command}\``)
      : ["- No setup command could be verified from the project files."]),
    "",
    "## Reading path",
    ...content.readingPath
      .slice(0, 6)
      .map((item, index) => `${index + 1}. \`${item.path}\` — ${item.reason}`),
    "",
    "## Suggested fixes",
    ...(content.firstTasks.length
      ? content.firstTasks.map((task) => `- ${task.text} (${task.findingId})`)
      : ["- No finding-backed fix was supplied."]),
    "",
    "## Who to ask",
    "[Human: add the repository owner or team contact.]",
  ];
  const output = new Map<string, string>([
    ["ARCHITECTURE.md", `${architecture.join("\n")}\n`],
    ["ONBOARDING.md", `${onboarding.join("\n")}\n`],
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
