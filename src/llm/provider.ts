import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createXai } from "@ai-sdk/xai";
import { generateText, type LanguageModel, Output } from "ai";
import type { z } from "zod";
import { redactText } from "../security/redaction.js";

export interface ProviderWarning {
  type: string;
  message: string;
}

function warningText(value: unknown): ProviderWarning | undefined {
  if (!value || typeof value !== "object") return undefined;
  const warning = value as Record<string, unknown>;
  const type = typeof warning.type === "string" ? warning.type : "other";
  const parts = [warning.feature, warning.details, warning.message].filter(
    (part): part is string => typeof part === "string" && part.length > 0,
  );
  if (!parts.length) return undefined;
  return {
    type: redactText(type).slice(0, 80),
    message: redactText(parts.join(": ")).slice(0, 500),
  };
}

export function normalizeProviderWarnings(value: unknown): ProviderWarning[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 20)
    .map(warningText)
    .filter((warning): warning is ProviderWarning => warning !== undefined);
}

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
  });
  return {
    output: schema.parse(result.output),
    usage: result.usage,
    warnings: normalizeProviderWarnings(result.warnings),
  };
}
