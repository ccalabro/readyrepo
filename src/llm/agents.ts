import { discoverCommands } from "../facts/commands.js";
import type { RepoContext } from "../facts/repoContext.js";
import { redactText } from "../security/redaction.js";

export interface AgentFileOptions {
  version: string;
  date: string;
}

function detectedBoundaries(files: string[], directories: string[]): string[] {
  const names = new Set<string>();
  for (const path of [...files, ...directories]) {
    for (const segment of path.split("/")) {
      if (
        /^(?:dist|build|coverage|generated|vendor|third_party|node_modules)$/i.test(
          segment,
        )
      )
        names.add(`${segment}/`);
    }
  }
  return [...names].sort();
}

function purposeLabel(purpose: string): string {
  return purpose === "typecheck"
    ? "Type check"
    : purpose === "single-test"
      ? "Single test"
      : purpose[0]?.toUpperCase() + purpose.slice(1);
}

export async function generateAgentFiles(
  context: RepoContext,
  options: AgentFileOptions,
): Promise<Map<string, string>> {
  const files = await context.listFiles();
  const directories = (await context.listDirectories?.()) ?? [];
  const commands = await discoverCommands(context);
  const boundaries = detectedBoundaries(files, directories);
  const documented = commands.filter(
    (item) => item.provenance === "documented",
  );
  const inferred = commands.filter((item) => item.provenance === "inferred");
  const requiredChecks = documented.filter((item) =>
    ["test", "lint", "typecheck"].includes(item.purpose),
  );
  const commandLines = documented.map(
    (item) =>
      `- ${purposeLabel(item.purpose)} (cwd \`${item.cwd}\`): \`${item.command}\` — source \`${item.source.path}:${item.source.line}\`.`,
  );
  const lines = [
    `<!-- Drafted by readyrepo v${options.version} on ${options.date}. Review and edit before committing. -->`,
  ];
  if (commandLines.length) lines.push("", "## Commands", ...commandLines);
  else
    lines.push(
      "",
      "## Commands",
      "- No documented command sequence was found.",
    );
  if (inferred.length)
    lines.push(
      "",
      "## Candidate commands — confirm before use",
      ...inferred.map(
        (item) =>
          `- Candidate: \`${item.command}\` from \`${item.cwd}\` (inferred from \`${item.source.path}\`).`,
      ),
    );
  lines.push(
    "",
    "## Conventions that differ from defaults",
    "<!-- Add only concrete repository rules that differ from common defaults. -->",
  );
  if (boundaries.length)
    lines.push(
      "",
      "## Boundaries",
      `- Avoid editing generated or vendored files under: ${boundaries.map((item) => `\`${item}\``).join(", ")}.`,
    );
  if (requiredChecks.length)
    lines.push(
      "",
      "## Before you finish",
      ...requiredChecks.map(
        (item) =>
          `- Run \`${item.command}\` from \`${item.cwd}\` (source \`${item.source.path}:${item.source.line}\`).`,
      ),
    );
  const output = new Map<string, string>();
  output.set("AGENTS.md", redactText(`${lines.join("\n")}\n`));
  output.set(
    "CLAUDE.md",
    `@AGENTS.md\n<!-- Drafted by readyrepo v${options.version} on ${options.date}. Review and edit before committing. -->\n`,
  );
  return output;
}
