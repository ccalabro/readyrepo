import type { ReadingPack } from "../llm/readingPack.js";

export function renderAgentPrompt(input: {
  repositoryPath: string;
  pack: ReadingPack;
  findingIds: string[];
}): string {
  const readingOrder = input.pack.files
    .map((file) => `- ${file.role}: ${file.path}`)
    .join("\n");
  const findings = input.findingIds.length
    ? input.findingIds.map((id) => `- ${id}`).join("\n")
    : "- None";
  const specGap = input.pack.missingSpec
    ? "No primary spec was found.\n\n"
    : "";

  return [
    `Open Claude Code, Codex, Grok, or Copilot at ${input.repositoryPath} and paste this prompt.`,
    "",
    "Read these repository paths in order. Do not expect their contents to be inlined here.",
    readingOrder || "- None",
    "",
    specGap.trimEnd(),
    "Use these finding IDs. Do not invent others.",
    findings,
    "",
    "Draft onboarding docs in your own workspace. Do not write them into this repository unless the user asks.",
  ]
    .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
    .join("\n")
    .concat("\n");
}
