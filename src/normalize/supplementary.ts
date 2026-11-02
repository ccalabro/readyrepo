import { Buffer } from "node:buffer";
import type { RepoContext } from "../facts/repoContext.js";
import type { EvidenceItem, Finding } from "../findings/schema.js";
import { redactLine } from "../security/redaction.js";

interface AgentCommand {
  file: string;
  line: number;
  command: string;
}

const commandPattern =
  /\b(?:pnpm|npm|yarn|bun|uv|pytest|ruff|mypy|pyright|make|just)\b[^`\n]*/gi;
const testFilePattern =
  /(?:^|\/)(?:test|tests)\/[^/]+\.(?:test\.)?[cm]?[jt]sx?$|(?:^|\/)tests?\/test_[^/]+\.py$/i;
const excludedGlobs =
  "--no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**'";

function readCommands(file: string, text: string): AgentCommand[] {
  const commands: AgentCommand[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/`([^`]+)`/g)) {
      const command = match[1]?.trim();
      if (command && commandPattern.test(command)) {
        commands.push({ file, line: index + 1, command });
      }
      commandPattern.lastIndex = 0;
    }
    if (/^\s*\$\s/.test(line)) {
      const command = line.replace(/^\s*\$\s*/, "").trim();
      if (commandPattern.test(command))
        commands.push({ file, line: index + 1, command });
      commandPattern.lastIndex = 0;
    }
  });
  return commands;
}

function packageScripts(text: string | null): Record<string, string> {
  if (!text) return {};
  try {
    const value = JSON.parse(text) as { scripts?: Record<string, string> };
    return value.scripts ?? {};
  } catch {
    return {};
  }
}

function commandExists(
  command: string,
  scripts: Record<string, string>,
  pyproject: string,
  files: string[],
  makefile = "",
  justfile = "",
): boolean {
  const tokens = command.replace(/^\$\s*/, "").split(/\s+/);
  const [tool, ...args] = tokens;
  if (!tool) return false;
  if (["pnpm", "npm", "yarn", "bun"].includes(tool)) {
    const subcommand = args[0] === "run" ? args[1] : args[0];
    if (subcommand === "install" || subcommand === "ci")
      return Boolean(files.includes("package.json"));
    return Boolean(subcommand && scripts[subcommand]);
  }
  if (tool === "uv") {
    if (args[0] === "sync")
      return files.includes("pyproject.toml") && files.includes("uv.lock");
    const runner = args[0] === "run" ? args[1] : args[0];
    return Boolean(
      runner &&
        (new RegExp(
          `\\[tool\\.${runner.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:[.\\]])`,
        ).test(pyproject) ||
          new RegExp(`(?:^|[\\s"'])${runner}(?:$|[\\s"'])`).test(pyproject)),
    );
  }
  if (["pytest", "ruff", "mypy", "pyright"].includes(tool)) {
    return (
      pyproject.includes(`[tool.${tool}`) ||
      new RegExp(`(?:^|[\\s"'])${tool}(?:$|[\\s"'])`).test(pyproject)
    );
  }
  if (tool === "make" || tool === "just") {
    const target = args[0];
    const text = tool === "make" ? makefile : justfile;
    return Boolean(
      target &&
        files.includes(tool === "make" ? "Makefile" : "justfile") &&
        new RegExp(
          `^${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*:`,
          "m",
        ).test(text),
    );
  }
  return false;
}

export async function isDocumentedCommand(
  context: RepoContext,
  command: string,
): Promise<boolean> {
  const files = await context.listFiles();
  const scripts = packageScripts(await context.readText("package.json"));
  return commandExists(
    command,
    scripts,
    (await context.readText("pyproject.toml")) ?? "",
    files,
    (await context.readText("Makefile")) ?? "",
    (await context.readText("justfile")) ?? "",
  );
}

