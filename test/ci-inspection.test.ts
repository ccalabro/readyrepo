import { describe, expect, it } from "vitest";
import { inspectCi, isCiPath } from "../src/facts/ci.js";
import type { RepoContext } from "../src/facts/repoContext.js";

function context(content: string): RepoContext {
  return {
    root: "/fixture",
    git: async () => "",
    listFiles: async () => ["bitbucket-pipelines.yml"],
    readText: async () => content,
  };
}

describe("CI inspection", () => {
  it("follows an active Bitbucket alias and cites command and invocation lines", async () => {
    const report = await inspectCi(
      context(
        [
          "definitions:",
          "  steps:",
          "    - step:",
          "        name: setup",
          "        script:",
          "          - uv sync",
          "    - step:",
          "        name: x-commands",
          "        script: &RUN_TESTS",
          "          - uv run pytest tests",
          "pipelines:",
          "  pull-requests:",
          "    '**':",
          "      - step:",
          "          script: *RUN_TESTS",
          "  branches:",
          "    main:",
          "      - step:",
          "          script:",
          "            - uv run pytest tests",
          "            - echo done",
          "  default:",
          "    - step:",
          "        script:",
          "          - echo deploy",
        ].join("\n"),
      ),
    );
    expect(report.tests).toBe("present");
    expect(report.commands).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          command: "uv run pytest tests",
          path: "bitbucket-pipelines.yml",
          line: 20,
        }),
      ]),
    );
    expect(report.evidence).toContainEqual(
      expect.objectContaining({ line: 15, path: "bitbucket-pipelines.yml" }),
    );
    expect(report.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "file",
          path: "bitbucket-pipelines.yml",
        }),
      ]),
    );
  });

  it.each([
    [
      "unused anchor",
      "definitions:\n  x-test: &T\n    script:\n      - pytest\npipelines:\n  default:\n    - step:\n        script:\n          - echo deploy",
      "absent",
    ],
    [
      "comment only",
      "pipelines:\n  default:\n    - step:\n        script:\n          - echo deploy\n# run pytest later",
      "absent",
    ],
    [
      "echo text",
      "pipelines:\n  default:\n    - step:\n        name: test suite\n        script:\n          - echo pytest",
      "absent",
    ],
    ["bad yaml", "pipelines: [unclosed", "unknown"],
    [
      "unresolved alias",
      "pipelines:\n  default:\n    - step:\n        script: *MISSING",
      "unknown",
    ],
  ] as const)(
    "does not infer tests from %s",
    async (_label, content, expected) => {
      expect((await inspectCi(context(content))).tests).toBe(expected);
    },
  );

  it("recognizes root Bitbucket and GitLab files with whole-path matching", () => {
    expect(isCiPath("bitbucket-pipelines.yml")).toBe(true);
    expect(isCiPath(".gitlab-ci.yaml")).toBe(true);
    expect(isCiPath(".github/workflows/check.yml")).toBe(true);
    expect(isCiPath(".circleci/config.yml")).toBe(true);
    expect(isCiPath(".buildkite/pipeline.yml")).toBe(true);
    expect(isCiPath("docs/bitbucket-pipelines.yml")).toBe(false);
  });
});
