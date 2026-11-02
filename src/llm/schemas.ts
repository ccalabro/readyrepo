import { z } from "zod";

const sourceSchema = z.object({
  path: z.string().min(1),
  line: z.number().int().positive().optional(),
});

const citedClaimSchema = z.object({
  text: z.string().min(1),
  sources: z.array(sourceSchema).min(1),
});

export const agentAdditionSchema = z.object({
  conventions: z.array(citedClaimSchema).max(5),
  boundaries: z.array(citedClaimSchema).max(5),
  claudeNotes: z.array(citedClaimSchema).max(3),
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
        sources: z.array(sourceSchema).min(1),
      }),
    )
    .max(4),
});

export const onboardingSchema = z.object({
  purpose: citedClaimSchema,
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
      sources: z.array(sourceSchema).min(1),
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
        sources: z.array(sourceSchema).min(2),
      }),
    )
    .max(6),
});

export type AgentAddition = z.infer<typeof agentAdditionSchema>;
export type OnboardingContent = z.infer<typeof onboardingSchema>;
