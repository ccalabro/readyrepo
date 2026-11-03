import { z } from "zod";

const sourceSchema = z.object({
  path: z.string().min(1),
  line: z.number().int().positive().optional(),
});

const providerSourceSchema = z.object({
  path: z.string().min(1),
  line: z.number().int().positive().nullable(),
});

function citedClaimSchema<TSource extends z.ZodTypeAny>(source: TSource) {
  return z.object({
    text: z.string().min(1),
    sources: z.array(source).min(1),
  });
}

function createAgentAdditionSchema<TSource extends z.ZodTypeAny>(
  source: TSource,
) {
  const claim = citedClaimSchema(source);
  return z.object({
    conventions: z.array(claim).max(5),
    boundaries: z.array(claim).max(5),
    claudeNotes: z.array(claim).max(3),
    cursorRules: z
      .array(
        z.object({
          file: z.string().regex(/^[a-z0-9-]+\.mdc$/),
          globs: z
            .array(
              z
                .string()
                .min(1)
                .regex(/^[A-Za-z0-9_.*?/-]+$/),
            )
            .min(1),
          text: z.string().min(1),
          sources: z.array(source).min(1),
        }),
      )
      .max(4),
  });
}

export const agentAdditionSchema = createAgentAdditionSchema(sourceSchema);
export const providerAgentAdditionSchema =
  createAgentAdditionSchema(providerSourceSchema);

function createOnboardingSchema<TSource extends z.ZodTypeAny>(source: TSource) {
  const claim = citedClaimSchema(source);
  return z.object({
    purpose: claim,
    components: z.array(
      z.object({
        name: z.string().min(1),
        path: z.string().min(1),
        responsibility: z.string().min(1),
      }),
    ),
    flows: z
      .array(
        z.object({
          title: z.string().min(1),
          steps: z
            .array(
              z.object({
                text: z.string().min(1),
                path: z.string().min(1),
                line: z.number().int().positive(),
              }),
            )
            .min(1),
        }),
      )
      .max(3),
    externalServices: z.array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(1),
        envVars: z.array(z.string()),
        sources: z.array(source).min(1),
      }),
    ),
    readingPath: z
      .array(z.object({ path: z.string().min(1), reason: z.string().min(1) }))
      .min(8)
      .max(15),
    firstTasks: z.array(
      z.object({ findingId: z.string().min(1), text: z.string().min(1) }),
    ),
    whoToAsk: z.string().min(1),
    decisions: z
      .array(
        z.object({
          title: z.string().min(1),
          context: z.string().min(1),
          decision: z.string().min(1),
          consequences: z.string().min(1),
          sources: z.array(source).min(2),
        }),
      )
      .max(6),
  });
}

export const onboardingSchema = createOnboardingSchema(sourceSchema);
export const providerOnboardingSchema =
  createOnboardingSchema(providerSourceSchema);

export function omitMissingCitationLines(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(omitMissingCitationLines);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, child]) => !(key === "line" && child === null))
      .map(([key, child]) => [key, omitMissingCitationLines(child)]),
  );
}

export type AgentAddition = z.infer<typeof agentAdditionSchema>;
export type OnboardingContent = z.infer<typeof onboardingSchema>;
