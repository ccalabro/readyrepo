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
import { redactLine, redactText } from "../security/redaction.js";
import { applyCorrections } from "./corrections.js";
import { resolveEvidence } from "./evidence.js";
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

export async function buildFindingsDocument(
  raw: unknown,
  context: RepoContext,
  now: Date = new Date(),
): Promise<FindingsDocument> {
  const report = raw as HarnessReport;
  if (!Array.isArray(report.checks))
    throw new Error("harness-score report did not contain checks.");
  const repo = await getRepoMetadata(context);
  const classified = classifyChecks(report.checks);
  const findings: Finding[] = [];
  for (const issue of classified) {
    const resolved = await Promise.all(
      issue.checks.map((check) => resolveEvidence(check, context)),
    );
    const evidence = resolved
      .flatMap((item) => item.evidence)
      .map(safeEvidence);
    const checkEvidence = issue.checks
      .map((check) => redactText(check.evidence))
      .join("; ");
    const remediation = issue.checks
      .map((check) => check.remediation)
      .join(" ");
    findings.push({
      id: issue.id,
      area: "ai-readiness",
      title: issue.title,
      observation: redactText(
        issue.checks.length > 1 ? issue.observation : checkEvidence,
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
    schemaVersion: "1.0",
    tool: { name: "readyrepo", version: "0.1.0", mappingVersion },
    scanners: [scannerResult(report)],
    repo,
    generatedAt: now.toISOString(),
    findings: [...corrected, ...supplementary],
    strengths,
    observations,
    notAssessed: notAssessedItems,
  };
  return findingsSchema.parse(document);
}
