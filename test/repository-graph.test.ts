import { describe, expect, it } from "vitest";
import type { SendableFile } from "../src/llm/redact.js";
import {
  buildRepositoryGraph,
  renderRepositoryModuleDiagram,
} from "../src/llm/repositoryGraph.js";

function file(path: string, content: string): SendableFile {
  return { path, content };
}

describe("repository graph", () => {
  it("classifies specs/**/spec.md as documentation and code specs as tests", () => {
    const graph = buildRepositoryGraph([
      file("specs/000-existing-system/spec.md", "# Existing system\n"),
      file("specs/archive/old/spec.md", "# Archived\n"),
      file("src/handler.spec.ts", "it('handles', () => {});\n"),
    ]);

    expect(
      graph.files.find((item) => item.path.endsWith("spec.md")),
    ).toMatchObject({
      category: "docs",
    });
    expect(
      graph.files.find((item) => item.path.includes("archive")),
    ).toMatchObject({
      category: "docs",
    });
    expect(
      graph.files.find((item) => item.path.endsWith(".spec.ts")),
    ).toMatchObject({
      category: "test",
    });
  });

  it("extracts Markdown headings and resolves relative documentation links", () => {
    const graph = buildRepositoryGraph([
      file(
        "README.md",
        "# Scraper knowledge\n\nSee [architecture](docs/architecture.md#flows).\n",
      ),
      file("docs/architecture.md", "# Architecture\n## Flows\n"),
    ]);

    expect(graph.files.find(({ path }) => path === "README.md")).toMatchObject({
      category: "docs",
      title: "Scraper knowledge",
      headings: ["Scraper knowledge"],
    });
    expect(graph.edges).toContainEqual({
      from: "README.md",
      to: "docs/architecture.md",
      kind: "doc-link",
    });
  });

  it("maps static JavaScript, TypeScript, and Python imports to existing files", () => {
    const graph = buildRepositoryGraph([
      file("src/index.ts", 'import { run } from "./core/run.js";\n'),
      file("src/core/run.ts", "export function run() {}\n"),
      file("dashboard/app.py", "from .services import client\n"),
      file("dashboard/services.py", "def client(): pass\n"),
    ]);

    expect(graph.edges).toEqual(
      expect.arrayContaining([
        {
          from: "src/index.ts",
          to: "src/core/run.ts",
          kind: "import",
        },
        {
          from: "dashboard/app.py",
          to: "dashboard/services.py",
          kind: "import",
        },
      ]),
    );
  });

  it("records Databricks package, source environment-name, and documentation evidence", () => {
    const graph = buildRepositoryGraph([
      file("README.md", "# Setup\nUse Databricks for workspace queries.\n"),
      file(
        "pyproject.toml",
        '[project]\ndependencies = ["databricks-sdk>=0.30"]\n',
      ),
      file("src/settings.py", 'DATABRICKS_HOST = "configured by the app"\n'),
    ]);
    const databricks = graph.serviceCandidates.find(
      ({ name }) => name === "Databricks",
    );

    expect(databricks?.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "README.md", line: 2 }),
        expect.objectContaining({ path: "pyproject.toml", line: 2 }),
        expect.objectContaining({ path: "src/settings.py", line: 1 }),
      ]),
    );
    expect(
      new Set(databricks?.evidence.map(({ path, line }) => `${path}:${line}`))
        .size,
    ).toBe(databricks?.evidence.length);
  });

  it("does not invent a Python import from a unique filename outside known source roots", () => {
    const graph = buildRepositoryGraph([
      file("src/app.py", "from _snapshot import load\n"),
      file("notes/_snapshot.py", "def load(): pass\n"),
    ]);

    expect(graph.edges).toEqual([]);
  });

  it("resolves a bare Python import only when one known source root contains it", () => {
    const unique = buildRepositoryGraph([
      file("dashboard/backend/app.py", "from _snapshot import load\n"),
      file("scripts/_snapshot.py", "def load(): pass\n"),
    ]);
    const ambiguous = buildRepositoryGraph([
      file("dashboard/backend/app.py", "from _snapshot import load\n"),
      file("scripts/_snapshot.py", "def load(): pass\n"),
      file("lib/_snapshot.py", "def load(): pass\n"),
    ]);

    expect(unique.edges).toContainEqual({
      from: "dashboard/backend/app.py",
      to: "scripts/_snapshot.py",
      kind: "import",
    });
    expect(ambiguous.edges).toEqual([]);
  });

  it("keeps workers and runtime wiring in separate diagram layers", () => {
    const graph = buildRepositoryGraph([
      file("handler.py", "from src.application.run import run\n"),
      file("src/application/run.py", "def run(): pass\n"),
      file("src/composition_root.py", "from src.application.run import run\n"),
    ]);
    const diagram = renderRepositoryModuleDiagram(graph);

    expect(diagram).toContain("Workers and scripts");
    expect(diagram).toContain("Runtime and wiring");
    expect(diagram).not.toContain("package dependencies");
    expect(diagram).toContain("import links");
  });

  it("labels a detected HTTP API link as a heuristic and does not count it as an import", () => {
    const graph = buildRepositoryGraph([
      file(
        "dashboard/backend/urls.py",
        'urlpatterns = [path("api/", include("api.urls"))]\n',
      ),
      file("dashboard/frontend/client.ts", 'fetch(API_BASE + "/api/goals")\n'),
    ]);
    const diagram = renderRepositoryModuleDiagram(graph);

    expect(graph.edges).toContainEqual({
      from: "dashboard/frontend/client.ts",
      to: "dashboard/backend/urls.py",
      kind: "http-api",
    });
    expect(diagram).toContain('-->|"HTTP API heuristic (1)"|');
    expect(diagram).not.toContain("package dependencies");
    expect(diagram).not.toContain("import links");
  });

  it("omits unresolved, dynamic, and generated-file imports from the module graph", () => {
    const graph = buildRepositoryGraph([
      file(
        "src/index.ts",
        [
          'import "./missing.js";',
          'import("./lazy.js");',
          'const legacy = require("./legacy.js");',
          'import "./live.js";',
        ].join("\n"),
      ),
      file("src/lazy.ts", "export {};\n"),
      file("src/legacy.ts", "export {};\n"),
      file("src/live.ts", "export {};\n"),
      file(".next/server/compiled.js", 'import "./chunks.js";\n'),
      file(".next/server/chunks.js", "export {};\n"),
    ]);
    const diagram = renderRepositoryModuleDiagram(graph);

    expect(graph.edges).toContainEqual({
      from: "src/index.ts",
      to: "src/live.ts",
      kind: "import",
    });
    expect(graph.edges).toHaveLength(1);
    expect(graph.files.some(({ path }) => path.startsWith(".next/"))).toBe(
      false,
    );
    expect(diagram).not.toContain(".next");
  });

  it("ignores imports found only in comments or string literals", () => {
    const graph = buildRepositoryGraph([
      file(
        "src/index.ts",
        [
          '// import "./line-comment.js";',
          "const example = \"import './string-literal.js'\";",
          '`\nimport "./template-literal.js";\n`;',
          "/*",
          'import "./block-comment.js";',
          "*/",
          'import "./actual.js";',
        ].join("\n"),
      ),
      file("src/line-comment.ts", "export {};\n"),
      file("src/string-literal.ts", "export {};\n"),
      file("src/template-literal.ts", "export {};\n"),
      file("src/block-comment.ts", "export {};\n"),
      file("src/actual.ts", "export {};\n"),
      file(
        "dashboard/app.py",
        '"""Documentation example.\nfrom .fake import run\n"""\nfrom .live import run\n',
      ),
      file("dashboard/fake.py", "def run(): pass\n"),
      file("dashboard/live.py", "def run(): pass\n"),
    ]);

    expect(graph.edges).toEqual(
      expect.arrayContaining([
        { from: "src/index.ts", to: "src/actual.ts", kind: "import" },
        { from: "dashboard/app.py", to: "dashboard/live.py", kind: "import" },
      ]),
    );
    expect(graph.edges).toHaveLength(2);
  });

  it("supports multiline static imports and prefers an exact extension match", () => {
    const graph = buildRepositoryGraph([
      file("src/main.ts", 'import { run }\n  from "./client.js"; run();\n'),
      file("src/client.js", "export const run = () => {};\n"),
      file("src/client.ts", "export const run = () => {};\n"),
    ]);

    expect(graph.edges).toEqual([
      { from: "src/main.ts", to: "src/client.js", kind: "import" },
    ]);
  });

  it("does not treat an export string literal as a re-export", () => {
    const graph = buildRepositoryGraph([
      file(
        "src/index.ts",
        'export const example = "example from \'./fake.js\'";\nimport "./live.js"; run();\n',
      ),
      file("src/fake.ts", "export {};\n"),
      file("src/live.ts", "export {};\n"),
    ]);

    expect(graph.edges).toEqual([
      { from: "src/index.ts", to: "src/live.ts", kind: "import" },
    ]);
  });

  it("detects common services named by environment variable identifiers", () => {
    const graph = buildRepositoryGraph([
      file(
        "config/services.yaml",
        [
          "REDIS_URL",
          "MYSQL_HOST",
          "MONGODB_URI",
          "AWS_REGION",
          "AZURE_TENANT_ID",
          "GCP_PROJECT",
        ].join("\n"),
      ),
    ]);

    expect(graph.serviceCandidates.map(({ name }) => name)).toEqual(
      expect.arrayContaining([
        "Redis",
        "MySQL",
        "MongoDB",
        "AWS",
        "Azure",
        "Google Cloud",
      ]),
    );
  });

  it("omits environment files and all their signals even when passed directly", () => {
    const graph = buildRepositoryGraph([
      file("README.md", "# Project\n"),
      file(".env.example", "DATABRICKS_HOST=https://private.invalid\n"),
      file("config/.env.production", "AWS_REGION=private\n"),
      file(".envrc", "export REDIS_URL=private\n"),
    ]);

    expect(graph.files.map(({ path }) => path)).toEqual(["README.md"]);
    expect(graph.serviceCandidates).toEqual([]);
  });

  it("filters generated paths with the shared inventory policy for array callers", () => {
    const graph = buildRepositoryGraph([
      file("src/main.ts", "export {};"),
      file(".venv/lib/site.py", "source"),
      file("readyrepo-out/findings.json", "{}"),
      file(".claude/worktrees/copy/src/main.ts", "source"),
      file("mybuild/app.ts", "export {};"),
    ]);
    expect(graph.files.map(({ path }) => path)).toEqual([
      "src/main.ts",
      "mybuild/app.ts",
    ]);
  });

  it("classifies nested test and fixture paths without excluding maintained testing utilities", () => {
    const graph = buildRepositoryGraph([
      file("services/api/tests/base.py", "def helper(): pass"),
      file("src/__tests__/helpers.ts", "export {};"),
      file("fixtures/sample.py", "sample = 1"),
      file("test_widget.py", "def test_widget(): pass"),
      file("specs/current/spec.md", "# Feature"),
      file("src/testing_client.py", "def connect(): pass"),
    ]);
    expect(
      graph.files.find(({ path }) => path === "services/api/tests/base.py")
        ?.category,
    ).toBe("test");
    expect(
      graph.files.find(({ path }) => path === "src/__tests__/helpers.ts")
        ?.category,
    ).toBe("test");
    expect(
      graph.files.find(({ path }) => path === "fixtures/sample.py")?.category,
    ).toBe("test");
    expect(
      graph.files.find(({ path }) => path === "test_widget.py")?.category,
    ).toBe("test");
    expect(
      graph.files.find(({ path }) => path === "specs/current/spec.md")
        ?.category,
    ).toBe("docs");
    expect(
      graph.files.find(({ path }) => path === "src/testing_client.py")
        ?.category,
    ).toBe("source");
  });

  it("keeps test-only service mentions explicitly reference-only", () => {
    const graph = buildRepositoryGraph([
      file(
        "test/fixtures/cloud.txt",
        "Connect to Amazon Cognito during this test.",
      ),
      file("src/main.py", "def main(): pass"),
    ]);
    expect(
      graph.serviceCandidates.find(({ name }) => name === "Amazon Cognito")
        ?.evidence[0]?.signal,
    ).toMatch(/^reference-only:/);
  });
});
