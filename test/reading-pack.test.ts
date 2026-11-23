import { describe, expect, it } from "vitest";
import { selectReadingPack } from "../src/llm/readingPack.js";
import type { SendableFile } from "../src/llm/redact.js";
import { buildRepositoryGraph } from "../src/llm/repositoryGraph.js";

function file(path: string, content: string): SendableFile {
  return { path, content };
}

function packFor(files: SendableFile[]) {
  return selectReadingPack(files, buildRepositoryGraph(files));
}

describe("reading pack", () => {
  it("prefers README.md as the only root guide", () => {
    const selected = packFor([
      file("AGENTS.md", "# Agents\n"),
      file("README.md", "# Readme\n"),
    ]);

    expect(selected.files.filter((item) => item.role === "root-guide")).toEqual(
      [{ path: "README.md", role: "root-guide", content: "# Readme\n" }],
    );
  });

  it("prefers docs/README.md over docs/index.md", () => {
    const selected = packFor([
      file("docs/README.md", "# Docs\n"),
      file("docs/index.md", "# Index\n"),
    ]);

    expect(selected.files.filter((item) => item.role === "docs-entry")).toEqual(
      [{ path: "docs/README.md", role: "docs-entry", content: "# Docs\n" }],
    );
  });

  it("uses the first root-guide link that stays inside docs/", () => {
    const selected = packFor([
      file("README.md", "See [setup](docs/setup.md).\n"),
      file("docs/setup.md", "# Setup\n"),
    ]);

    expect(
      selected.files.find((item) => item.role === "docs-entry")?.path,
    ).toBe("docs/setup.md");
  });

  it("does not use a root-guide link that leaves docs/", () => {
    const selected = packFor([
      file("README.md", "See [outside](../outside.md).\n"),
      file("outside.md", "# Outside\n"),
    ]);

    expect(selected.files.some((item) => item.role === "docs-entry")).toBe(
      false,
    );
  });

  it("does not substitute an arbitrary Markdown file as the root guide", () => {
    const selected = packFor([file("docs/notes.md", "# Notes\n")]);

    expect(selected.files.some((item) => item.role === "root-guide")).toBe(
      false,
    );
    expect(selected.files.some((item) => item.path === "docs/notes.md")).toBe(
      false,
    );
  });

  it("reports a missing spec when no spec, architecture doc, or ADR exists", () => {
    const selected = packFor([
      file("README.md", "# Readme\n"),
      file("handler.py", "def handle():\n    pass\n"),
    ]);

    expect(selected.missingSpec).toBe(true);
    expect(selected.files.some((item) => item.role === "spec")).toBe(false);
  });

  it("selects the first non-archive spec and ignores archived specs", () => {
    const selected = packFor([
      file("specs/archive/old/spec.md", "# Archived\n"),
      file("specs/current/spec.md", "# Current\n"),
      file("specs/later/spec.md", "# Later\n"),
    ]);

    expect(selected.files.find((item) => item.role === "spec")?.path).toBe(
      "specs/current/spec.md",
    );
    expect(selected.missingSpec).toBe(false);
  });

  it("selects handler.py ahead of src/main.py", () => {
    const selected = packFor([
      file("src/main.py", "def main():\n    pass\n"),
      file("handler.py", "def handle():\n    pass\n"),
    ]);

    expect(
      selected.files.find((item) => item.role === "runtime-entry")?.path,
    ).toBe("handler.py");
  });

  it("uses a linked architecture document when no primary spec exists", () => {
    const selected = packFor([
      file(
        "README.md",
        "See [docs](docs/README.md) and [architecture](docs/architecture.md).\n",
      ),
      file("docs/README.md", "# Docs\n"),
      file("docs/architecture.md", "# Architecture\n"),
    ]);

    expect(selected.files.find((item) => item.role === "spec")?.path).toBe(
      "docs/architecture.md",
    );
    expect(selected.missingSpec).toBe(false);
  });

  it("does not select an archived linked spec as the fallback", () => {
    const selected = packFor([
      file(
        "README.md",
        "See [getting started](specs/archive/getting-started/spec.md).\n",
      ),
      file("specs/archive/getting-started/spec.md", "# Archived\n"),
    ]);

    expect(selected.files.some((item) => item.role === "spec")).toBe(false);
    expect(selected.missingSpec).toBe(true);
  });

  it("does not select a linked source file as an architecture document", () => {
    const selected = packFor([
      file("README.md", "See [architecture](src/architecture.ts).\n"),
      file("src/main.ts", "export function main() {}\n"),
      file("src/architecture.ts", "export const architecture = true;\n"),
    ]);

    expect(selected.files.some((item) => item.role === "spec")).toBe(false);
    expect(selected.missingSpec).toBe(true);
  });

  it("uses the first ADR when no spec or architecture document exists", () => {
    const selected = packFor([
      file("docs/adr/0002-later.md", "# Later\n"),
      file("docs/adr/0001-first.md", "# First\n"),
    ]);

    expect(selected.files.find((item) => item.role === "spec")?.path).toBe(
      "docs/adr/0001-first.md",
    );
  });

  it("selects the most-imported source file when no entry name matches", () => {
    const files = [
      file("src/a.py", "from src.shared import run\n"),
      file("src/b.py", "from src.shared import run\n"),
      file("src/shared.py", "def run():\n    pass\n"),
    ];
    const selected = packFor(files);

    expect(
      selected.files.find((item) => item.role === "runtime-entry")?.path,
    ).toBe("src/shared.py");
  });

  it("selects service runtime, service guide, and linked architecture ahead of a feature spec", () => {
    const selected = packFor([
      file(
        "README.md",
        "See [API guide](services/api/README.md) and [architecture](dashboard/docs/architecture.md).",
      ),
      file("services/api/README.md", "# API service"),
      file("services/api/pyproject.toml", "[project]"),
      file("services/api/manage.py", "# app entry"),
      file("services/api/config/urls.py", "from tests.base import helper"),
      file(
        "services/api/tests/base.py",
        "from services.api.config import urls",
      ),
      file("dashboard/README.md", "Unrelated README"),
      file("dashboard/package.json", "{}"),
      file("dashboard/docs/architecture.md", "# Architecture"),
      file("specs/current/spec.md", "# Feature"),
      file("src/__tests__/helpers.ts", "export {};"),
      file("fixtures/sample.py", "sample = 1"),
      file("test_widget.py", "def test_widget(): pass"),
    ]);
    expect(selected.files.map(({ role, path }) => [role, path])).toEqual([
      ["root-guide", "README.md"],
      ["runtime-entry", "services/api/manage.py"],
      ["service-guide", "services/api/README.md"],
      ["spec", "dashboard/docs/architecture.md"],
    ]);
    expect(
      selected.files.some(({ path }) =>
        /(?:tests\/base|__tests__|fixtures\/sample|test_widget)/.test(path),
      ),
    ).toBe(false);
    expect(selected.files.find(({ role }) => role === "spec")?.specKind).toBe(
      "architecture",
    );
  });

  it("uses a nonarchive feature spec only when no linked architecture document exists", () => {
    const selected = packFor([
      file("README.md", "Guide."),
      file("specs/current/spec.md", "# Feature"),
      file("specs/archive/old/spec.md", "# Old"),
    ]);
    expect(selected.files.find(({ role }) => role === "spec")).toMatchObject({
      path: "specs/current/spec.md",
      specKind: "feature",
    });
  });

  it("resolves linked service docs and does not infer links from a directory tree", () => {
    const linked = packFor([
      file(
        "README.md",
        "See [service docs](dashboard/docs/guide.md), and [external](https://example.test/docs/architecture.md), [escape](../../outside.md).",
      ),
      file("dashboard/docs/guide.md", "# Guide"),
      file("docs/notes.md", "Directory tree mentions dashboard/docs/guide.md"),
    ]);
    expect(linked.files.find(({ role }) => role === "docs-entry")?.path).toBe(
      "dashboard/docs/guide.md",
    );
    const noLink = packFor([
      file("README.md", "Tree: dashboard/docs/guide.md"),
      file("dashboard/docs/guide.md", "# Guide"),
    ]);
    expect(noLink.files.some(({ role }) => role === "docs-entry")).toBe(false);
  });

  it("does not treat an unrelated linked README as a service guide", () => {
    const selected = packFor([
      file("README.md", "See [notes](design/README.md)."),
      file("design/README.md", "Unrelated design notes."),
      file("src/main.py", "def main(): pass"),
    ]);
    expect(selected.files.some(({ role }) => role === "service-guide")).toBe(
      false,
    );
  });

  it("reports when no credible runtime is available", () => {
    const selected = packFor([
      file("README.md", "Overview only."),
      file("src/testing_client.py", "def utility(): pass"),
      file("docs/architecture.md", "# Architecture"),
    ]);
    expect(selected.files.some(({ role }) => role === "runtime-entry")).toBe(
      false,
    );
    expect(selected.missingRuntime).toBe(true);
  });
});

