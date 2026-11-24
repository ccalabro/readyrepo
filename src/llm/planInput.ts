import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import type { RepoContext } from "../facts/repoContext.js";
import { getRepoMetadata } from "../facts/repoFacts.js";
import { type FindingsDocument, findingsSchema } from "../findings/schema.js";
import { redactModelOutput } from "./redact.js";

export interface SavedPlanInput {
  document: FindingsDocument;
  provenance: string;
}

export async function loadSavedPlanInput(
  path: string,
  context: RepoContext,
): Promise<SavedPlanInput> {
  let text: string;
  try {
    const input = resolve(path);
    const source = (await stat(input)).isDirectory()
      ? resolve(input, "findings.json")
      : input;
    text = await readFile(source, "utf8");
  } catch {
    throw new Error(
      "Cannot read saved scan. --from requires a per-repository findings.json file or its scan-output directory.",
    );
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(
      "Saved scan is not valid JSON. Use the per-repository findings.json written by scan.",
    );
  }
  const parsed = findingsSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error(
      "Saved scan is not a valid per-repository findings document. Combined index.json and cross-repo.json are not plan inputs.",
    );
  const document = parsed.data;
  if (!["1.0", "1.1"].includes(document.schemaVersion))
    throw new Error(
      "Unsupported saved scan schema version; use a scan written with schema 1.0 or 1.1.",
    );
  if (
    new Set(document.findings.map(({ id }) => id)).size !==
    document.findings.length
  )
    throw new Error("Saved scan contains duplicate finding IDs.");
  const current = await getRepoMetadata(context);
  if (
    current.name !== document.repo.name ||
    current.commit !== document.repo.commit
  )
    throw new Error(
      "Saved scan repository name or commit does not match the target checkout. Use the matching checkout or create a fresh scan.",
    );
  if (current.dirty || document.repo.dirty)
    throw new Error(
      "Saved-scan planning requires both the recorded scan and current checkout to be clean. Commit or stash changes, then scan to an external output folder; otherwise omit --from to plan from a fresh scan. Dirty contents cannot be matched reliably by commit alone.",
    );
  return {
    document: redactModelOutput(document),
    provenance: `Saved scan: ${document.generatedAt}; commit ${current.commit}; schema ${document.schemaVersion}; SHA-256 ${createHash("sha256").update(text).digest("hex")}. Finding IDs and assessments come from this saved report; no readiness rescan was performed.`,
  };
}
