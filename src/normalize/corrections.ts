import type { RepoContext } from "../facts/repoContext.js";
import type { FileEvidence, Finding } from "../findings/schema.js";
import { redactLine } from "../security/redaction.js";

export async function applyCorrections(
  findings: Finding[],
  context: RepoContext,
): Promise<Finding[]> {
  const files = await context.listFiles();
  const readme = files.find(
    (path) =>
      !path.includes("/") && /^readme\.md$/i.test(path) && path !== "README.md",
  );
  if (!readme) return findings;

  const corrected = findings.map((finding) => ({ ...finding }));
  const index = corrected.findIndex(
    (finding) =>
      finding.source.scanner === "harness-score" &&
      finding.source.check === "CTX-07",
  );
  if (index < 0) return corrected;

  const firstLine =
    (await context.readText(readme))?.split(/\r?\n/, 1)[0] ?? "";
  const evidence: FileEvidence = {
    kind: "file",
    path: readme,
    line: 1,
    ...(firstLine ? { excerpt: redactLine(firstLine).slice(0, 120) } : {}),
  };
  const original = corrected[index];
  if (!original) return corrected;
  corrected[index] = {
    ...original,
    contested: { by: "readyrepo", evidence: [evidence] },
  };
  return corrected;
}