it("uses a declared CLI source entry and keeps documentation media out of service context", () => {
  const files = [
    { path: "README.md", content: "# Tool\n[Media](docs/media/README.md)\n" },
    {
      path: "package.json",
      content: JSON.stringify({ bin: { tool: "dist/cli.js" } }),
    },
    {
      path: "src/cli.ts",
      content: 'import { value } from "./schema.js";\nconsole.log(value);',
    },
    { path: "src/schema.ts", content: "export const value = {};" },
    {
      path: "src/helper.ts",
      content: 'import { value } from "./schema.js";\nexport { value };',
    },
    { path: "docs/media/README.md", content: "# Rendering a demo\n" },
    { path: "docs/media/demo/scenes.js", content: "export default {};" },
  ];
  const pack = selectReadingPack(files, buildRepositoryGraph(files));
  expect(pack.files.find((file) => file.role === "runtime-entry")?.path).toBe(
    "src/cli.ts",
  );
  expect(pack.files.some((file) => file.role === "service-guide")).toBe(false);
});

it("treats a linked first-run guide as orientation rather than an architecture specification", () => {
  const files = [
    file("README.md", "# Tool\n[Start](docs/getting-started.md)\n"),
    file("docs/getting-started.md", "# Install and run your first scan\n"),
    file("src/cli.ts", "console.log('cli');"),
  ];
  const pack = packFor(files);
  expect(pack.files.find(({ role }) => role === "docs-entry")?.path).toBe(
    "docs/getting-started.md",
  );
  expect(pack.missingSpec).toBe(true);
});
