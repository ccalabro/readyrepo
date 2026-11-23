import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { MockLanguageModelV3 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CliDependencies, type CliIO, runCli } from "../src/cli.js";
import type { Finding } from "../src/findings/schema.js";
import { filterSupportedFirstTasks } from "../src/llm/docs.js";
import type { LlmProvider, ProviderName } from "../src/llm/provider.js";

let temporary: string | undefined;

async function makeRepo(): Promise<string> {
  temporary = await mkdtemp(join(tmpdir(), "readyrepo-phase3-"));
  const target = join(temporary, "ts-strong");
  await cp(resolve("test/fixtures/ts-strong"), target, { recursive: true });
  for (const args of [
    ["init", "-q"],
    ["config", "user.email", "fixture@example.invalid"],
    ["config", "user.name", "Fixture"],
    ["add", "."],
    ["commit", "-qm", "fixture"],
  ])
    execFileSync("git", args, { cwd: target });
  return target;
}

async function hashTree(root: string): Promise<string> {
  const hash = createHash("sha256");
  async function visit(directory: string): Promise<void> {
    for (const name of (await readdir(directory)).sort()) {
      const path = join(directory, name);
      const info = await stat(path);
      hash.update(name);
      if (info.isDirectory()) await visit(path);
      else hash.update(await readFile(path));
    }
  }
  await visit(root);
  return hash.digest("hex");
}

function recordedProvider(
  provider: ProviderName,
  fixture: string,
): LlmProvider {
  return providerForData(
    provider,
    readFileSync(resolve(`test/recorded/phase3/${fixture}.json`), "utf8"),
  );
}

function providerForData(
  provider: ProviderName,
  data: string,
  warnings: Array<{ type: "other"; message: string }> = [],
): LlmProvider {
  return {
    provider,
    modelId: "fixture-model",
    model: new MockLanguageModelV3({
      doGenerate: {
        content: [{ type: "text", text: data }],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: {
            total: 80,
            noCache: 80,
            cacheRead: undefined,
            cacheWrite: undefined,
          },
          outputTokens: { total: 25, text: 25, reasoning: undefined },
        },
        warnings,
      },
    }),
  };
}

function dependenciesFor(fixture: string): CliDependencies {
  return { createProvider: (provider) => recordedProvider(provider, fixture) };
}

function dependenciesForData(
  data: unknown,
  warnings: Array<{ type: "other"; message: string }> = [],
): CliDependencies {
  const response = JSON.stringify(data);
  return {
    createProvider: (provider) => providerForData(provider, response, warnings),
  };
}

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  if (temporary) await rm(temporary, { recursive: true, force: true });
  temporary = undefined;
});

