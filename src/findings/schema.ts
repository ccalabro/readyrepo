import { z } from "zod";

export const severitySchema = z.enum(["Critical", "High", "Medium", "Low"]);

export const fileEvidenceSchema = z.object({
  kind: z.literal("file"),
  path: z
    .string()
    .min(1)
    .refine(
      (path) =>
        !path.startsWith("/") &&
        !/^[A-Za-z]:[\\/]/.test(path) &&
        !path.includes("\\") &&
        !path.split("/").includes(".."),
      "path must be a repository-relative POSIX path",
    ),
  line: z.number().int().min(1),
  excerpt: z.string().max(120).optional(),
});

export const commandEvidenceSchema = z.object({
  kind: z.literal("command"),
  command: z.string().min(1),
  result: z.string().max(300),
});

export const absenceEvidenceSchema = z.object({
  kind: z.literal("absence"),
  command: z.string().min(1),
  result: z.string().max(300),
});

export const scannerEvidenceSchema = z.object({
  kind: z.literal("scanner"),
  text: z.string().min(1).max(300),
});

export const evidenceItemSchema = z.discriminatedUnion("kind", [
  fileEvidenceSchema,
  commandEvidenceSchema,
  absenceEvidenceSchema,
  scannerEvidenceSchema,
]);

export const repoEvidenceItemSchema = z.discriminatedUnion("kind", [
  fileEvidenceSchema.extend({ repo: z.string().min(1) }),
  commandEvidenceSchema.extend({ repo: z.string().min(1) }),
  absenceEvidenceSchema.extend({ repo: z.string().min(1) }),
  scannerEvidenceSchema.extend({ repo: z.string().min(1) }),
]);

const assessmentShape = {
  verdict: z.enum([
    "supported",
    "unverified",
    "false-positive",
    "not-applicable",
  ]),
  reason: z.string().min(1).max(500),
};
function assessmentSchema(
  evidenceSchema: typeof evidenceItemSchema | typeof repoEvidenceItemSchema,
) {
  return z
    .object({ ...assessmentShape, evidence: z.array(evidenceSchema) })
    .superRefine((assessment, ctx) => {
      if (
        ["supported", "false-positive"].includes(assessment.verdict) &&
        assessment.evidence.length === 0
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["evidence"],
          message: "This verdict requires evidence",
        });
      }
    });
}
const findingAssessmentSchema = assessmentSchema(evidenceItemSchema);
const crossFindingAssessmentSchema = assessmentSchema(repoEvidenceItemSchema);

export const daysSchema = z
  .object({
    low: z.number().min(0),
    high: z.number().min(0),
  })
  .refine((days) => days.low <= days.high, "days.low must be <= days.high");

export const sourceSchema = z.object({
  scanner: z.string().min(1),
  check: z.string().min(1),
});

export const findingSchema = z
  .object({
    id: z.string().regex(/^AIR-[CHML]\d+$/),
    area: z.literal("ai-readiness"),
    title: z.string().min(1),
    observation: z.string().min(1),
    severity: severitySchema,
    status: z.literal("lead"),
    evidence: z.array(evidenceItemSchema).min(1),
    evidenceQuality: z.literal("scanner-only").optional(),
    reproduce: z.string().min(1),
    days: daysSchema.optional(),
    source: sourceSchema,
    remediation: z.string().min(1),
    contested: z
      .object({
        by: z.literal("readyrepo"),
        evidence: z.array(evidenceItemSchema).min(1),
      })
      .nullable(),
    assessment: findingAssessmentSchema.optional(),
  })
  .superRefine((finding, issueContext) => {
    const letter = { Critical: "C", High: "H", Medium: "M", Low: "L" }[
      finding.severity
    ];
    if (!finding.id.startsWith(`AIR-${letter}`)) {
      issueContext.addIssue({
        code: "custom",
        path: ["id"],
        message: "ID letter must match severity",
      });
    }
  });

