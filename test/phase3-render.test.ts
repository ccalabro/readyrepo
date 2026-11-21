import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { DocumentationSelection } from "../src/llm/context.js";
import {
  buildRepositoryGraph,
  type RepositoryGraph,
  renderRepositoryModuleDiagram,
} from "../src/llm/repositoryGraph.js";
import {
  renderAgentAdditions,
  renderGenerationRecord,
  renderOnboardingDocs,
} from "../src/render/onboarding.js";

const repoFiles = {
  "README.md": "# Sample\nA small service.\n",
  "src/index.ts": 'import { run } from "./core/run.js";\nrun();\n',
  "src/core/run.ts": "export function run() {}\n",
  "src/greet.ts": "export const greet = () => 'hello';\n",
  "package.json":
    '{\n  "name": "sample",\n  "scripts": {\n    "test": "vitest run",\n    "lint": "biome check ."\n  }\n}\n',
  "test/greet.test.ts": "it('greets', () => {});\n",
  ".github/workflows/ci.yml":
    "name: checks\njobs:\n  test:\n    steps:\n      - run: pnpm test\n",
  "AGENTS.md": "# Guidance\n",
  ".gitignore": "node_modules\n",
  ".next/chunk.js": "import '../src/greet.js';\n",
};

describe("onboarding renderers", () => {
  it("renders a stable deterministic diagram from maintained local imports", () => {
    const graph = buildRepositoryGraph(
      Object.entries(repoFiles).map(([path, content]) => ({ path, content })),
    );
    const first = renderRepositoryModuleDiagram(graph);
    const second = renderRepositoryModuleDiagram(graph);
    expect(first).toBe(second);
    expect(first).toContain("flowchart LR");
    expect(first).toContain("import links");
    expect(first).not.toContain(".next");
  });

  it("renders docs from verified structures and only emits decisions when present", async () => {
    const graph: RepositoryGraph = {
      files: [
        { path: "src/jobs.py", category: "source", headings: [] },
        { path: ".next/generated.js", category: "source", headings: [] },
      ],
      edges: [],
      serviceCandidates: [
        {
          name: "Databricks",
          evidence: [
            {
              path: "src/jobs.py",
              line: 4,
              signal: "dependency or SDK reference databricks-sdk",
            },
          ],
        },
      ],
    };
    const selection: DocumentationSelection = {
      files: [
        {
          path: "src/jobs.py",
          content: "from databricks.sdk import WorkspaceClient",
        },
      ],
      categories: {
        docs: 0,
        manifest: 0,
        config: 0,
        source: 1,
        test: 0,
        other: 0,
      },
      truncatedPaths: [],
    };
    const docs = renderOnboardingDocs(
      {
        purpose: {
          text: "A small service",
          sources: [{ path: "README.md", line: 2 }],
        },
        components: [
          {
            name: "Core",
            path: "src/core/run.ts",
            responsibility: "Runs work",
          },
        ],
        flows: [
          {
            title: "Startup",
            steps: [
              { text: "Call the service", path: "src/index.ts", line: 2 },
            ],
          },
        ],
        externalServices: [
          {
            name: "Databricks",
            description: "Provides workspace jobs for reporting.",
            envVars: ["DATABRICKS_HOST"],
            sources: [{ path: "src/jobs.py", line: 4 }],
          },
          {
            name: "Unobserved service",
            description: "Must not be emitted without a local candidate.",
            envVars: [],
            sources: [{ path: "README.md", line: 1 }],
          },
        ],
        readingPath: Array.from({ length: 8 }, () => ({
          path: "README.md",
          reason: "Start here",
        })),
        firstTasks: [{ findingId: "AIR-H1", text: "Add verification" }],
        whoToAsk: "Ask the maintainer listed in the repository.",
        decisions: [],
      },
      [
        {
          command: "pnpm test",
          cwd: ".",
          purpose: "test",
          provenance: "documented",
          source: { kind: "file", path: "package.json", line: 2 },
        },
      ],
      graph,
      selection,
      {
        version: "0.1.0",
        date: "2026-11-02",
        provider: "openai",
        model: "fixture-model",
        inputTokens: 10,
        outputTokens: 5,
        files: ["README.md"],
        dropped: [],
      },
    );
    expect(docs.has("FIRST_WEEK.md")).toBe(false);
    expect(docs.get("ONBOARDING.md")).toContain("new engineer or coding agent");
    expect(docs.get("ONBOARDING.md")).toContain("How to use this guide");
    expect(docs.get("ONBOARDING.md")).toContain("pnpm test");
    expect(docs.get("ONBOARDING.md")).toContain("Suggested fixes");
    expect(docs.get("ONBOARDING.md")).not.toContain("## First small tasks");
    expect(docs.get("ONBOARDING.md")).toContain("AIR-H1");
    expect(docs.get("ONBOARDING.md")?.match(/Start here/g)).toHaveLength(6);
    expect(docs.get("ONBOARDING.md")).toContain(
      "[Human: add the repository owner or team contact.]",
    );
    expect(docs.get("ONBOARDING.md")).toContain("Architecture map");
    expect(docs.get("ONBOARDING.md")).toContain(
      "HTTP API arrows are heuristics",
    );
    expect(docs.get("ARCHITECTURE.md")).toContain("A small service");
    expect(docs.get("ARCHITECTURE.md")).toContain("## Components");
    expect(docs.get("ARCHITECTURE.md")).toContain("## Main flows");
    expect(docs.get("ARCHITECTURE.md")).not.toContain("```mermaid");
    expect(docs.get("ONBOARDING.md")).toContain("```mermaid");
    expect(docs.has("DECISIONS.md")).toBe(false);
    expect(docs.get("GENERATED.md")).toContain("Files sent: README.md");
    expect(docs.get("GENERATED.md")).toContain("No provider warnings");
  });

  it("generates architecture prose separately from the onboarding map", () => {
    const graph: RepositoryGraph = {
      files: [],
      edges: [],
      serviceCandidates: [
        {
          name: "PostgreSQL",
          evidence: [
            {
              path: ".specify/memory/constitution.md",
              line: 14,
              signal: "repository reference postgres",
            },
            {
              path: "pyproject.toml",
              line: 9,
              signal: "dependency or SDK reference psycopg",
            },
            {
              path: "src/settings.py",
              line: 3,
              signal: "environment variable POSTGRES_HOST",
            },
          ],
        },
        {
          name: "Azure",
          evidence: [
            {
              path: "docs/note.md",
              line: 4,
              signal: "repository reference azure",
            },
          ],
        },
        {
          name: "AWS",
          evidence: [
            {
              path: "pyproject.toml",
              line: 8,
              signal: "dependency or SDK reference boto3",
            },
          ],
        },
        {
          name: "Amazon Cognito",
          evidence: [
            {
              path: "pyproject.toml",
              line: 10,
              signal: "dependency or SDK reference cognito",
            },
          ],
        },
      ],
    };
    const docs = renderOnboardingDocs(
      {
        purpose: {
          text: "A small service",
          sources: [{ path: "README.md", line: 2 }],
        },
        components: [],
        flows: [],
        externalServices: [
          {
            name: "PostgreSQL",
            description: "Stores the ledger.",
            envVars: ["POSTGRES_HOST"],
            sources: [{ path: "pyproject.toml", line: 9 }],
          },
        ],
        readingPath: Array.from({ length: 4 }, () => ({
          path: "README.md",
          reason: "Start here",
        })),
        firstTasks: [],
        whoToAsk: "Ask the maintainer.",
        decisions: [],
      },
      [],
      graph,
      {
        files: [],
        categories: {
          docs: 0,
          manifest: 0,
          config: 0,
          source: 0,
          test: 0,
          other: 0,
        },
        truncatedPaths: [],
      },
      {
        version: "0.1.0",
        date: "2026-11-02",
        provider: "openai",
        model: "fixture-model",
        inputTokens: 1,
        outputTokens: 1,
        files: [],
        dropped: [],
      },
    );
    expect(docs.get("ONBOARDING.md")).toContain("```mermaid");
    expect(docs.get("ARCHITECTURE.md")).toContain("A small service");
    expect(docs.get("ARCHITECTURE.md")).not.toContain("```mermaid");
  });

  it("keeps deterministic commands authoritative and writes only cited scoped rules", () => {
    const deterministic = new Map([
      [
        "AGENTS.md",
        "<!-- Drafted by readyrepo v0.1.0 on 2026-11-02. -->\n\n## Commands\n- Test: `pnpm test`\n\n## Conventions that differ from defaults\n<!-- Add only concrete repository rules that differ from common defaults. -->\n",
      ],
      [
        "CLAUDE.md",
        "@AGENTS.md\n<!-- Drafted by readyrepo v0.1.0 on 2026-11-02. -->\n",
      ],
    ]);
    const generated = renderAgentAdditions(deterministic, {
      version: "0.1.0",
      date: "2026-11-02",
      conventions: [
        {
          text: "Use explicit return types",
          sources: [{ path: "src/index.ts", line: 1 }],
        },
      ],
      boundaries: [],
      claudeNotes: [],
      cursorRules: [
        {
          file: "tests.mdc",
          globs: ["test/**/*.test.ts"],
          text: "Keep tests deterministic",
          sources: [{ path: "test/index.test.ts" }],
        },
      ],
    });
    const agents = generated.get("AGENTS.md") ?? "";
    expect(agents).toContain("pnpm test");
    expect(agents).toContain("Use explicit return types");
    expect(agents).toContain("src/index.ts:1");
    expect(agents.split("\n").length).toBeLessThanOrEqual(60);
    expect(generated.get("CLAUDE.md")?.split("\n")[0]).toBe("@AGENTS.md");
    expect(generated.get(".cursor/rules/tests.mdc")).toContain(
      "alwaysApply: false",
    );
  });

  it("matches rendered docs and agent files to recorded structured-output goldens", async () => {
    const recorded = JSON.parse(
      await readFile("test/recorded/phase3/onboarding.json", "utf8"),
    );
    const graph = buildRepositoryGraph(
      Object.entries(repoFiles).map(([path, content]) => ({ path, content })),
    );
    const docs = renderOnboardingDocs(
      recorded,
      [
        {
          command: "pnpm install",
          cwd: ".",
          purpose: "setup",
          provenance: "documented",
          source: { kind: "file", path: "package.json", line: 1 },
        },
        {
          command: "pnpm test",
          cwd: ".",
          purpose: "test",
          provenance: "documented",
          source: { kind: "file", path: "package.json", line: 2 },
        },
      ],
      graph,
      {
        files: [
          { path: "README.md", content: "# Sample" },
          { path: "src/index.ts", content: "run();" },
        ],
        categories: {
          docs: 1,
          manifest: 0,
          config: 0,
          source: 1,
          test: 0,
          other: 0,
        },
        truncatedPaths: [],
      },
      {
        version: "0.1.0",
        date: "2026-11-02",
        provider: "openai",
        model: "fixture-model",
        inputTokens: 123,
        outputTokens: 45,
        files: ["README.md", "package.json", "src/index.ts"],
        dropped: [
          {
            claim: "Unsupported claim",
            reason: "path does not exist: fake.ts",
          },
        ],
        warnings: [
          { type: "other", message: "Provider used a compatibility feature." },
        ],
      },
    );
    const agents = renderAgentAdditions(
      new Map([
        [
          "AGENTS.md",
          "<!-- Drafted by readyrepo v0.1.0 on 2026-11-02. Review and edit before committing. -->\n\n## Commands\n- Test: `pnpm test`\n\n## Conventions that differ from defaults\n<!-- Add only concrete repository rules that differ from common defaults. -->\n",
        ],
        [
          "CLAUDE.md",
          "@AGENTS.md\n<!-- Drafted by readyrepo v0.1.0 on 2026-11-02. Review and edit before committing. -->\n",
        ],
      ]),
      {
        version: "0.1.0",
        date: "2026-11-02",
        conventions: [
          {
            text: "Prefer small pure functions.",
            sources: [{ path: "src/index.ts", line: 1 }],
          },
        ],
        boundaries: [
          {
            text: "Keep generated output outside src.",
            sources: [{ path: ".gitignore" }],
          },
        ],
        claudeNotes: [],
        cursorRules: [
          {
            file: "tests.mdc",
            globs: ["test/**/*.test.ts"],
            text: "Use deterministic tests.",
            sources: [{ path: "test/greet.test.ts", line: 1 }],
          },
        ],
      },
    );
    const outputs = new Map<string, string>([
      ...[...docs].map(([path, value]) => [`docs/${path}`, value] as const),
      ...[...agents].map(([path, value]) => [`agents/${path}`, value] as const),
    ]);
    const generationRecord = docs.get("GENERATED.md") ?? "";
    expect(generationRecord).toContain("Claims dropped: 1");
    expect(generationRecord).toContain("Provider warnings: 1");
    expect(generationRecord).toContain(
      "Provider used a compatibility feature.",
    );
    expect(generationRecord).toContain("## Dropped claims");
    expect(generationRecord).toContain("## Provider warnings");
    expect(
      renderGenerationRecord({
        version: "0.1.0",
        date: "2026-11-02",
        provider: "openai",
        model: "fixture-model",
        inputTokens: 1,
        outputTokens: 1,
        files: [],
        dropped: [],
      }),
    ).toContain("No provider warnings");
    const root = "test/goldens/phase3";
    for (const [path, value] of outputs) {
      const destination = join(root, path);
      if (process.env.UPDATE_GOLDEN === "1") {
        await mkdir(join(destination, ".."), { recursive: true });
        await writeFile(destination, `${value.trimEnd()}\n`);
      } else {
        expect(await readFile(destination, "utf8")).toBe(
          `${value.trimEnd()}\n`,
        );
      }
    }
  });
});
