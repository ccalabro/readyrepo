import type { RepoContext } from "../facts/repoContext.js";

export interface AgentFileOptions {
  version: string;
  date: string;
}

type Scripts = Record<string, string>;

async function packageScripts(context: RepoContext): Promise<Scripts> {
  const text = await context.readText("package.json");
  if (!text) return {};
  try {
    const parsed = JSON.parse(text) as { scripts?: Scripts };
    return parsed.scripts ?? {};
  } catch {
    return {};
  }
}

function packageManager(files: string[]): string | undefined {
  if (files.includes("pnpm-lock.yaml")) return "pnpm";
  if (files.includes("yarn.lock")) return "yarn";
  if (files.includes("bun.lockb") || files.includes("bun.lock")) return "bun";
  if (files.includes("package-lock.json")) return "npm";
  return undefined;
}

function commandLines(
  files: string[],
  scripts: Scripts,
  pyproject: string,
  makefile: string,
): string[] {
  const lines: string[] = [];
  const manager = packageManager(files);
  if (manager) {
    const install = manager === "npm" ? "npm ci" : `${manager} install`;
    lines.push(`- Setup: \`${install}\``);
    if (scripts.test) {
      const testCommand = manager === "npm" ? "npm test" : `${manager} test`;
      lines.push(`- Test: \`${testCommand}\``);
      const testFile = files.find((path) =>
        /(?:^|\/)(?:test|tests)\/[^/]+\.(?:test\.)?[cm]?[jt]sx?$/i.test(path),
      );
      if (testFile)
        lines.push(`- Single test: \`${testCommand} -- ${testFile}\``);
    }
    for (const [name, label] of [
      ["lint", "Lint"],
      ["typecheck", "Type check"],
      ["build", "Build"],
    ] as const) {
      if (scripts[name]) lines.push(`- ${label}: \`${manager} ${name}\``);
    }
  } else if (files.includes("pyproject.toml")) {
    if (files.includes("uv.lock")) lines.push("- Setup: `uv sync`");
    if (/\[tool\.pytest(?:\.|\])|\bpytest\b/i.test(pyproject)) {
      lines.push("- Test: `uv run pytest`");
      const testFile = files.find((path) =>
        /(?:^|\/)tests?\/test_[^/]+\.py$/i.test(path),
      );
      if (testFile) lines.push(`- Single test: \`uv run pytest ${testFile}\``);
    }
    if (/\[tool\.ruff\]|\bruff\b/i.test(pyproject))
      lines.push("- Lint: `uv run ruff check .`");
    if (/\[tool\.mypy\]|\bmypy\b/i.test(pyproject))
      lines.push("- Type check: `uv run mypy .`");
  }
  if (!manager && files.includes("Makefile")) {
    if (/^setup\s*:/m.test(makefile)) lines.push("- Setup: `make setup`");
    if (/^test\s*:/m.test(makefile)) lines.push("- Test: `make test`");
    if (/^lint\s*:/m.test(makefile)) lines.push("- Lint: `make lint`");
    if (/^typecheck\s*:/m.test(makefile))
      lines.push("- Type check: `make typecheck`");
    if (/^build\s*:/m.test(makefile)) lines.push("- Build: `make build`");
  }
  return lines;
}

function detectedBoundaries(files: string[], directories: string[]): string[] {
  const names = new Set<string>();
  for (const path of [...files, ...directories]) {
    for (const segment of path.split("/")) {
      if (
        /^(?:dist|build|coverage|generated|vendor|third_party|node_modules)$/i.test(
          segment,
        )
      )
        names.add(`${segment}/`);
    }
  }
  return [...names].sort();
}

export async function generateAgentFiles(
  context: RepoContext,
  options: AgentFileOptions,
): Promise<Map<string, string>> {
  const files = await context.listFiles();
  const directories = (await context.listDirectories?.()) ?? [];
  const scripts = await packageScripts(context);
  const pyproject = (await context.readText("pyproject.toml")) ?? "";
  const makefile = (await context.readText("Makefile")) ?? "";
  const commands = commandLines(files, scripts, pyproject, makefile);
  const boundaries = detectedBoundaries(files, directories);
  const verification = commands.filter((line) =>
    /^(?:- Test:|- Lint:|- Type check:)/.test(line),
  );
  const lines = [
    `<!-- Drafted by readyrepo v${options.version} on ${options.date}. Review and edit before committing. -->`,
  ];
  if (commands.length) lines.push("", "## Commands", ...commands);
  lines.push(
    "",
    "## Conventions that differ from defaults",
    "<!-- Add only concrete repository rules that differ from common defaults. -->",
  );
  if (boundaries.length)
    lines.push(
      "",
      "## Boundaries",
      `- Avoid editing generated or vendored files under: ${boundaries.map((item) => `\`${item}\``).join(", ")}.`,
    );
  if (verification.length)
    lines.push(
      "",
      "## Before you finish",
      ...verification.map((line) =>
        line.replace(/^- (?:Test|Lint|Type check): /, "- Run "),
      ),
    );
  const output = new Map<string, string>();
  output.set("AGENTS.md", `${lines.join("\n")}\n`);
  // SPEC-AMBIGUITY: CLAUDE.md must start with @AGENTS.md, which conflicts with the general generated-file header rule.
  output.set(
    "CLAUDE.md",
    `@AGENTS.md\n<!-- Drafted by readyrepo v${options.version} on ${options.date}. Review and edit before committing. -->\n`,
  );
  return output;
}
