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
      const model = new MockLanguageModelV3({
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
      });
      const provider: LlmProvider = {
        provider: providerName,
        modelId: "fixture-model",
        model,
      };
      const result = await generateStructured(provider, schema, "summarize");
      expect(result.output).toEqual(recorded);
      expect(result.usage.inputTokens).toBe(8);
      expect(result.warnings).toEqual([]);
      expect(model.doGenerateCalls[0]?.temperature).toBeUndefined();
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

  it("retains bounded model warnings after credential redaction", async () => {
    const secret = `ghp_${"A".repeat(36)}`;
    const model = new MockLanguageModelV3({
      doGenerate: {
        content: [
          {
            type: "text",
            text: JSON.stringify({ summary: "ok", claims: [] }),
          },
        ],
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
        warnings: [{ type: "other", message: `provider note ${secret}` }],
      },
    });
    const result = await generateStructured(
      { provider: "openai", modelId: "fixture-model", model },
      schema,
      "summarize",
    );
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]?.type).toBe("other");
    expect(result.warnings[0]?.message).toContain(
      "<redacted: matches github-token>",
    );
    expect(
      result.warnings.some((warning) => warning.message.includes(secret)),
    ).toBe(false);
    expect(model.doGenerateCalls[0]?.temperature).toBeUndefined();
  });

  it("caps warnings and their normalized message length", async () => {
    const { normalizeProviderWarnings } = await import(
      "../src/llm/provider.js"
    );
    const warnings = normalizeProviderWarnings(
      Array.from({ length: 25 }, (_, index) => ({
        type: "other",
        message: `${index}: ${"x".repeat(700)}`,
        requestBody: "must not be copied",
      })),
    );
    expect(warnings).toHaveLength(20);
    expect(warnings.every((warning) => warning.message.length <= 500)).toBe(
      true,
    );
    expect(JSON.stringify(warnings)).not.toContain("requestBody");
  });
});
