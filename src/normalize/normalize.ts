import { isAbsolute, relative, sep } from "node:path";
import { TOOL_VERSION } from "harness-score";
import type { RepoContext } from "../facts/repoContext.js";
import { getRepoMetadata } from "../facts/repoFacts.js";
import type {
  EvidenceItem,
  Finding,
  FindingsDocument,
  Strength,
} from "../findings/schema.js";
import { findingsSchema, notAssessed } from "../findings/schema.js";
import {
  redactLine,
  redactText,
  sanitizeRawReport,
} from "../security/redaction.js";
import { version } from "../version.js";
import { applyCorrections } from "./corrections.js";
import { resolveEvidence } from "./evidence.js";
import { assessHookChecks } from "./hookReferences.js";
import {
  classifyChecks,
  mappingVersion,
  type ScannerCheck,
} from "./severity.js";
import { runSupplementaryChecks } from "./supplementary.js";

interface HarnessReport {
  tool?: { name?: string; version?: string };
  score?: { earned?: number; max?: number; percent?: number };
  level?: { index?: number; name?: string };
  checks?: ScannerCheck[];
  detectedHarnesses?: string[];
  truncated?: boolean;
}

function scannerResult(report: HarnessReport) {
  return {
    id: "harness-score",
    version: report.tool?.version ?? TOOL_VERSION,
    score: {
      earned: report.score?.earned ?? 0,
      max: report.score?.max ?? 0,
      percent: report.score?.percent ?? 0,
    },
    level: `L${report.level?.index ?? 0} ${report.level?.name ?? "Unknown"}`,
  };
}

function safeEvidence(item: EvidenceItem): EvidenceItem {
  if (item.kind === "file") {
    return item.excerpt
      ? { ...item, excerpt: redactLine(item.excerpt).slice(0, 120) }
      : item;
  }
  if (item.kind === "command" || item.kind === "absence") {
    return { ...item, result: redactText(item.result).slice(0, 300) };
  }
  return { ...item, text: redactText(item.text).slice(0, 300) };
}

function safeScannerText(
  value: string,
  context: RepoContext,
  files: string[],
): string {
  return redactText(value).replace(
    /(?:^|\s)(\/[^\s,;:)]+|[A-Za-z]:[\\/][^\s,;:)]+)/g,
    (match, rawPath: string) => {
      const relativePath = relative(context.root, rawPath).split(sep).join("/");
      if (
        isAbsolute(rawPath) &&
        !relativePath.startsWith("../") &&
        relativePath !== ".." &&
        files.includes(relativePath)
      )
        return match.replace(rawPath, relativePath);
      return match.replace(rawPath, "[path outside scoped inventory]");
    },
  );
}

