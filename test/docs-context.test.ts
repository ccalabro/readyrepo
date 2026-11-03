import { describe, expect, it } from "vitest";
import type { Finding } from "../src/findings/schema.js";
import {
  maxGenerationPromptChars,
  selectDocumentationContext,
} from "../src/llm/context.js";
import { buildOnboardingPrompt } from "../src/llm/docs.js";
import type { SendableFile } from "../src/llm/redact.js";
import {
  buildRepositoryGraph,
  type RepositoryGraph,
} from "../src/llm/repositoryGraph.js";

function file(path: string, content: string): SendableFile {
  return { path, content };
}

const finding: Finding = {
  id: "AIR-H1",
  area: "ai-readiness",
  title: "Document the data pipeline",
  observation: "The data pipeline has no onboarding explanation.",
  severity: "High",
  status: "lead",
  evidence: [
    {
      kind: "file",
      path: "src/pipeline.py",
      line: 1,
      excerpt: "load_workspace",
    },
  ],
  reproduce: "Read src/pipeline.py",
  source: { scanner: "readyrepo", check: "docs" },
  remediation: "Document the pipeline entrypoint.",
  contested: null,
};

function select(
  files: SendableFile[],
  graph: RepositoryGraph,
  findings: Finding[] = [],
) {
  return selectDocumentationContext(
    files,
    findings,
    graph,
    (selected, selectedGraph) =>
      JSON.stringify({
        files: selected,
        services: selectedGraph.serviceCandidates,
      }),
  );
}

describe("documentation context selection", () => {
  it("keeps cited and service evidence, follows docs links, and skips unrelated design READMEs", () => {
    const files = [
      file("README.md", "# Project\n[Guide](docs/guide.md#setup)\n"),
      file("docs/guide.md", "# Guide\nRead the pipeline source.\n"),
      file("dashboard/README.md", "# Dashboard\nInternal application.\n"),
      file("dashboard/frontend/package.json", '{"dependencies":{"next":"1"}}'),
      file(
        "dashboard/src/workspace.py",
        "from databricks.sdk import WorkspaceClient\nDATABRICKS_HOST = 'host'\n",
      ),
      file("src/pipeline.py", "def load_workspace(): pass\n"),
      file("design/theme/README.md", "# Design theme\nColors and fonts.\n"),
      file("prototype/README.md", "# Prototype\nOld export.\n"),
      file("pyproject.toml", '[project]\ndependencies = ["databricks-sdk"]\n'),
      file(".next/server/app.js", 'import "./bundle.js";\n'),
    ];
    const graph = buildRepositoryGraph(files);
    const selection = select(files, graph, [finding]);
    const selectedPaths = selection.files.map(({ path }) => path);

    expect(selectedPaths).toContain("README.md");
    expect(selectedPaths).toContain("docs/guide.md");
    expect(selectedPaths).toContain("src/pipeline.py");
    expect(selectedPaths).toContain("pyproject.toml");
    expect(selectedPaths).not.toContain("design/theme/README.md");
    expect(selectedPaths).not.toContain("prototype/README.md");
    expect(selectedPaths.some((path) => path.startsWith(".next/"))).toBe(false);
    expect(selection.categories.docs).toBeGreaterThan(0);
    expect(selection.categories.source).toBeGreaterThan(0);
    expect(selection.categories.manifest).toBeGreaterThan(0);
    expect(
      selection.files.find(({ path }) => path === "src/pipeline.py")?.content,
    ).toContain("load_workspace");
  });

  it("truncates long files and reports the exact bounded prompt size", () => {
    const files = [
      file("README.md", `# Project\n${"overview ".repeat(3_000)}`),
      file("docs/guide.md", `# Guide\n${"documentation ".repeat(2_000)}`),
      file("src/pipeline.py", `${"def process(): pass\n".repeat(1_500)}`),
      file("pyproject.toml", `${"dependency = 'pkg'\n".repeat(1_000)}`),
    ];
    const graph = buildRepositoryGraph(files);
    const selection = select(files, graph);
    const prompt = JSON.stringify({
      files: selection.files,
      services: graph.serviceCandidates,
    });

    expect(prompt.length).toBeLessThanOrEqual(maxGenerationPromptChars);
    expect(selection.truncatedPaths.length).toBeGreaterThan(0);
    expect(selection.categories.source).toBeGreaterThan(0);
    expect(selection.categories.manifest).toBeGreaterThan(0);
  });

  it("does not let incidental service mentions in agent skill docs crowd out code and manifests", () => {
    const files = [
      file("README.md", "# Project\nStart with the app.\n"),
      file("pyproject.toml", '[project]\ndependencies = ["databricks-sdk"]\n'),
      file("src/main.py", "from databricks.sdk import WorkspaceClient\n"),
      ...Array.from({ length: 10 }, (_, index) =>
        file(
          `.claude/skills/skill-${index}.md`,
          `# Skill ${index}\nUse the AWS CLI for this example.\n${"Details ".repeat(600)}\n`,
        ),
      ),
    ];
    const graph = buildRepositoryGraph(files);
    const selection = select(files, graph);
    const selectedPaths = selection.files.map(({ path }) => path);

    expect(selectedPaths).toContain("README.md");
    expect(selectedPaths).toContain("pyproject.toml");
    expect(selectedPaths).toContain("src/main.py");
    expect(
      selectedPaths.filter((path) => path.startsWith(".claude/")),
    ).toHaveLength(0);
  });

  it("puts service candidates and evidence in the onboarding provider prompt", () => {
    const files = [
      file("README.md", "# Project\nConnect to Databricks for analytics.\n"),
      file(".env.example", "DATABRICKS_HOST\n"),
      file("src/jobs.py", "from databricks.sdk import WorkspaceClient\n"),
    ];
    const graph = buildRepositoryGraph(files);
    const prompt = buildOnboardingPrompt(files, [], false, graph);

    expect(prompt).toContain("Databricks");
    expect(prompt).toContain("DATABRICKS_HOST");
    expect(prompt).toContain("src/jobs.py");
    expect(prompt).toContain("candidate");
  });
});
