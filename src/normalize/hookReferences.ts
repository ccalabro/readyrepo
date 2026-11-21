import type { RepoContext } from "../facts/repoContext.js";
import type { FindingAssessment } from "../findings/schema.js";
import type { ScannerCheck } from "./severity.js";

export interface HookReferences {
  paths: string[];
  complete: boolean;
}

export function extractHookScriptPaths(command: string): HookReferences {
  if (
    /\$\{|\$\(|`|<<|\n|\b(?:eval|source|exec|for|while|if|then|fi|case|function)\b/.test(
      command,
    )
  )
    return { paths: [], complete: false };
  const segments: string[][] = [[]];
  let token = "";
  let quote = "";
  let skipRedirect = false;
  const flush = () => {
    if (token && !skipRedirect) segments.at(-1)?.push(token);
    if (token) skipRedirect = false;
    token = "";
  };
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index] ?? "";
    if (quote) {
      if (char === quote) quote = "";
      else token += char;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      continue;
    }
    if (char === ">" || char === "<") {
      // A preceding descriptor (2>) and the following sink are shell syntax.
      if (/^\d+$/.test(token)) token = "";
      flush();
      while (/[><&]/.test(command[index + 1] ?? "")) index += 1;
      skipRedirect = true;
      continue;
    }
    if (/\s/.test(char)) {
      flush();
      continue;
    }
    if (/[;&|]/.test(char)) {
      flush();
      segments.push([]);
      continue;
    }
    if (char === "\\") return { paths: [], complete: false };
    token += char;
  }
  if (quote) return { paths: [], complete: false };
  flush();
  const paths = new Set<string>();
  for (const tokens of segments) {
    const tool = tokens[0] ?? "";
    let script: string | undefined;
    if (/^(?:python(?:3)?|bash|sh|node|deno|ruby|perl)$/.test(tool)) {
      let index = 1;
      while (tokens[index]?.startsWith("-")) {
        if (
          /^(?:-[cmerW]|--(?:eval|command|require|loader|import))(?:=|$)/.test(
            tokens[index] ?? "",
          )
        )
          return { paths: [...paths], complete: false };
        index += 1;
      }
      script = tokens[index];
      if (!script || !/\.(?:sh|bash|py|js|mjs|cjs|ts|rb)$/i.test(script))
        return { paths: [...paths], complete: false };
    } else if (
      tool.startsWith("./") ||
      (tool.includes("/") && /\.(?:sh|bash|py|js|mjs|cjs|ts|rb)$/i.test(tool))
    )
      script = tool;
    if (!script) continue;
    if (
      script.startsWith("/") ||
      /^[A-Za-z]:/.test(script) ||
      script.split("/").includes("..")
    )
      return { paths: [...paths], complete: false };
    paths.add(script.replace(/^\.\//, ""));
  }
  return { paths: [...paths].sort(), complete: true };
}

export async function assessHookChecks(
  checks: ScannerCheck[],
  context: RepoContext,
): Promise<Map<string, FindingAssessment>> {
  const results = new Map<string, FindingAssessment>();
  const hookChecks = checks.filter(
    (check) =>
      check.id === "HKS-05" && !check.passed && check.applicable !== false,
  );
  if (!hookChecks.length) return results;
  const files = await context.listFiles();
  const configPaths = files.filter((path) =>
    /^(?:hooks\.json|\.claude\/(?:settings(?:\.local)?\.json|hooks\/[^/]+\.json))$/i.test(
      path,
    ),
  );
  for (const check of hookChecks) {
    let incomplete = false;
    const missing = new Set<string>();
    const evidence: FindingAssessment["evidence"] = [];
    let recognized = false;
    let explainedRedirection = false;
    for (const path of configPaths) {
      const text = await context.readText(path);
      if (text === null) continue;
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        continue;
      }
      const commands: string[] = [];
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          for (const child of node) visit(child);
          return;
        }
        if (!node || typeof node !== "object") return;
        const record = node as Record<string, unknown>;
        if (typeof record.command === "string") commands.push(record.command);
        for (const [key, child] of Object.entries(record))
          if (key === "hooks" || key === "command" || Array.isArray(child))
            visit(child);
      };
      visit(value);
      if (!commands.length) continue;
      recognized = true;
      for (const command of commands) {
        const refs = extractHookScriptPaths(command);
        if (!refs.complete) {
          incomplete = true;
          continue;
        }
        if (
          />\s*\/dev\/null|2>&1|\|\||&&/.test(command) &&
          refs.paths.length === 0
        )
          explainedRedirection = true;
        for (const script of refs.paths) {
          if (!files.includes(script)) missing.add(script);
          else evidence.push({ kind: "file", path: script, line: 1 });
        }
      }
      evidence.push({ kind: "file", path, line: 1 });
    }
    if (!recognized) continue;
    const reported = extractHookScriptPaths(check.evidence);
    if (!reported.complete) incomplete = true;
    for (const script of reported.paths)
      if (!files.includes(script)) missing.add(script);
    if (incomplete) {
      results.set(check.id, {
        verdict: "unverified",
        reason:
          "Hook command uses dynamic or unsupported shell syntax; static inspection cannot establish referenced scripts.",
        evidence: evidence.slice(0, 10),
      });
    } else if (missing.size) {
      results.set(check.id, {
        verdict: "supported",
        reason: `Hook configuration references missing literal script paths: ${[...missing].join(", ")}.`,
        evidence: [
          ...evidence,
          ...[...missing].map((path) => ({
            kind: "scanner" as const,
            text: `Missing referenced script: ${path}`,
          })),
        ].slice(0, 10),
      });
    } else if (explainedRedirection) {
      results.set(check.id, {
        verdict: "false-positive",
        reason:
          "Supported hook configuration contains no missing literal script references; shell operators and redirections are not script paths.",
        evidence: evidence.length
          ? evidence.slice(0, 10)
          : [
              {
                kind: "scanner",
                text: "No missing literal hook script reference was found.",
              },
            ],
      });
    } else {
      results.set(check.id, {
        verdict: "unverified",
        reason:
          "No missing literal script path was established from supported hook configuration.",
        evidence: evidence.slice(0, 10),
      });
    }
  }
  return results;
}