export async function buildFindingsDocument(
  raw: unknown,
  context: RepoContext,
  now: Date = new Date(),
): Promise<FindingsDocument> {
  const report = raw as HarnessReport;
  if (!Array.isArray(report.checks))
    throw new Error("harness-score report did not contain checks.");
  const repo = await getRepoMetadata(context);
  const hookAssessments = await assessHookChecks(report.checks, context);
  const classified = classifyChecks(report.checks, hookAssessments);
  const findings: Finding[] = [];
  for (const issue of classified) {
    const inventory = await context.listFiles();
    const hintedPaths = issue.checks
      .flatMap((check) =>
        [
          ...check.evidence.matchAll(
            /\b(?:found|detected|located|observed|present\s+at|exists\s+at)\s+(\/[^\s,;:)]+|[A-Za-z]:[\\/][^\s,;:)]+|[./A-Za-z0-9_-]+\/[A-Za-z0-9_./-]+\.[A-Za-z0-9_-]+)(?=$|[\s.,;:)])/gi,
          ),
        ].map((match) => match[1] ?? ""),
      )
      .filter(Boolean);
    const outOfScopePaths = hintedPaths.filter((path) => {
      if (isAbsolute(path)) {
        const relativePath = relative(context.root, path).split(sep).join("/");
        return (
          relativePath.startsWith("../") ||
          relativePath === ".." ||
          !inventory.includes(relativePath)
        );
      }
      return !inventory.includes(path.replace(/^\.\//, ""));
    });
    const scopeOnly =
      hintedPaths.length > 0 && outOfScopePaths.length === hintedPaths.length;
    const scopeMixed = outOfScopePaths.length > 0 && !scopeOnly;
    const resolved = await Promise.all(
      issue.checks.map((check) => resolveEvidence(check, context)),
    );
    const evidence = (
      scopeOnly
        ? [
            {
              evidence: [
                {
                  kind: "scanner" as const,
                  text: "Upstream evidence was outside the scoped inventory.",
                },
              ],
              reproduce: "rg --no-messages --files --hidden",
            },
          ]
        : resolved
    )
      .flatMap((item) => item.evidence)
      .map(safeEvidence);
    const checkEvidence = issue.checks
      .map((check) => safeScannerText(check.evidence, context, inventory))
      .join("; ");
    const remediation = issue.checks
      .map((check) =>
        check.id === "HYG-05"
          ? "Decide on appropriate license terms with the repository owner; absence alone does not establish intent."
          : check.remediation,
      )
      .join(" ");
    const assessment = scopeOnly
      ? {
          verdict: issue.checks.every((check) => check.id === "READY-04")
            ? ("not-applicable" as const)
            : ("unverified" as const),
          reason: `raw scanner scope refers only to paths outside readyrepo's scoped inventory; review scope before treating this as a root-level finding.${issue.checks.every((check) => check.id === "READY-04") ? " This length check is recomputed from scoped instruction files." : ""}`,
          evidence: [
            {
              kind: "scanner" as const,
              text: "Upstream evidence was outside the scoped inventory.",
            },
          ],
        }
      : scopeMixed
        ? {
            verdict: "unverified" as const,
            reason:
              "Raw scanner scope mixes paths inside and outside readyrepo's scoped inventory; review scope before deciding.",
            evidence: [
              {
                kind: "scanner" as const,
                text: "Raw scanner scope was mixed with scoped inventory.",
              },
            ],
          }
        : issue.assessment;
    findings.push({
      id: issue.id,
      area: "ai-readiness",
      title: scopeOnly
        ? "Scanner evidence is outside scoped inventory"
        : issue.title,
      observation: redactText(
        scopeOnly
          ? "The upstream scanner cited evidence outside the scoped repository inventory; review scan scope before treating this as a root-level finding."
          : scopeMixed
            ? "The upstream scanner cited evidence both inside and outside the scoped inventory; review the raw scanner scope before deciding."
            : issue.assessment ||
                issue.reviewChecks?.length ||
                issue.checks.length > 1
              ? issue.observation
              : checkEvidence,
      ).slice(0, 500),
      severity: issue.severity,
      status: "lead",
      evidence: evidence.length
        ? evidence
        : [{ kind: "scanner", text: "Scanner evidence was unavailable." }],
      ...(resolved.some((item) => item.evidenceQuality === "scanner-only")
        ? { evidenceQuality: "scanner-only" }
        : {}),
      reproduce: resolved[0]?.reproduce ?? "rg --no-messages --files --hidden",
      days: issue.days,
      source: issue.source,
      remediation: redactText(remediation).slice(0, 500),
      contested: null,
      ...(assessment
        ? {
            assessment: {
              ...assessment,
              reason: redactText(assessment.reason).slice(0, 500),
              evidence: assessment.evidence.map(safeEvidence),
            },
          }
        : {}),
    });
  }
  const corrected = await applyCorrections(findings, context);
  const supplementary = await runSupplementaryChecks(context, corrected);
  const strengths: Strength[] = [];
  for (const check of report.checks) {
    if (!check.passed || check.applicable === false) continue;
    const resolved = await resolveEvidence(check, context);
    strengths.push({
      title: redactText(check.title),
      evidence: resolved.evidence.map(safeEvidence),
      source: { scanner: "harness-score", check: check.id },
    });
  }
  const detectedHarnesses = [...(report.detectedHarnesses ?? [])].sort();
  const observations = detectedHarnesses.length
    ? [`Detected harnesses: ${detectedHarnesses.map(redactText).join(", ")}`]
    : [];
  observations.push(
    "Raw harness-score output uses its own scan scope and may include paths excluded from readyrepo repository context.",
  );
  const skipped = report.checks
    .filter((check) => check.applicable === false)
    .map((check) => check.id);
  const notAssessedItems: string[] = [...notAssessed];
  if (skipped.length)
    notAssessedItems.push(
      `Harness checks not applicable: ${skipped.join(", ")}`,
    );
  if (report.truncated)
    observations.push("harness-score reported an incomplete scan.");
  const document: FindingsDocument = {
    schemaVersion: "1.1",
    tool: { name: "readyrepo", version, mappingVersion },
    scanners: [scannerResult(report)],
    repo,
    generatedAt: now.toISOString(),
    findings: [...corrected, ...supplementary],
    strengths,
    observations,
    notAssessed: notAssessedItems,
  };
  return findingsSchema.parse(sanitizeRawReport(document));
}
