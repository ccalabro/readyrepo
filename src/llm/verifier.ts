import { isAbsolute } from "node:path";
import type { RepoContext } from "../facts/repoContext.js";
import { isDocumentedCommand } from "../normalize/supplementary.js";
import { redactText } from "../security/redaction.js";

export interface DroppedClaim {
  claim: string;
  reason: string;
}

export interface CitationVerification<T> {
  value: T;
  dropped: DroppedClaim[];
}

interface CheckResult {
  value: unknown;
  valid: boolean;
  reason?: string;
}

function safeClaim(value: unknown): string {
  if (value && typeof value === "object" && "text" in value) {
    const text = (value as { text?: unknown }).text;
    if (typeof text === "string") return redactText(text).slice(0, 180);
  }
  return "Unverified generated claim";
}

async function verifyNode(
  value: unknown,
  context: RepoContext,
  files: Set<string>,
  findingIds: Set<string>,
): Promise<CheckResult> {
  if (Array.isArray(value)) {
    const entries = await Promise.all(
      value.map((item) => verifyNode(item, context, files, findingIds)),
    );
    return {
      value: entries.filter((entry) => entry.valid).map((entry) => entry.value),
      valid: true,
    };
  }
  if (!value || typeof value !== "object") return { value, valid: true };

  const item = value as Record<string, unknown>;
  if (typeof item.path === "string") {
    if (isAbsolute(item.path) || item.path.split(/[\\/]/).includes(".."))
      return { value, valid: false, reason: "path is outside the repository" };
    if (!files.has(item.path))
      return {
        value,
        valid: false,
        reason: `path does not exist: ${item.path}`,
      };
    if (item.line !== undefined) {
      const text = await context.readText(item.path);
      if (
        !Number.isInteger(item.line) ||
        (item.line as number) < 1 ||
        (item.line as number) > (text?.split(/\r?\n/).length ?? 0)
      )
        return {
          value,
          valid: false,
          reason: `line does not exist: ${item.path}:${String(item.line)}`,
        };
    }
  }
  if (typeof item.command === "string") {
    if (!(await isDocumentedCommand(context, item.command)))
      return {
        value,
        valid: false,
        reason: `command is not documented: ${item.command}`,
      };
    const references =
      item.command.match(
        /(?:^|\s)(?:\.\/)?(?:test|tests|src|scripts)\/[^\s]+/g,
      ) ?? [];
    for (const reference of references) {
      const path = reference
        .trim()
        .replace(/^\.\//, "")
        .replace(/[,'"`]+$/, "");
      if (/\.(?:[cm]?[jt]sx?|py|sh)$/.test(path) && !files.has(path))
        return {
          value,
          valid: false,
          reason: `command references a missing file: ${path}`,
        };
    }
  }
  if (typeof item.findingId === "string" && !findingIds.has(item.findingId))
    return {
      value,
      valid: false,
      reason: `finding does not exist: ${item.findingId}`,
    };

  const output: Record<string, unknown> = {};
  let invalidSourceReason: string | undefined;
  for (const [key, child] of Object.entries(item)) {
    if (key === "sources" && Array.isArray(child)) {
      const sources: unknown[] = [];
      for (const source of child) {
        const checked = await verifyNode(source, context, files, findingIds);
        if (checked.valid) sources.push(checked.value);
        else invalidSourceReason ??= checked.reason;
      }
      output[key] = sources;
      continue;
    }
    const checked = await verifyNode(child, context, files, findingIds);
    output[key] = checked.value;
  }
  if (
    typeof item.text === "string" &&
    Array.isArray(item.sources) &&
    (output.sources as unknown[]).length === 0
  )
    return {
      value,
      valid: false,
      reason: invalidSourceReason ?? "claim has no verified source",
    };
  if (
    "decision" in item &&
    Array.isArray(item.sources) &&
    (output.sources as unknown[]).length < 2
  )
    return {
      value,
      valid: false,
      reason: "decision has fewer than two verified source files",
    };
  if (
    typeof item.description === "string" &&
    Array.isArray(item.sources) &&
    (output.sources as unknown[]).length === 0
  )
    return { value, valid: false, reason: "service has no verified source" };
  if (Array.isArray(item.steps) && (output.steps as unknown[]).length === 0)
    return { value, valid: false, reason: "flow has no verified steps" };
  return { value: output, valid: true };
}

export async function verifyCitations<T>(
  value: T,
  context: RepoContext,
  validFindingIds: string[],
): Promise<CitationVerification<T>> {
  const files = new Set(await context.listFiles());
  const findingIds = new Set(validFindingIds);
  const dropped: DroppedClaim[] = [];

  async function verifyTopLevel(input: unknown): Promise<unknown> {
    if (Array.isArray(input)) {
      const output: unknown[] = [];
      for (const item of input) {
        const checked = await verifyNode(item, context, files, findingIds);
        if (!checked.valid)
          dropped.push({
            claim: safeClaim(item),
            reason: redactText(checked.reason ?? "invalid citation"),
          });
        else output.push(checked.value);
      }
      return output;
    }
    if (!input || typeof input !== "object") return input;
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(input)) {
      if (Array.isArray(child)) {
        output[key] = await verifyTopLevel(child);
        continue;
      }
      const checked = await verifyNode(child, context, files, findingIds);
      if (!checked.valid) {
        dropped.push({
          claim: safeClaim(child),
          reason: redactText(checked.reason ?? "invalid citation"),
        });
      } else output[key] = checked.value;
    }
    return output;
  }

  return {
    value: (await verifyTopLevel(value)) as T,
    dropped,
  };
}
