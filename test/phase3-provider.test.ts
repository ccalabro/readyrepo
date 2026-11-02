import { readFile } from "node:fs/promises";
import { MockLanguageModelV3 } from "ai/test";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createLlmProvider,
  generateStructured,
  type LlmProvider,
  type ProviderName,
} from "../src/llm/provider.js";

const schema = z.object({ summary: z.string(), claims: z.array(z.string()) });

describe("structured provider calls", () => {
  for (const providerName of ["openai", "anthropic", "xai"] as const) {
    it(`returns validated structured output for ${providerName}`, async () => {
      const recorded = JSON.parse(
        await readFile(
          new URL(`./recorded/phase3/${providerName}.json`, import.meta.url),
          "utf8",
        ),
      ) as { summary: string; claims: string[] };
      const provider: LlmProvider = {
        provider: providerName,
        modelId: "fixture-model",
        model: new MockLanguageModelV3({
          doGenerate: {
            content: [{ type: "text", text: JSON.stringify(recorded) }],
            finishReason: { unified: "stop", raw: "stop" },
            usage: {
              inputTokens: {
                total: 8,
                noCache: 8,
                cacheRead: undefined,
                cacheWrite: undefined,
              },
              outputTokens: { total: 4, text: 4, reasoning: undefined },
            },
            warnings: [],
          },
        }),
      };
      const result = await generateStructured(provider, schema, "summarize");
      expect(result.output).toEqual(recorded);
      expect(result.usage.inputTokens).toBe(8);
    });
  }

  it("requires the provider model and reports only the missing key name", () => {
    expect(() =>
      createLlmProvider("xai", "", { XAI_API_KEY: "private" }),
    ).toThrow(/--model is required/);
    expect(() => createLlmProvider("xai", "model-id", {})).toThrow(
      /XAI_API_KEY/,
    );
    expect(() => createLlmProvider("xai", "model-id", {})).not.toThrow(
      /private/,
    );
  });

  it.each([
    ["openai", "OPENAI_API_KEY"],
    ["anthropic", "ANTHROPIC_API_KEY"],
    ["xai", "XAI_API_KEY"],
  ] as const)("constructs the %s adapter using %s", (provider, envName) => {
    expect(
      createLlmProvider(provider, "fixture-model", {
        [envName]: "fixture-key",
      }),
    ).toMatchObject({ provider, modelId: "fixture-model" });
  });

  it("rejects a malformed structured result", async () => {
    const provider: LlmProvider = {
      provider: "openai" satisfies ProviderName,
      modelId: "fixture-model",
      model: new MockLanguageModelV3({
        doGenerate: {
          content: [{ type: "text", text: JSON.stringify({ summary: 12 }) }],
          finishReason: { unified: "stop", raw: "stop" },
          usage: {
            inputTokens: {
              total: 8,
              noCache: 8,
              cacheRead: undefined,
              cacheWrite: undefined,
            },
            outputTokens: { total: 4, text: 4, reasoning: undefined },
          },
          warnings: [],
        },
      }),
    };
    await expect(
      generateStructured(provider, schema, "summarize"),
    ).rejects.toThrow();
  });
});