describe("Phase 3 generation CLI", () => {
  it("keeps a counterevidenced raw CI failure out of generated suggested fixes", () => {
    const finding: Finding = {
      id: "AIR-H1",
      area: "ai-readiness",
      title: "CI does not run tests",
      observation: "The scanner reported no CI test command.",
      severity: "High",
      status: "lead",
      evidence: [{ kind: "scanner", text: "raw CI-02 failure" }],
      reproduce: "Review the CI configuration.",
      source: { scanner: "harness-score", check: "CI-02" },
      remediation: "Add CI tests.",
      contested: null,
      assessment: {
        verdict: "false-positive",
        reason: "The active pipeline runs the documented test command.",
        evidence: [{ kind: "file", path: "bitbucket-pipelines.yml", line: 14 }],
      },
    };
    const filtered = filterSupportedFirstTasks(
      [{ findingId: finding.id, text: "Add CI tests." }],
      [finding],
    );
    expect(filtered.tasks).toEqual([]);
    expect(filtered.dropped[0]?.reason).toContain("false-positive");
    expect(filtered.dropped[0]?.reason).not.toContain("Add CI tests");
  });

  it.each([
    ["agents", "openai"],
    ["agents", "anthropic"],
    ["agents", "xai"],
    ["docs", "openai"],
    ["docs", "anthropic"],
    ["docs", "xai"],
  ] as const)(
    "dry-runs %s with %s without sending or writing",
    async (command, provider) => {
      const target = await makeRepo();
      const output = join(temporary ?? "", "out");
      const before = await hashTree(target);
      vi.stubEnv("OPENAI_API_KEY", "fixture-key");
      vi.stubEnv("ANTHROPIC_API_KEY", "fixture-key");
      vi.stubEnv("XAI_API_KEY", "fixture-key");
      const fetchMock = vi.fn(() => {
        throw new Error("network request during dry-run");
      });
      vi.stubGlobal("fetch", fetchMock);
      const stdout: string[] = [];
      const stderr: string[] = [];
      const io: CliIO = {
        stdout: (text) => stdout.push(text),
        stderr: (text) => stderr.push(text),
      };
      const code = await runCli(
        [
          command,
          target,
          "--via",
          "api",
          "--provider",
          provider,
          "--model",
          "fixture-model",
          "--dry-run",
          "--out",
          output,
        ],
        io,
      );
      expect(code).toBe(0);
      expect(stdout.join("")).toContain("Estimated input tokens:");
      if (command === "docs") {
        expect(stdout.join("")).toContain("Prompt size:");
        expect(stdout.join("")).toContain("root-guide: AGENTS.md (complete)");
        expect(stdout.join("")).toContain(
          "runtime-entry: src/index.ts (complete)",
        );
        expect(stdout.join("")).toContain("No primary spec was found.");
      }
      if (command !== "docs") {
        const includedPaths = stdout
          .join("")
          .split("\n")
          .filter((line) => line.startsWith("- "))
          .map((line) => line.slice(2));
        expect(includedPaths).toEqual([
          ".github/workflows/ci.yml",
          "AGENTS.md",
          "test/greet.test.ts",
          "package.json",
          "src/index.ts",
        ]);
      }
      expect(stderr).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(await hashTree(target)).toBe(before);
      await expect(stat(output)).rejects.toThrow();
    },
  );

  it("reports a missing key by environment variable without attempting a provider call", async () => {
    vi.stubEnv("XAI_API_KEY", "");
    const target = await makeRepo();
    const output: string[] = [];
    const errors: string[] = [];
    const code = await runCli(
      [
        "agents",
        target,
        "--via",
        "api",
        "--provider",
        "xai",
        "--model",
        "fixture-model",
        "--yes",
        "--out",
        join(temporary ?? "", "out"),
      ],
      {
        stdout: (text) => output.push(text),
        stderr: (text) => errors.push(text),
      },
    );
    expect(code).toBe(2);
    expect(errors.join("")).toContain("XAI_API_KEY");
    expect(JSON.stringify(errors)).not.toContain("fixture-model");
    expect(output).toEqual([]);
  });

  it("writes an agent additions prompt without calling a provider", async () => {
    const target = await makeRepo();
    const output = join(temporary ?? "", "agent-prompt");
    const messages: string[] = [];
    const createProvider = vi.fn();
    const errors: string[] = [];
    const code = await runCli(
      ["agents", target, "--via", "agent", "--out", output],
      {
        stdout: (text) => messages.push(text),
        stderr: (text) => errors.push(text),
      },
      process.cwd(),
      { createProvider },
    );
    expect(errors).toEqual([]);
    expect(code).toBe(0);
    expect(messages.join("")).toContain(
      join(output, "ts-strong/agents/AGENT_PROMPT.md"),
    );
    expect(messages.join("")).toContain("Next: give");
    expect(createProvider).not.toHaveBeenCalled();
    const prompt = await readFile(
      join(output, "ts-strong", "agents", "AGENT_PROMPT.md"),
      "utf8",
    );
    expect(prompt).toContain("# Agent File Drafts: ts-strong");
    expect(prompt).toContain("## Findings");
    expect(prompt).toContain("## Deterministic Baseline");
    expect(prompt).toContain("## Selected Repository Files");
    expect(prompt).toContain("AGENTS.md already exists");
    expect(prompt).toContain("- AGENTS.md already exists: yes");
    expect(prompt).toContain("minimal unified diff");
    expect(prompt).toContain(
      "Never use ellipses, placeholders, or incomplete lines",
    );
    expect(prompt).not.toContain("Return only the requested structured object");
    expect(prompt).not.toContain("Repository files: [");
    expect(prompt.length).toBeLessThanOrEqual(20_000);
  });

  it("does not send in a non-interactive session without --yes", async () => {
    const target = await makeRepo();
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const errors: string[] = [];
    const code = await runCli(
      [
        "docs",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--out",
        join(temporary ?? "", "out"),
      ],
      { stdout: () => {}, stderr: (text) => errors.push(text) },
    );
    expect(code).toBe(2);
    expect(errors.join("")).toMatch(/non-interactive.*--yes/i);
  });

  it("withholds a credential-finding agent file from the dry-run file list", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const fake = `ghp_${"R".repeat(36)}`;
    await writeFile(
      join(target, "AGENTS.md"),
      `# Instructions\nExample token: ${fake}\n`,
    );
    const stdout: string[] = [];
    const code = await runCli(
      [
        "agents",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--dry-run",
        "--out",
        join(temporary ?? "", "secret-out"),
      ],
      { stdout: (text) => stdout.push(text), stderr: () => {} },
    );
    expect(code).toBe(0);
    expect(stdout.join("")).not.toContain(fake);
    expect(stdout.join("")).not.toContain("- AGENTS.md");
  });

  it("renders verified onboarding docs from recorded structured output without writing to the target", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    await writeFile(join(target, "README.md"), "# Fixture\nA small service.\n");
    await writeFile(join(target, ".gitignore"), "node_modules\n");
    await writeFile(
      join(target, "src/greet.ts"),
      "export const greet = () => 'hello';\n",
    );
    await mkdir(join(target, "src/domain"), { recursive: true });
    await writeFile(
      join(target, "src/domain/model.ts"),
      "export type Model = {};\n",
    );
    await mkdir(join(target, "src/application"), { recursive: true });
    await writeFile(
      join(target, "src/application/run.ts"),
      "export const run = () => {};\n",
    );
    const recorded = JSON.parse(
      readFileSync(resolve("test/recorded/phase3/onboarding.json"), "utf8"),
    );
    recorded.components.unshift(
      {
        name: "Domain",
        path: "src/domain/",
        responsibility: "Owns domain models.",
      },
      {
        name: "Application",
        path: "src/application",
        responsibility: "Owns use cases.",
      },
    );
    const before = await hashTree(target);
    const output = join(temporary ?? "", "docs-out");
    const messages: string[] = [];
    await mkdir(join(output, "ts-strong/docs/onboarding"), { recursive: true });
    await writeFile(
      join(output, "ts-strong/docs/onboarding/FIRST_WEEK.md"),
      "# stale first week\n",
    );
    await writeFile(
      join(output, "ts-strong/docs/onboarding/ARCHITECTURE.md"),
      "# stale architecture\n",
    );
    const code = await runCli(
      [
        "docs",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--yes",
        "--decisions",
        "--out",
        output,
      ],
      { stdout: (text) => messages.push(text), stderr: () => {} },
      process.cwd(),
      dependenciesForData(recorded),
    );
    expect(code).toBe(0);
    for (const filename of ["ONBOARDING.md", "ARCHITECTURE.md", "DECISIONS.md"])
      expect(messages.join("")).toContain(
        join(output, "ts-strong/docs/onboarding", filename),
      );
    expect(messages.join("")).toContain(join(output, "ts-strong/GENERATED.md"));
    expect(messages.join("")).toContain("Next: open");
    const onboarding = await readFile(
      join(output, "ts-strong/docs/onboarding/ONBOARDING.md"),
      "utf8",
    );
    expect(onboarding).toContain("```mermaid");
    const architecture = await readFile(
      join(output, "ts-strong/docs/onboarding/ARCHITECTURE.md"),
      "utf8",
    );
    expect(architecture).toContain("# Architecture");
    expect(architecture).toContain("src/domain");
    expect(architecture).toContain("src/application");
    expect(architecture).not.toContain("stale architecture");
    expect(onboarding).toContain("new engineer or coding agent");
    expect(onboarding).toContain("AIR-M1");
    expect(onboarding).toContain("## Triage");
    expect(onboarding).not.toContain("Keep the agent instructions focused");
    await expect(
      readFile(join(output, "ts-strong/docs/onboarding/FIRST_WEEK.md"), "utf8"),
    ).rejects.toMatchObject({ code: "ENOENT" });
    expect(
      await readFile(join(output, "ts-strong/GENERATED.md"), "utf8"),
    ).toContain("Provider: openai");
    expect(
      await readFile(join(output, "ts-strong/GENERATED.md"), "utf8"),
    ).not.toContain("component directory does not exist");
    expect(
      await readFile(
        join(output, "ts-strong/docs/onboarding/DECISIONS.md"),
        "utf8",
      ),
    ).toContain("Inferred, please confirm");
    expect(await hashTree(target)).toBe(before);
  });

  it("redacts matched secrets from LLM-generated agent and docs files", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    await writeFile(join(target, "README.md"), "# Fixture\nA small service.\n");
    await writeFile(join(target, ".gitignore"), "node_modules\n");
    await writeFile(
      join(target, "src/greet.ts"),
      "export const greet = () => 'hello';\n",
    );
    const fake = `ghp_${"S".repeat(36)}`;
    const before = await hashTree(target);
    const agentData = {
      conventions: [
        {
          text: `Example credential: ${fake}`,
          sources: [{ path: "src/index.ts", line: 1 }],
        },
      ],
      boundaries: [],
      claudeNotes: [],
      cursorRules: [],
    };
    const agentOut = join(temporary ?? "", "secret-agents");
    expect(
      await runCli(
        [
          "agents",
          target,
          "--via",
          "api",
          "--provider",
          "openai",
          "--model",
          "fixture-model",
          "--yes",
          "--out",
          agentOut,
        ],
        { stdout: () => {}, stderr: () => {} },
        process.cwd(),
        dependenciesForData(agentData, [
          { type: "other", message: `Provider note ${fake}` },
        ]),
      ),
    ).toBe(0);
    const agentText = await readFile(
      join(agentOut, "ts-strong", "agents/AGENTS.md"),
      "utf8",
    );
    expect(agentText).not.toContain(fake);
    expect(agentText).toContain("<redacted: matches github-token>");
    const agentRecord = await readFile(
      join(agentOut, "ts-strong", "agents", "GENERATED.md"),
      "utf8",
    );
    expect(agentRecord).toContain("Provider: openai");
    expect({
      containsOriginal: agentRecord.includes(fake),
      containsRedaction: agentRecord.includes(
        "<redacted: matches github-token>",
      ),
    }).toEqual({ containsOriginal: false, containsRedaction: true });

    const onboarding = JSON.parse(
      readFileSync(resolve("test/recorded/phase3/onboarding.json"), "utf8"),
    );
    onboarding.purpose.text = `Example credential: ${fake}`;
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const docsOut = join(temporary ?? "", "secret-docs");
    expect(
      await runCli(
        [
          "docs",
          target,
          "--via",
          "api",
          "--provider",
          "openai",
          "--model",
          "fixture-model",
          "--yes",
          "--out",
          docsOut,
        ],
        { stdout: () => {}, stderr: () => {} },
        process.cwd(),
        dependenciesForData(onboarding, [
          { type: "other", message: `Provider note ${fake}` },
        ]),
      ),
    ).toBe(0);
    const docsText = await readFile(
      join(docsOut, "ts-strong/docs/onboarding/ONBOARDING.md"),
      "utf8",
    );
    expect(docsText).not.toContain(fake);
    const docsRecord = await readFile(
      join(docsOut, "ts-strong", "GENERATED.md"),
      "utf8",
    );
    expect({
      containsOriginal: docsRecord.includes(fake),
      containsRedaction: docsRecord.includes(
        "<redacted: matches github-token>",
      ),
    }).toEqual({ containsOriginal: false, containsRedaction: true });
    expect(await hashTree(target)).toBe(before);
  });

  it("refuses agent overwrites without force and prints diffs when force is explicit", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const before = await hashTree(target);
    const errors: string[] = [];
    const refused = await runCli(
      [
        "agents",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--yes",
        "--write",
        "--out",
        join(temporary ?? "", "refused"),
      ],
      { stdout: () => {}, stderr: (text) => errors.push(text) },
      process.cwd(),
      dependenciesFor("agent-additions"),
    );
    expect(refused).toBe(2);
    expect(errors.join("")).toContain(
      "Refusing to overwrite existing files: AGENTS.md",
    );
    expect(await hashTree(target)).toBe(before);

    const diffs: string[] = [];
    const forced = await runCli(
      [
        "agents",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--yes",
        "--write",
        "--force",
        "--out",
        join(temporary ?? "", "forced"),
      ],
      { stdout: (text) => diffs.push(text), stderr: () => {} },
      process.cwd(),
      dependenciesFor("agent-additions"),
    );
    expect(forced).toBe(0);
    expect(diffs.join("")).toContain("--- a/AGENTS.md");
    expect(await hashTree(target)).not.toBe(before);
  });

  it("requires --via in a non-interactive docs run and writes nothing", async () => {
    const target = await makeRepo();
    const output = join(temporary ?? "", "out");
    const createProvider = vi.fn(() => {
      throw new Error("provider called");
    });
    const errors: string[] = [];
    const code = await runCli(
      ["docs", target, "--out", output],
      { stdout: () => {}, stderr: (text) => errors.push(text) },
      process.cwd(),
      { createProvider },
    );

    expect(code).toBe(2);
    expect(errors.join("")).toContain("--via");
    expect(createProvider).not.toHaveBeenCalled();
    await expect(stat(output)).rejects.toThrow();
  });

  it("names a missing provider key before writing or calling the provider", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const target = await makeRepo();
    const output = join(temporary ?? "", "out");
    const createProvider = vi.fn(() => {
      throw new Error("provider called");
    });
    const errors: string[] = [];
    const code = await runCli(
      [
        "docs",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--yes",
        "--out",
        output,
      ],
      { stdout: () => {}, stderr: (text) => errors.push(text) },
      process.cwd(),
      { createProvider },
    );

    expect(code).toBe(2);
    expect(errors.join("")).toContain("OPENAI_API_KEY");
    expect(createProvider).not.toHaveBeenCalled();
    await expect(stat(output)).rejects.toThrow();
  });

  it("writes an agent prompt without calling a provider or changing the target", async () => {
    const target = await makeRepo();
    const before = await hashTree(target);
    const output = join(temporary ?? "", "agent-out");
    const createProvider = vi.fn(() => {
      throw new Error("provider called");
    });
    const code = await runCli(
      ["docs", target, "--via", "agent", "--out", output],
      { stdout: () => {}, stderr: () => {} },
      process.cwd(),
      { createProvider },
    );

    expect(code).toBe(0);
    const prompt = await readFile(
      join(output, "ts-strong/docs/onboarding/AGENT_PROMPT.md"),
      "utf8",
    );
    expect(prompt).toContain(target);
    expect(prompt).toContain("Claude Code");
    expect(prompt).toContain("ONBOARDING.md");
    expect(prompt).not.toContain("ARCHITECTURE.html");
    await expect(
      stat(join(output, "ts-strong/docs/onboarding/diagram-design")),
    ).rejects.toThrow();
    expect(prompt).not.toContain("Use strict TypeScript and ESM.");
    expect(createProvider).not.toHaveBeenCalled();
    expect(await hashTree(target)).toBe(before);
  });

  it("dry-runs the API reading pack without sending", async () => {
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    const target = await makeRepo();
    const output = join(temporary ?? "", "out");
    const stdout: string[] = [];
    const fetchMock = vi.fn(() => {
      throw new Error("network request during dry-run");
    });
    vi.stubGlobal("fetch", fetchMock);
    const code = await runCli(
      [
        "docs",
        target,
        "--via",
        "api",
        "--provider",
        "openai",
        "--model",
        "fixture-model",
        "--dry-run",
        "--out",
        output,
      ],
      { stdout: (text) => stdout.push(text), stderr: () => {} },
    );

    const text = stdout.join("");
    expect(code).toBe(0);
    expect(text).toContain("root-guide: AGENTS.md (complete)");
    expect(text).toContain("runtime-entry: src/index.ts (complete)");
    expect(text).toContain("No primary spec was found.");
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(stat(output)).rejects.toThrow();
  });
});
