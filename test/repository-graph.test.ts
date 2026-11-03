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

  it("records Databricks package, environment, and documentation evidence once per source signal", () => {
    const graph = buildRepositoryGraph([
      file("README.md", "# Setup\nUse Databricks for workspace queries.\n"),
      file(
        "pyproject.toml",
        '[project]\ndependencies = ["databricks-sdk>=0.30"]\n',
      ),
      file(".env.example", "DATABRICKS_HOST=https://workspace.example\n"),
    ]);
    const databricks = graph.serviceCandidates.find(
      ({ name }) => name === "Databricks",
    );

    expect(databricks?.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "README.md", line: 2 }),
        expect.objectContaining({ path: "pyproject.toml", line: 2 }),
        expect.objectContaining({ path: ".env.example", line: 1 }),
      ]),
    );
    expect(
      new Set(databricks?.evidence.map(({ path, line }) => `${path}:${line}`))
        .size,
    ).toBe(databricks?.evidence.length);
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
});