export const crossRepoFindingSchema = z.object({
  id: z.string().regex(/^AIX-[HML]\d+$/),
  area: z.literal("ai-readiness"),
  title: z.string().min(1),
  observation: z.string().min(1),
  severity: z.enum(["High", "Medium", "Low"]),
  status: z.literal("lead"),
  evidence: z.array(repoEvidenceItemSchema).min(1),
  evidenceQuality: z.literal("scanner-only").optional(),
  reproduce: z.string().min(1),
  days: daysSchema.optional(),
  source: sourceSchema,
  remediation: z.string().min(1),
  contested: z.null(),
  assessment: crossFindingAssessmentSchema.optional(),
  repos: z.array(z.string().min(1)).min(1),
});

export const crossRepoDocumentSchema = z.object({
  schemaVersion: z.string().regex(/^\d+\.\d+$/),
  findings: z.array(crossRepoFindingSchema),
});

export const strengthSchema = z.object({
  title: z.string().min(1),
  evidence: z.array(evidenceItemSchema).min(1),
  source: sourceSchema,
});

export const scannerSchema = z.object({
  id: z.string(),
  version: z.string(),
  score: z.object({
    earned: z.number(),
    max: z.number(),
    percent: z.number(),
  }),
  level: z.string(),
});

export const findingsSchema = z.object({
  schemaVersion: z.string().regex(/^\d+\.\d+$/),
  tool: z.object({
    name: z.literal("readyrepo"),
    version: z.string(),
    mappingVersion: z.string(),
  }),
  scanners: z.array(scannerSchema),
  repo: z.object({
    name: z.string(),
    commit: z.string(),
    shallow: z.boolean(),
    dirty: z.boolean(),
  }),
  generatedAt: z.string().datetime(),
  findings: z.array(findingSchema),
  strengths: z.array(strengthSchema),
  observations: z.array(z.string()),
  notAssessed: z.array(z.string()),
});

const severityCountsSchema = z.object({
  Critical: z.number().int().min(0),
  High: z.number().int().min(0),
  Medium: z.number().int().min(0),
  Low: z.number().int().min(0),
  rejected: z.number().int().min(0).optional(),
});

export const indexRepoSchema = z.object({
  name: z.string(),
  role: z.string().optional(),
  dir: z.string(),
  commit: z.string(),
  shallow: z.boolean(),
  dirty: z.boolean(),
  scanners: z.array(scannerSchema),
  counts: severityCountsSchema,
  status: z.literal("ok"),
});

export const indexErrorSchema = z.object({
  name: z.string(),
  path: z.string(),
  code: z.string(),
  message: z.string(),
});

export const indexSchema = z.object({
  schemaVersion: z.string().regex(/^\d+\.\d+$/),
  tool: z.object({
    name: z.literal("readyrepo"),
    version: z.string(),
    mappingVersion: z.string(),
  }),
  company: z.string().optional(),
  generatedAt: z.string().datetime(),
  repos: z.array(indexRepoSchema),
  crossRepo: z.object({
    counts: z.object({
      High: z.number().int(),
      Medium: z.number().int(),
      Low: z.number().int(),
    }),
  }),
  errors: z.array(indexErrorSchema),
});

export type FileEvidence = z.infer<typeof fileEvidenceSchema>;
export type EvidenceItem = z.infer<typeof evidenceItemSchema>;
export type Severity = z.infer<typeof severitySchema>;
export type Finding = z.infer<typeof findingSchema>;
export type FindingAssessment = NonNullable<Finding["assessment"]>;
export type CrossRepoFinding = z.infer<typeof crossRepoFindingSchema>;
export type RepoEvidenceItem = z.infer<typeof repoEvidenceItemSchema>;
export type Strength = z.infer<typeof strengthSchema>;
export type FindingsDocument = z.infer<typeof findingsSchema>;
export type IndexDocument = z.infer<typeof indexSchema>;

export const notAssessed = [
  "Whether agents produce correct changes on real tasks",
  "Review culture for agent-written pull requests",
  "Which data may go to which AI provider",
  "Runtime behavior and production reliability",
] as const;