function hasTool(
  name: string,
  scripts: Record<string, string>,
  pyproject: string,
): boolean {
  if (
    Object.keys(scripts).some((key) =>
      new RegExp(`(?:^|[:_-])${name}(?:$|[:_-])`, "i").test(key),
    )
  )
    return true;
  if (name === "test" && /\[tool\.pytest|\bpytest\b/i.test(pyproject))
    return true;
  if (
    name === "lint" &&
    /\[tool\.(?:ruff|pylint|flake8)|\b(?:ruff|pylint|flake8)\b/i.test(pyproject)
  )
    return true;
  if (
    name === "typecheck" &&
    /\[tool\.(?:mypy|pyright)|\b(?:mypy|pyright)\b/i.test(pyproject)
  )
    return true;
  return false;
}

function makeEvidence(
  file: string,
  line: number,
  content: string,
): EvidenceItem {
  const text = content.split(/\r?\n/)[line - 1] ?? "";
  return {
    kind: "file",
    path: file,
    line,
    ...(text ? { excerpt: redactLine(text).slice(0, 120) } : {}),
  };
}

function pathEvidenceCommand(pattern: string): string {
  return `rg ${excludedGlobs} | rg '^(?:${pattern})$'`;
}

function lineCommand(file: string, text: string): string {
  return `rg -n -F -- '${text.replaceAll("'", `'"'"'`)}' '${file.replaceAll("'", `'"'"'`)}'`;
}

export async function runSupplementaryChecks(
  context: RepoContext,
  existingFindings: Finding[] = [],
): Promise<Finding[]> {
  const files = await context.listFiles();
  const packageText = await context.readText("package.json");
  const pythonText = (await context.readText("pyproject.toml")) ?? "";
  const makefile = (await context.readText("Makefile")) ?? "";
  const justfile = (await context.readText("justfile")) ?? "";
  const scripts = packageScripts(packageText);
  const agentFiles = files.filter((path) =>
    /^(?:AGENTS\.md|CLAUDE\.md|\.cursor\/rules\/.*\.mdc|\.github\/instructions\/.*\.md|\.windsurf\/rules\/.*\.md)$/i.test(
      path,
    ),
  );
  const mentioned: AgentCommand[] = [];
  for (const file of agentFiles) {
    const text = await context.readText(file);
    if (text !== null) mentioned.push(...readCommands(file, text));
  }
  const invalidCommands = mentioned.filter(
    (command) =>
      !commandExists(
        command.command,
        scripts,
        pythonText,
        files,
        makefile,
        justfile,
      ),
  );

  const issues: Array<{
    check: string;
    severity: "Medium" | "Low";
    title: string;
    observation: string;
    remediation: string;
    evidence: EvidenceItem;
    reproduce: string;
  }> = [];
  for (const invalid of invalidCommands) {
    const text = (await context.readText(invalid.file)) ?? "";
    const line = text.split(/\r?\n/)[invalid.line - 1] ?? "";
    const command = lineCommand(invalid.file, line);
    issues.push({
      check: "READY-01",
      severity: "Medium",
      title: "Agent instructions mention a command that is not defined",
      observation: `${invalid.file} names \`${invalid.command}\`, but no matching script or project target was found.`,
      remediation:
        "Update the command or add the corresponding script or target.",
      evidence: makeEvidence(invalid.file, invalid.line, text),
      reproduce: command,
    });
  }

  const verificationFound = ["test", "lint", "typecheck"].every((name) =>
    hasTool(name, scripts, pythonText),
  );
  if (!verificationFound) {
    const paths = files.filter((path) =>
      /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/.test(path),
    );
    const pattern = "(?:package\\.json|pyproject\\.toml|Makefile|justfile)";
    const command = pathEvidenceCommand(pattern);
    issues.push({
      check: "READY-02",
      severity: "Medium",
      title: "A complete verification sequence is not discoverable",
      observation:
        "A test, lint, and type-check command could not all be found in the project manifests.",
      remediation:
        "Add discoverable test, lint, and type-check commands to the project manifests.",
      evidence: {
        kind: paths.length ? "command" : "absence",
        command,
        result: paths.length ? paths.join("\n") : "(no output)",
      },
      reproduce: command,
    });
  }

  const testFiles = files.filter((path) => testFilePattern.test(path));
  const singleTestFound =
    testFiles.length > 0 &&
    (Boolean(scripts.test) || /\[tool\.pytest/.test(pythonText));
  if (!singleTestFound) {
    const command = pathEvidenceCommand("(?:test|tests)/.*");
    issues.push({
      check: "READY-03",
      severity: "Low",
      title: "A single-test command is not discoverable",
      observation:
        "No test file and manifest combination showed how to run one test file.",
      remediation: "Document a command that runs one test file.",
      evidence: { kind: "absence", command, result: "(no output)" },
      reproduce: command,
    });
  }

  const agentInstructionFiles = files.filter((path) =>
    /(?:^|\/)(?:AGENTS\.md|CLAUDE\.md|[^/]+\.mdc)$/i.test(path),
  );
  for (const path of agentInstructionFiles) {
    const text = await context.readText(path);
    if (text === null) continue;
    const lines = text.split(/\r?\n/).length - (text.endsWith("\n") ? 1 : 0);
    const bytes = Buffer.byteLength(text, "utf8");
    if (lines <= 150 && bytes <= 32 * 1024) continue;
    const line = lines > 150 ? 151 : 1;
    issues.push({
      check: "READY-04",
      severity: "Low",
      title: "Agent instruction file is longer than the recommended limit",
      observation: `${path} has ${lines} lines and ${bytes} bytes; keep each agent instruction file at or below 150 lines and 32 KiB.`,
      remediation:
        "Move detailed material to linked documentation and keep agent instructions concise.",
      evidence: makeEvidence(path, line, text),
      reproduce: lines > 150 ? `wc -l '${path}'` : `wc -c '${path}'`,
    });
  }

  const agentsText = await context.readText("AGENTS.md");
  const claudeText = await context.readText("CLAUDE.md");
  if (
    agentsText !== null &&
    claudeText !== null &&
    !claudeText.includes("@AGENTS.md")
  ) {
    const command = "rg -n -F -- '@AGENTS.md' CLAUDE.md";
    issues.push({
      check: "READY-05",
      severity: "Low",
      title: "CLAUDE.md does not import the shared agent instructions",
      observation:
        "Both AGENTS.md and CLAUDE.md exist, but CLAUDE.md does not include the shared instructions with @AGENTS.md.",
      remediation:
        "Add @AGENTS.md at the beginning of CLAUDE.md or keep one source of truth.",
      evidence: { kind: "absence", command, result: "(no output)" },
      reproduce: command,
    });
  }

  const setupPattern =
    /\b(?:pnpm\s+(?:install|i)|npm\s+(?:install|ci)|yarn(?:\s+install)?|bun\s+install|uv\s+sync|make\s+setup|just\s+setup)\b/i;
  const setupFiles = files.filter((path) =>
    /^(?:README[^/]*|AGENTS\.md|package\.json|pyproject\.toml|Makefile|justfile)$/i.test(
      path,
    ),
  );
  const setupMatch = await Promise.all(
    setupFiles.map(async (path) => {
      const text = await context.readText(path);
      if (text === null) return null;
      const lines = text.split(/\r?\n/);
      const index = lines.findIndex((line) => setupPattern.test(line));
      return index >= 0 ? { path, line: index + 1, text } : null;
    }),
  );
  if (!setupMatch.some(Boolean)) {
    const pattern =
      "pnpm (install|i)|npm (install|ci)|yarn|bun install|uv sync|make setup|just setup";
    const command = setupFiles.length
      ? `rg -n -i --no-heading '${pattern}' ${setupFiles.map((path) => `'${path.replaceAll("'", `'"'\u0022'`)}'`).join(" ")}`
      : "rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:README[^/]*|AGENTS\\.md|package\\.json|pyproject\\.toml|Makefile|justfile)$'";
    issues.push({
      check: "READY-06",
      severity: "Low",
      title: "A setup command is not documented",
      observation:
        "No common dependency-install or setup command was found in the README, agent instructions or project manifests.",
      remediation:
        "Document a verified setup command in the README or project manifest.",
      evidence: { kind: "absence", command, result: "(no output)" },
      reproduce: command,
    });
  }

  const counters: Record<string, number> = {};
  for (const finding of existingFindings)
    counters[finding.severity] = Math.max(
      counters[finding.severity] ?? 0,
      Number(finding.id.match(/\d+$/)?.[0] ?? 0),
    );
  return issues.map((issue) => {
    counters[issue.severity] = (counters[issue.severity] ?? 0) + 1;
    return {
      id: `AIR-${issue.severity[0]}${counters[issue.severity]}`,
      area: "ai-readiness",
      title: issue.title,
      observation: issue.observation,
      severity: issue.severity,
      status: "lead",
      evidence: [issue.evidence],
      reproduce: issue.reproduce,
      days:
        issue.severity === "Medium"
          ? { low: 0.5, high: 2 }
          : { low: 0, high: 0.5 },
      source: { scanner: "readyrepo", check: issue.check },
      remediation: issue.remediation,
      contested: null,
    } satisfies Finding;
  });
}
