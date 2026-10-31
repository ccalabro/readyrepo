import { parse as parseYaml } from "yaml";
import { z } from "zod";
import type { FindingsDocument, Severity } from "./findings/schema.js";

const severitySchema = z.enum(["Critical", "High", "Medium", "Low"]);
const relativePattern = (value: string) =>
  !value.startsWith("/") &&
  !/^[A-Za-z]:[\\/]/.test(value) &&
  !value.includes("\\") &&
  !value.split("/").includes("..");

const configSchema = z
  .object({
    outputDir: z.string().min(1).optional(),
    severityOverrides: z
      .record(z.string().regex(/^[A-Z]+-\d+$/), severitySchema)
      .optional(),
    // SPEC-AMBIGUITY: Phase 2 does not define whether exclusions filter scanner checks, evidence or future AI input.
    excludedPaths: z
      .array(z.string().min(1).refine(relativePattern))
      .optional(),
    sendAllowlist: z
      .array(z.string().min(1).refine(relativePattern))
      .optional(),
  })
  .strict();

export type ReadyRepoConfig = z.infer<typeof configSchema>;

export function parseReadyRepoConfig(text: string): ReadyRepoConfig {
  let parsed: unknown;
  try {
    parsed = parseYaml(text);
  } catch (error) {
    throw new Error(
      `Cannot parse readyrepo.config.yaml: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const result = configSchema.safeParse(parsed ?? {});
  if (!result.success) {
    throw new Error(
      `Invalid readyrepo.config.yaml: ${result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`,
    );
  }
  return result.data;
}

export function applySeverityOverrides(
  document: FindingsDocument,
  overrides: ReadyRepoConfig["severityOverrides"],
): FindingsDocument {
  if (!overrides || Object.keys(overrides).length === 0) return document;
  const counters: Record<Severity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  const findings = document.findings.map((finding) => {
    const override =
      finding.source.scanner === "harness-score"
        ? overrides[finding.source.check]
        : undefined;
    const severity = override ?? finding.severity;
    const sequence = ++counters[severity];
    return { ...finding, severity, id: `AIR-${severity[0]}${sequence}` };
  });
  return { ...document, findings };
}
