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
});
