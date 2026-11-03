import type { RepoContext } from "../facts/repoContext.js";
import { redactText } from "../security/redaction.js";

export function redactModelOutput<T>(value: T): T {
  if (typeof value === "string") return redactText(value) as T;
  if (Array.isArray(value)) return value.map(redactModelOutput) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        redactModelOutput(item),
      ]),
    ) as T;
  return value;
}

export interface SendableFile {
  path: string;
  content: string;
}

export interface WithheldFile {
  path: string;
  reason: string;
}

export interface SendableSelection {
  files: SendableFile[];
  withheld: WithheldFile[];
}

const envExamples = new Set([".env.example", ".env.sample"]);

function isDeniedPath(path: string): string | undefined {
  const name = path.split("/").at(-1) ?? path;
  if (name.startsWith(".env") && !envExamples.has(name))
    return "credential file";
  if (
    /\.(?:pem|key|p12|pfx)$/i.test(name) ||
    /^id_(?:rsa|ed25519)/i.test(name) ||
    [".npmrc", ".pypirc", ".netrc"].includes(name.toLowerCase()) ||
    /^credentials/i.test(name) ||
    /^secrets\./i.test(name) ||
    /\.tfstate/i.test(name) ||
    /(?:^|\/)(?:\.aws|\.ssh)(?:\/|$)/i.test(path)
  )
    return "credential file";
  return undefined;
}

function matchesGlob(path: string, pattern: string): boolean {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "\u0001")
    .replace(/\*\*/g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replaceAll("\u0000", ".*")
    .replaceAll("\u0001", "(?:.*/)?");
  return new RegExp(`^${escaped}$`).test(path);
}

function envKeys(content: string): string {
  return content
    .split(/\r?\n/)
    .map(
      (line) =>
        /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line)?.[1],
    )
    .filter((key): key is string => Boolean(key))
    .join("\n");
}

function looksBinary(content: string): boolean {
  return [...content].some((character) => {
    const code = character.codePointAt(0) ?? 0;
    return (code < 32 && ![9, 10, 13].includes(code)) || code === 65533;
  });
}

export async function selectSendableFiles(
  context: RepoContext,
  sendAllowlist?: string[],
  credentialPaths: string[] = [],
  includePaths?: Set<string>,
): Promise<SendableSelection> {
  const tracked = new Set(
    (
      await context.git([
        "ls-files",
        "--cached",
        "--others",
        "--exclude-standard",
        "-z",
      ])
    )
      .split("\0")
      .filter(Boolean),
  );
  const credentials = new Set(credentialPaths);
  const selection: SendableSelection = { files: [], withheld: [] };
  for (const path of (await context.listFiles()).sort()) {
    if (includePaths && !includePaths.has(path)) continue;
    if (!tracked.has(path)) {
      selection.withheld.push({ path, reason: "git-ignored" });
      continue;
    }
    const denied = isDeniedPath(path);
    if (denied) {
      selection.withheld.push({ path, reason: denied });
      continue;
    }
    if (credentials.has(path)) {
      selection.withheld.push({ path, reason: "credential finding" });
      continue;
    }
    if (
      sendAllowlist &&
      !sendAllowlist.some((pattern) => matchesGlob(path, pattern))
    ) {
      selection.withheld.push({ path, reason: "outside sendAllowlist" });
      continue;
    }
    const content = await context.readText(path);
    if (content === null || looksBinary(content)) {
      selection.withheld.push({ path, reason: "binary or unreadable" });
      continue;
    }
    selection.files.push({
      path,
      content: redactText(
        envExamples.has(path.split("/").at(-1) ?? path)
          ? envKeys(content)
          : content,
      ),
    });
  }
  return selection;
}
