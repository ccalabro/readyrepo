import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { RepoContext } from "../src/facts/repoContext.js";
import {
  buildModuleDiagram,
  renderAgentAdditions,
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
};
const context: RepoContext = {
  root: "/fixture",
  git: async () => "",
  listFiles: async () => Object.keys(repoFiles).sort(),
  readText: async (path) => repoFiles[path as keyof typeof repoFiles] ?? null,
};

describe("onboarding renderers", () => {
  it("renders a stable deterministic diagram from local imports and folders", async () => {
    const first = await buildModuleDiagram(context);
    const second = await buildModuleDiagram(context);
    expect(first).toBe(second);
    expect(first).toContain("flowchart TD");
    expect(first).toContain("m0 --> m1");
  });

  it("renders docs from verified structures and only emits decisions when present", async () => {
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
        externalServices: [],
        readingPath: Array.from({ length: 8 }, () => ({
          path: "README.md",
          reason: "Start here",
        })),
        firstTasks: [{ findingId: "AIR-H1", text: "Add verification" }],
        whoToAsk: "Ask the maintainer listed in the repository.",
        decisions: [],
      },
      'flowchart TD\n  m0["src"]',
      ["pnpm test"],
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
    expect(docs.get("ARCHITECTURE.md")).toContain("README.md:2");
    expect(docs.get("ARCHITECTURE.md")).toContain("src/index.ts:2");
    expect(docs.get("FIRST_WEEK.md")).toContain("pnpm test");
    expect(docs.get("FIRST_WEEK.md")).toContain("AIR-H1");
    expect(docs.has("DECISIONS.md")).toBe(false);
    expect(docs.get("GENERATED.md")).toContain("Files sent: README.md");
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
    const diagram = await buildModuleDiagram(context);
    const docs = renderOnboardingDocs(
      recorded,
      diagram,
      ["pnpm install", "pnpm test"],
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
      ["module.mmd", diagram],
    ]);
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
