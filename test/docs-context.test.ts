import { describe, expect, it } from "vitest";
import type { Finding } from "../src/findings/schema.js";
import {
  maxGenerationPromptChars,
  selectDocumentationContext,
} from "../src/llm/context.js";
import { buildOnboardingPrompt, fitReadingPack } from "../src/llm/docs.js";
import { selectReadingPack } from "../src/llm/readingPack.js";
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

it("asks for a short reading path and keeps finding tasks out of orientation", () => {
  const prompt = buildOnboardingPrompt(
    [file("README.md", "# Sample\n")],
    [finding],
    false,
    buildRepositoryGraph([file("README.md", "# Sample\n")]),
  );

  expect(prompt).toContain("4–6");
  expect(prompt).toContain("Suggested fixes");
  expect(prompt).not.toContain("8–15");
  expect(prompt).toContain("README");
  expect(prompt).toContain("runtime entry");
});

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
      buildOnboardingPrompt(selected, findings, false, selectedGraph),
  );
}

describe("documentation context selection", () => {
  it("prioritizes selected paths and immediate import neighbors in the bounded graph summary", () => {
    const graphFiles = Array.from({ length: 75 }, (_, index) =>
      file(`src/module-${String(index).padStart(2, "0")}.ts`, `export {};`),
    );
    graphFiles.push(file("src/z-selected.ts", 'import "./z-neighbor.js";'));
    graphFiles.push(file("src/z-neighbor.ts", "export {};"));
    const graph = buildRepositoryGraph(graphFiles);
    const prompt = buildOnboardingPrompt(
      [file("src/z-selected.ts", 'import "./z-neighbor.js";')],
      [],
      false,
      graph,
    );
    expect(prompt).toContain("src/z-selected.ts");
    expect(prompt).toContain("src/z-neighbor.ts");
  });

  it("shortens all selected roles within the provider limit and records every changed path", () => {
    const roles = [
      "root-guide",
      "docs-entry",
      "runtime-entry",
      "composition-root",
      "service-guide",
      "spec",
    ] as const;
    const pack = {
      missingSpec: false,
      files: roles.map((role, index) => ({
        role,
        path: `src/file-${index}.ts`,
        content: "x".repeat(18_000),
        ...(role === "spec" ? { specKind: "feature" as const } : {}),
      })),
    };
    const graph = buildRepositoryGraph([file("README.md", "# Guide")]);
    const fitted = fitReadingPack(pack, [], false, graph);
    expect(
      buildOnboardingPrompt(fitted.files, [], false, graph).length,
    ).toBeLessThanOrEqual(maxGenerationPromptChars);
    expect(fitted.truncatedPaths.length).toBeGreaterThan(1);
    expect(fitted.truncatedPaths).toContain("src/file-5.ts");
  });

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

  it("uses the root README as the first documentation seed ahead of agent instructions", () => {
    const files = [
      file("README.md", "# Product overview\n"),
      file("CLAUDE.md", "# Agent instructions\n"),
    ];
    const selection = select(files, buildRepositoryGraph(files));

    expect(selection.files[0]?.path).toBe("README.md");
  });

  it("puts service candidates and evidence in the onboarding provider prompt", () => {
    const files = [
      file("README.md", "# Project\nConnect to Databricks for analytics.\n"),
      file("config/services.yaml", `DATABRICKS_HOST: \${DATABRICKS_HOST}\n`),
      file("src/jobs.py", "from databricks.sdk import WorkspaceClient\n"),
    ];
    const graph = buildRepositoryGraph(files);
    const prompt = buildOnboardingPrompt(files, [], false, graph);

    expect(prompt).toContain("Databricks");
    expect(prompt).toContain("DATABRICKS_HOST");
    expect(prompt).toContain("src/jobs.py");
    expect(prompt).toContain("candidate");
  });

  it("keeps service evidence from the bounded repository graph outside the reading pack", () => {
    const readme = file("README.md", "# Project\nStart here.\n");
    const agentSkill = file(
      ".claude/skills/setup.md",
      "Use AWS for the example deployment.\n",
    );
    const files = [readme, agentSkill];
    const graph = buildRepositoryGraph(files);
    const prompt = buildOnboardingPrompt([readme], [], false, graph);

    expect(prompt).toContain(".claude/skills/setup.md");
    expect(prompt).toContain("AWS");
  });

  it("includes workflow and review-tooling files in the bounded repository map", () => {
    const readme = file("README.md", "# Project\nStart here.\n");
    const files = [
      readme,
      file(".github/workflows/checks.yml", "uses: actions/setup-node\n"),
      file(".coderabbit.yaml", "reviews:\n  path_instructions: []\n"),
    ];
    const graph = buildRepositoryGraph(files);
    const prompt = buildOnboardingPrompt([readme], [], false, graph);

    expect(prompt).toContain(".github/workflows/checks.yml");
    expect(prompt).toContain(".coderabbit.yaml");
    expect(prompt).toContain("README.md");
    expect(prompt.length).toBeLessThanOrEqual(maxGenerationPromptChars);
  });

  it("reserves source and manifest context when many cited docs compete for space", () => {
    const documents = Array.from({ length: 8 }, (_, index) =>
      file(
        `docs/cited-${index}.md`,
        `# Cited ${index}\n${"detail ".repeat(900)}`,
      ),
    );
    const files = [
      file("README.md", "# Project\n"),
      ...documents,
      file("pyproject.toml", '[project]\nname = "project"\n'),
      file("src/main.py", "def main():\n    return 1\n"),
    ];
    const graph = buildRepositoryGraph(files);
    const citedFindings = documents.map((document, index) => ({
      ...finding,
      id: `AIR-H${index}`,
      evidence: [
        {
          kind: "file" as const,
          path: document.path,
          line: 1,
          excerpt: "Cited",
        },
      ],
    }));
    const selection = select(files, graph, citedFindings);
    const selectedPaths = selection.files.map(({ path }) => path);

    expect(selectedPaths).toContain("pyproject.toml");
    expect(selectedPaths).toContain("src/main.py");
  });

  it("reports a file as truncated when the marker makes its output longer than the original", () => {
    const files = [file("README.md", `# Project\n${"x".repeat(3_970)}`)];
    const selection = selectDocumentationContext(
      files,
      [],
      buildRepositoryGraph(files),
      (selected) => selected.map(({ content }) => content).join(""),
    );

    expect(selection.truncatedPaths).toContain("README.md");
    expect(selection.files[0]?.content).toContain(
      "[truncated for provider context]",
    );
  });

  it("keeps prioritized service files ahead of generic long files under budget pressure", () => {
    const serviceFiles = [
      file(
        "src/aws_client.py",
        `AWS_REGION = "us-east-1"\n${"a".repeat(6_000)}`,
      ),
      file(
        "src/redis_client.py",
        `REDIS_URL = "redis://host"\n${"r".repeat(6_000)}`,
      ),
      file("src/mysql_client.py", `MYSQL_HOST = "db"\n${"m".repeat(6_000)}`),
      file(
        "src/azure_client.py",
        `AZURE_TENANT_ID = "tenant"\n${"z".repeat(6_000)}`,
      ),
    ];
    const files = [
      file("README.md", `# Project\n${"overview ".repeat(700)}`),
      file(
        "pyproject.toml",
        `name = "project"\n${"dependency = 'x'\n".repeat(300)}`,
      ),
      file("settings.yaml", `setting: true\n${"option: value\n".repeat(300)}`),
      ...serviceFiles,
      file(
        "test/generic.test.py",
        `def test_generic(): pass\n${"assert True\n".repeat(300)}`,
      ),
    ];
    const graph = buildRepositoryGraph(files);
    const selection = select(files, graph);
    const selectedPaths = selection.files.map(({ path }) => path);

    expect(selectedPaths).toEqual(
      expect.arrayContaining(serviceFiles.map(({ path }) => path)),
    );
    expect(
      buildOnboardingPrompt(selection.files, [], false, graph).length,
    ).toBeLessThanOrEqual(maxGenerationPromptChars);
  });

  it("does not spend the config slot on review-bot or agent-tooling files", () => {
    const files = [
      file("README.md", "# Service\n"),
      file("pyproject.toml", "[project]\nname = 'service'\n"),
      file(
        "bitbucket-pipelines.yml",
        "pipelines:\n  default:\n    - step: pytest\n",
      ),
      file(
        ".coderabbit.yaml",
        `reviews:\n  path_instructions:\n    - path: "**"\n      instructions: Check AWS and PostgreSQL usage.\n${"rule: true\n".repeat(400)}`,
      ),
      file(
        ".specify/workflows/speckit/workflow.yml",
        `name: speckit\n${"step: true\n".repeat(400)}`,
      ),
      file("handler.py", "def lambda_handler(): pass\n"),
    ];
    const selection = select(files, buildRepositoryGraph(files));
    const selectedPaths = selection.files.map(({ path }) => path);

    expect(selectedPaths).toContain("bitbucket-pipelines.yml");
    expect(selectedPaths).not.toContain(".coderabbit.yaml");
    expect(selectedPaths).not.toContain(
      ".specify/workflows/speckit/workflow.yml",
    );
  });

  it("includes a cited review-bot file only as a short excerpt", () => {
    const files = [
      file("README.md", "# Service\n"),
      file(
        "bitbucket-pipelines.yml",
        "pipelines:\n  default:\n    - step: pytest\n",
      ),
      file(
        ".coderabbit.yaml",
        `reviews:\n  path_instructions:\n    - path: "**"\n      instructions: Check the undefined command.\n${"rule: true\n".repeat(400)}`,
      ),
    ];
    const cited = {
      ...finding,
      id: "AIR-M1",
      evidence: [
        {
          kind: "file" as const,
          path: ".coderabbit.yaml",
          line: 4,
          excerpt: "undefined command",
        },
      ],
    };
    const selection = select(files, buildRepositoryGraph(files), [cited]);
    const review = selection.files.find(
      ({ path }) => path === ".coderabbit.yaml",
    );

    expect(selection.files.map(({ path }) => path)).toContain(
      "bitbucket-pipelines.yml",
    );
    expect(
      review?.content.length ?? Number.POSITIVE_INFINITY,
    ).toBeLessThanOrEqual(800);
    expect(review?.content).toContain("[truncated for provider context]");
  });

  it("keeps remaining cited source files ahead of generic long candidates", () => {
    const files = [
      file("README.md", `# Project\n${"overview ".repeat(450)}`),
      file("docs/other.md", `# Notes\n${"other doc ".repeat(500)}`),
      file(
        "pyproject.toml",
        `name = "project"\n${"dependency = 'x'\n".repeat(250)}`,
      ),
      file("settings.yaml", `setting: true\n${"option: value\n".repeat(250)}`),
      file("requirements.txt", `${"dependency==1.0\n".repeat(350)}`),
      file(
        "docker-compose.yml",
        `services: {}\n${"option: value\n".repeat(350)}`,
      ),
      file("src/a.ts", `export const a = 1;\n${"a".repeat(4_000)}`),
      file("src/b.ts", `export const b = 1;\n${"b".repeat(5_900)}`),
    ];
    const graph = buildRepositoryGraph(files);
    const citedFindings = ["src/a.ts", "src/b.ts"].map((path, index) => ({
      ...finding,
      id: `AIR-S${index}`,
      evidence: [
        { kind: "file" as const, path, line: 1, excerpt: "export const" },
      ],
    }));
    const selection = select(files, graph, citedFindings);

    expect(selection.files.map(({ path }) => path)).toContain("src/b.ts");
  });

  it("summarizes review tooling without adding it to the reading pack bodies", () => {
    const files = [
      file("README.md", "# Project\n"),
      file("handler.py", "def handle():\n    pass\n"),
      file(".coderabbit.yaml", "reviews:\n  auto: true\n"),
    ];
    const graph = buildRepositoryGraph(files);
    const pack = selectReadingPack(files, graph);
    const prompt = buildOnboardingPrompt(pack.files, [], false, graph);

    expect(prompt).toContain("README.md");
    expect(prompt).toContain(".coderabbit.yaml");
    expect(prompt).not.toContain('"content":"reviews:\\n  auto: true\\n"');
  });

  it("shortens the spec before the runtime entry and the root guide last", () => {
    const spec = `specs/current/spec.md`;
    const runtime = "handler.py";
    const guide = "README.md";
    const files = [
      file(guide, `# Guide\n${"guide ".repeat(1_000)}`),
      file(runtime, `def handle():\n    pass\n${"runtime ".repeat(1_500)}`),
      file(spec, `# Spec\n${"spec ".repeat(3_000)}`),
    ];
    const graph = buildRepositoryGraph(files);
    const pack = selectReadingPack(files, graph);
    const fitted = fitReadingPack(pack, [], false, graph);
    const fittedByPath = new Map(
      fitted.files.map((item) => [item.path, item.content]),
    );

    expect(fitted.truncatedPaths).toContain(spec);
    expect(fittedByPath.get(runtime)).toBe(files[1]?.content);
    expect(fittedByPath.get(guide)).toBe(files[0]?.content);
    expect(
      buildOnboardingPrompt(fitted.files, [], false, graph).length,
    ).toBeLessThanOrEqual(maxGenerationPromptChars);

    const stillLarge = [
      file(guide, `# Guide\n${"guide ".repeat(1_500)}`),
      file(runtime, `def handle():\n    pass\n${"runtime ".repeat(4_000)}`),
      file(spec, "# Spec\nshort\n"),
    ];
    const largeGraph = buildRepositoryGraph(stillLarge);
    const largePack = selectReadingPack(stillLarge, largeGraph);
    const largeFit = fitReadingPack(largePack, [], false, largeGraph);
    const largeByPath = new Map(
      largeFit.files.map((item) => [item.path, item.content]),
    );

    expect(largeFit.truncatedPaths).toContain(runtime);
    expect(largeFit.truncatedPaths).not.toContain(guide);
    expect(largeByPath.get(guide)).toBe(stillLarge[0]?.content);
  });
});

