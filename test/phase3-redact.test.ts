import { readFile } from "node:fs/promises";
import { MockLanguageModelV3 } from "ai/test";
import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import { generateAgentAdditions } from "../src/llm/agentLlm.js";
import type { LlmProvider } from "../src/llm/provider.js";
import { redactModelOutput, selectSendableFiles } from "../src/llm/redact.js";

function context(
  files: Record<string, string>,
  tracked?: string[],
): RepoContext {
  const paths = Object.keys(files).sort();
  return {
    root: "/fixture",
    git: async () =>
      (tracked ?? paths.filter((path) => path !== "ignored.log")).join("\0"),
    listFiles: async () => paths,
    readText: async (path) => {
      const text = files[path];
      return text?.includes("\u0000") ? null : (text ?? null);
    },
  };
}

describe("LLM input policy", () => {
  it("excludes denied, ignored, binary and credential-finding files", async () => {
    const fake = `ghp_${"A".repeat(36)}`;
    const baseRepo = context(
      {
        "README.md": "Safe project overview",
        ".env": "TOKEN=private",
        ".env.local": "TOKEN=private",
        ".env.example": "API_URL=https://example.test\nTOKEN=placeholder",
        ".env.sample": "DATABASE_URL=placeholder",
        "client.pem": "private key",
        "client.key": "private key",
        "archive.p12": "private key",
        "archive.pfx": "private key",
        id_rsa_fixture: "private key",
        id_ed25519_fixture: "private key",
        ".npmrc": "secret config",
        ".pypirc": "secret config",
        ".netrc": "secret config",
        ".aws/config": "secret config",
        ".ssh/config": "secret config",
        "credentials-prod": "secret config",
        "secrets.local": "secret config",
        "terraform.tfstate.backup": "state",
        "state.tfstatex": "state",
        "ignored.log": "should never be selected",
        "asset.bin": "\u0000binary",
        "src/token.ts": `const token = "${fake}";`,
        "src/credential-finding.ts": "clean but flagged by scanner",
      },
      undefined,
    );
    const readPaths: string[] = [];
    const repo = {
      ...baseRepo,
      readText: async (path: string) => {
        readPaths.push(path);
        return baseRepo.readText(path);
      },
    };
    const result = await selectSendableFiles(repo, undefined, [
      "src/credential-finding.ts",
    ]);
    const files = Object.fromEntries(
      result.files.map((file) => [file.path, file.content]),
    );
    expect(Object.keys(files)).toEqual(["README.md", "src/token.ts"]);
    expect(
      readPaths.filter((path) =>
        path.toLowerCase().split("/").at(-1)?.startsWith(".env"),
      ),
    ).toEqual([]);
    expect(readPaths).not.toContain("src/credential-finding.ts");
    expect(files["src/token.ts"]).toContain("<redacted: matches github-token>");
    expect(JSON.stringify(result)).not.toContain(fake);
    expect(result.withheld).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: ".env", reason: "environment file" }),
        expect.objectContaining({
          path: ".env.local",
          reason: "environment file",
        }),
        expect.objectContaining({
          path: ".env.example",
          reason: "environment file",
        }),
        expect.objectContaining({
          path: ".env.sample",
          reason: "environment file",
        }),
        expect.objectContaining({
          path: "client.pem",
          reason: "credential file",
        }),
        expect.objectContaining({
          path: "client.key",
          reason: "credential file",
        }),
        expect.objectContaining({
          path: "archive.p12",
          reason: "credential file",
        }),
        expect.objectContaining({
          path: "archive.pfx",
          reason: "credential file",
        }),
        expect.objectContaining({
          path: "id_rsa_fixture",
          reason: "credential file",
        }),
        expect.objectContaining({
          path: "id_ed25519_fixture",
          reason: "credential file",
        }),
        expect.objectContaining({ path: ".npmrc", reason: "credential file" }),
        expect.objectContaining({ path: ".pypirc", reason: "credential file" }),
        expect.objectContaining({ path: ".netrc", reason: "credential file" }),
        expect.objectContaining({
          path: "terraform.tfstate.backup",
          reason: "credential file",
        }),
        expect.objectContaining({
          path: "state.tfstatex",
          reason: "credential file",
        }),
        expect.objectContaining({ path: "ignored.log", reason: "git-ignored" }),
        expect.objectContaining({
          path: "asset.bin",
          reason: "binary or unreadable",
        }),
        expect.objectContaining({
          path: "src/credential-finding.ts",
          reason: "credential finding",
        }),
      ]),
    );
  });

  it("withholds all environment template variants before reading them", async () => {
    const baseRepo = context({
      ".env.example": "DATABRICKS_HOST=private-value",
      ".env.sample": "REDIS_URL=private-value",
      ".env.production": "MYSQL_HOST=private-value",
      ".envrc": "export AWS_REGION=private-value",
      "src/settings.py": 'DATABRICKS_HOST = "configured in the app"\n',
    });
    const readPaths: string[] = [];
    const repo = {
      ...baseRepo,
      readText: async (path: string) => {
        readPaths.push(path);
        return baseRepo.readText(path);
      },
    };
    const result = await selectSendableFiles(repo);

    expect(result.files.map(({ path }) => path)).toEqual(["src/settings.py"]);
    expect(readPaths).toEqual(["src/settings.py"]);
    expect(result.withheld).toEqual(
      expect.arrayContaining(
        [".env.example", ".env.sample", ".env.production", ".envrc"].map(
          (path) =>
            expect.objectContaining({ path, reason: "environment file" }),
        ),
      ),
    );
  });

  it("uses sendAllowlist as a further restriction and redacts selected text", async () => {
    const fake = `sk-${"B".repeat(32)}`;
    const repo = context({
      "README.md": "Do not send this",
      "index.ts": "export {};",
      "src/index.ts": `const token = "${fake}";`,
      "src/public.ts": "export const safe = true;",
    });
    const result = await selectSendableFiles(repo, ["**/*.ts"]);
    expect(result.files.map((file) => file.path)).toEqual([
      "index.ts",
      "src/index.ts",
      "src/public.ts",
    ]);
    const redactedFile = result.files.find(
      (file) => file.path === "src/index.ts",
    );
    expect(redactedFile?.content).not.toContain(fake);
    expect(redactedFile?.content).toContain("<redacted: matches openai-token>");
    expect(result.withheld).toContainEqual(
      expect.objectContaining({
        path: "README.md",
        reason: "outside sendAllowlist",
      }),
    );
  });

  it("never includes a matched secret in a provider payload", async () => {
    const fake = `ghp_${"C".repeat(36)}`;
    const repo = context({ "src/index.ts": `const token = "${fake}";` });
    const selected = await selectSendableFiles(repo);
    const model = new MockLanguageModelV3({
      doGenerate: {
        content: [
          {
            type: "text",
            text: await readFile(
              new URL(
                "./recorded/phase3/agent-additions.json",
                import.meta.url,
              ),
              "utf8",
            ),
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
        warnings: [],
      },
    });
    const provider: LlmProvider = {
      provider: "openai",
      modelId: "fixture",
      model,
    };
    await generateAgentAdditions(provider, selected.files, new Map(), []);
    const payload = JSON.stringify(model.doGenerateCalls[0]?.prompt);
    expect(payload).not.toContain(fake);
    expect(payload).toContain("<redacted: matches github-token>");
  });

  it("redacts matched secrets from structured model output before rendering", () => {
    const fake = `sk-${"D".repeat(32)}`;
    const safe = redactModelOutput({ text: `The sample token is ${fake}.` });
    expect(JSON.stringify(safe)).not.toContain(fake);
    expect(safe.text).toContain("<redacted: matches openai-token>");
  });
});
