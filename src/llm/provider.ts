import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createXai } from "@ai-sdk/xai";
import { generateText, type LanguageModel, Output } from "ai";
import type { z } from "zod";

export const providerKeys = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  xai: "XAI_API_KEY",
} as const;

export type ProviderName = keyof typeof providerKeys;

export interface LlmProvider {
  provider: ProviderName;
  modelId: string;
  model: LanguageModel;
}

export function createLlmProvider(
  provider: ProviderName,
  modelId: string,
  env: NodeJS.ProcessEnv = process.env,
): LlmProvider {
  if (!modelId.trim()) throw new Error("--model is required.");
  const apiKey = env[providerKeys[provider]];
  if (!apiKey) throw new Error(`Missing ${providerKeys[provider]}.`);
  const model =
    provider === "openai"
      ? createOpenAI({ apiKey })(modelId)
      : provider === "anthropic"
        ? createAnthropic({ apiKey })(modelId)
        : createXai({ apiKey })(modelId);
  return { provider, modelId, model };
}

export async function generateStructured<T>(
  provider: LlmProvider,
  schema: z.ZodType<T>,
  prompt: string,
) {
  const result = await generateText({
    model: provider.model,
    output: Output.object({ schema }),
    prompt,
    temperature: 0,
  });
  return { output: schema.parse(result.output), usage: result.usage };
}