describe("onboarding suggestion boundaries", () => {
  it("gives the model a supported-only fix allowlist and strips triage remediation", () => {
    const supported: Finding = {
      ...finding,
      id: "AIR-M1",
      remediation: "Document the existing setup command.",
      assessment: {
        verdict: "supported",
        reason: "The guide omits setup.",
        evidence: [],
      },
    };
    const rejected: Finding = {
      ...finding,
      id: "AIR-H1",
      remediation: "UNSUPPORTED_REMEDIATION_DO_NOT_SUGGEST",
      assessment: {
        verdict: "false-positive",
        reason: "CI exists.",
        evidence: [],
      },
    };
    const unverified: Finding = {
      ...rejected,
      id: "AIR-M2",
      assessment: undefined,
    };
    const prompt = buildOnboardingPrompt(
      [],
      [supported, rejected, unverified],
      false,
      { files: [], edges: [], serviceCandidates: [] },
    );
    const fixes = JSON.parse(
      prompt.split("Allowed suggested fixes: ")[1]?.split("\n\n")[0] ?? "null",
    );
    expect(fixes).toEqual([
      expect.objectContaining({
        id: "AIR-M1",
        remediation: supported.remediation,
      }),
    ]);
    expect(prompt).toContain("Triage findings (not tasks):");
    expect(prompt).toContain("AIR-H1");
    expect(prompt).toContain("CI exists.");
    expect(prompt).not.toContain(rejected.remediation);
  });

  it("explicitly requests no suggested fixes when none is supported", () => {
    const prompt = buildOnboardingPrompt([], [finding], false, {
      files: [],
      edges: [],
      serviceCandidates: [],
    });
    expect(prompt).toContain("Allowed suggested fixes: []");
    expect(prompt).toContain("Return firstTasks: []");
  });
});
