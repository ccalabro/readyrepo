import { LineCounter, parseDocument } from "yaml";
import type { EvidenceItem } from "../findings/schema.js";
import { redactText } from "../security/redaction.js";
import type { RepoContext } from "./repoContext.js";

export interface CiInspection {
  files: string[];
  tests: "present" | "absent" | "unknown";
  evidence: EvidenceItem[];
  commands: Array<{ command: string; path: string; line: number }>;
  reason: string;
}

const ciPath =
  /^(?:\.github\/workflows\/.*|\.circleci\/.*|\.buildkite\/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml)$/i;
export function isCiPath(path: string): boolean {
  return ciPath.test(path);
}

const invocation =
  /^(?:corepack\s+)?(?:uv\s+run\s+pytest\b|pytest\b|python\s+-m\s+pytest\b|(?:npm|pnpm|yarn)\s+(?:run\s+)?test\b|go\s+test\b|cargo\s+test\b)/i;
function isTestCommand(command: string): boolean {
  const clean = command.trim().replace(/^\$\s*/, "");
  if (/^(?:echo|printf|#)\b/i.test(clean)) return false;
  return invocation.test(clean);
}

export async function inspectCi(context: RepoContext): Promise<CiInspection> {
  const files = (await context.listFiles()).filter(isCiPath).sort();
  if (!files.length)
    return {
      files,
      tests: "absent",
      evidence: [
        {
          kind: "absence",
          command:
            "rg --no-messages --files --hidden | rg '^(?:\\.github/workflows/.*|\\.circleci/.*|\\.buildkite/.*|bitbucket-pipelines\\.ya?ml|\\.gitlab-ci\\.ya?ml)$'",
          result: "(no output)",
        },
      ],
      commands: [],
      reason:
        "No supported checked-in CI configuration was found in the scoped inventory.",
    };
  const commands: CiInspection["commands"] = [];
  const invocations: Array<{ path: string; line: number }> = [];
  let unknown = false;
  for (const path of files) {
    if (!/^(?:bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml)$/i.test(path)) {
      unknown = true;
      continue;
    }
    const content = await context.readText(path);
    if (content === null) {
      unknown = true;
      continue;
    }
    const counter = new LineCounter();
    const doc = parseDocument(content, { lineCounter: counter });
    if (doc.errors.length) {
      unknown = true;
      continue;
    }
    let parsed: unknown;
    try {
      parsed = doc.toJS({ maxAliasCount: 100 });
    } catch {
      unknown = true;
      continue;
    }
    const root = parsed as Record<string, unknown> | null;
    if (!root || typeof root !== "object") {
      unknown = true;
      continue;
    }
    const pipelines = root.pipelines as Record<string, unknown> | undefined;
    if (!pipelines || typeof pipelines !== "object") {
      unknown = true;
      continue;
    }
    const active = Object.entries(pipelines).filter(
      ([key]) => key !== "default" || pipelines.default !== undefined,
    );
    if (!active.length) {
      unknown = true;
      continue;
    }
    const scriptNodes: Array<{ value: unknown; line: number }> = [];
    const walk = (node: unknown, activeMode = false): void => {
      if (Array.isArray(node)) {
        for (const child of node) walk(child, activeMode);
        return;
      }
      if (!node || typeof node !== "object") return;
      const obj = node as Record<string, unknown>;
      for (const [key, value] of Object.entries(obj)) {
        if (key === "definitions") continue;
        if (key === "script") {
          if (Array.isArray(value)) {
            for (const item of value)
              if (typeof item === "string")
                scriptNodes.push({
                  value: item,
                  line: lineForCommand(content, item),
                });
          } else if (typeof value === "string") {
            scriptNodes.push({ value, line: lineForCommand(content, value) });
          }
        } else walk(value, activeMode);
      }
    };
    for (const [, pipeline] of active) walk(pipeline, true);
    const pipelineLine = content
      .split(/\r?\n/)
      .findIndex((line) => /^pipelines\s*:/i.test(line.trim()));
    if (pipelineLine >= 0) {
      content
        .split(/\r?\n/)
        .slice(pipelineLine + 1)
        .forEach((line, offset) => {
          if (/^\s*script\s*:\s*\*[A-Za-z0-9_-]+\s*(?:#.*)?$/.test(line))
            invocations.push({ path, line: pipelineLine + offset + 2 });
        });
    }
    for (const item of scriptNodes) {
      const script = String(item.value);
      // Do not infer execution from text inside an unsupported shell program.
      if (
        /\$\{|\$\(|<<|\b(?:source|if|then|fi|for|while|case|exit|return)\b/.test(
          script,
        )
      ) {
        unknown = true;
        continue;
      }
      for (const line of script.split(/\r?\n/)) {
        const command = line.trim();
        if (!command || command.startsWith("#")) continue;
        if (/^(?:sh|bash|zsh)\s+.*(?:-c|--command)\b/.test(command))
          unknown = true;
        commands.push({
          command: redactText(command).slice(0, 300),
          path,
          line: lineForCommand(content, command),
        });
      }
    }
  }
  const tests = commands.some(({ command }) => isTestCommand(command))
    ? "present"
    : unknown
      ? "unknown"
      : "absent";
  return {
    files,
    tests,
    commands,
    evidence: commands.length
      ? [
          ...commands.slice(0, 20).map(({ path, line, command }) => ({
            kind: "file" as const,
            path,
            line,
            excerpt: redactText(command).slice(0, 120),
          })),
          ...invocations.slice(0, 20).map(({ path, line }) => ({
            kind: "file" as const,
            path,
            line,
            excerpt: "Active pipeline invokes an anchored script.",
          })),
        ]
      : [
          {
            kind: "scanner" as const,
            text:
              tests === "unknown"
                ? "CI configuration could not be interpreted with confidence."
                : "Supported CI configurations contain no active test invocation.",
          },
        ],
    reason:
      tests === "present"
        ? "A supported active CI script invokes a test command."
        : tests === "unknown"
          ? "CI configuration is ambiguous or uses an unsupported dialect."
          : "Supported CI configurations contain no active test invocation.",
  };
}

function lineForCommand(content: string, command: string): number {
  const lines = content.split(/\r?\n/);
  const target = command.trim();
  const indexes = lines.flatMap((line, index) =>
    line
      .trim()
      .replace(/^[- ]+/, "")
      .replace(/^['"]|['"]$/g, "") === target
      ? [index]
      : [],
  );
  const index = indexes.at(-1);
  return index === undefined ? 1 : index + 1;
}
