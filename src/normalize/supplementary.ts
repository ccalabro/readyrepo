import { Buffer } from "node:buffer";
import { discoverCommands } from "../facts/commands.js";
import type { RepoContext } from "../facts/repoContext.js";
import type { EvidenceItem, Finding } from "../findings/schema.js";
import { redactLine } from "../security/redaction.js";
import { classifyCommandReference } from "./commandReferences.js";

interface AgentCommand {
  file: string;
  line: number;
  command: string;
}

const testFilePattern =
  /(?:^|\/)(?:test|tests)\/[^/]+\.(?:test\.)?[cm]?[jt]sx?$|(?:^|\/)tests?\/test_[^/]+\.py$/i;
const excludedGlobs =
  "--no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**'";

function readCommands(file: string, text: string): AgentCommand[] {
  const commands: AgentCommand[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    const candidates = [...line.matchAll(/`([^`]+)`/g)]
      .map((match) => match[1]?.trim())
      .filter((value): value is string => Boolean(value));
    if (/^\s*\$\s/.test(line))
      candidates.push(line.replace(/^\s*\$\s*/, "").trim());
    for (const command of candidates) {
      if (classifyCommandReference(command) === "invocation")
        commands.push({ file, line: index + 1, command });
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

function tokenize(command: string): string[] | null {
  const text = command.trim().replace(/^\$\s*/, "");
  if (/\b(?:&&|\|\||;)\b/.test(text) || /^cd\s/i.test(text)) return null;
  const tokens: string[] = [];
  let token = "";
  let quote = "";
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      else token += char;
    } else if (char === "'" || char === '"') quote = char;
    else if (/\s/.test(char)) {
      if (token) tokens.push(token);
      token = "";
    } else token += char;
  }
  if (quote) return null;
  if (token) tokens.push(token);
  if (tokens[0] === "corepack") tokens.shift();
  return tokens;
}

function commandExists(
  command: string,
  scripts: Record<string, string>,
  pyproject: string,
  files: string[],
  makefile = "",
  justfile = "",
): boolean {
  const tokens = tokenize(command);
  if (!tokens) return false;
  const [tool, ...args] = tokens;
  if (!tool) return false;
  if (["pnpm", "npm", "yarn", "bun"].includes(tool)) {
    const subcommand = args[0] === "run" ? args[1] : args[0];
    if (subcommand === "install" || subcommand === "ci")
      return Boolean(files.includes("package.json"));
    return Boolean(
      subcommand && files.includes("package.json") && scripts[subcommand],
    );
  }
  if (tool === "uv") {
    if (args[0] === "add") return files.includes("pyproject.toml");
    if (args[0] === "sync") return files.includes("pyproject.toml");
    if (args[0] === "run" && args[1] === "python" && args[2])
      return files.includes("pyproject.toml") && files.includes(args[2]);
    const runner = args[0] === "run" ? args[1] : args[0];
    return Boolean(
      runner &&
        files.includes("pyproject.toml") &&
        (new RegExp(
          `\\[tool\\.${runner.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}(?:[.\\]])`,
        ).test(pyproject) ||
          new RegExp(`(?:^|[\\s"'])${runner}(?:$|[\\s"'])`).test(pyproject)),
    );
  }
  if (["pytest", "ruff", "mypy", "pyright"].includes(tool))
    return (
      files.includes("pyproject.toml") &&
      (pyproject.includes(`[tool.${tool}`) ||
        new RegExp(`(?:^|[\\s"'])${tool}(?:$|[\\s"'])`).test(pyproject))
    );
  if (tool === "make" || tool === "just") {
    const target = args[0];
    const text = tool === "make" ? makefile : justfile;
    return Boolean(
      target &&
        files.includes(tool === "make" ? "Makefile" : "justfile") &&
        new RegExp(
          `^${target.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\s*:`,
          "m",
        ).test(text),
    );
  }
  return false;
}

function commandContext(command: string, files: string[]): string | undefined {
  const tokens = tokenize(command);
  const tool = tokens?.[0];
  if (!tool) return undefined;
  if (["pnpm", "npm", "yarn", "bun"].includes(tool)) {
    // Executors invoke binaries, not package scripts; a manifest cannot prove them missing.
    const executors =
      tool === "bun" ? ["x"] : tool === "npm" ? ["exec", "x"] : ["exec", "dlx"];
    if (executors.includes(tokens?.[1] ?? "")) return undefined;
    return files.includes("package.json") ? "package.json" : undefined;
  }
  if (["uv", "pytest", "ruff", "mypy", "pyright"].includes(tool))
    return files.includes("pyproject.toml") ? "pyproject.toml" : undefined;
  if (tool === "make")
    return files.includes("Makefile") ? "Makefile" : undefined;
  if (tool === "just")
    return files.includes("justfile") ? "justfile" : undefined;
  return undefined;
}

export async function isDocumentedCommand(
  context: RepoContext,
  command: string,
): Promise<boolean> {
  const commands = await discoverCommands(context);
  const prefix = command.match(/^cd\s+([A-Za-z0-9_./-]+)\s+&&\s+(.+)$/);
  if (
    prefix?.[1] &&
    (prefix[1].startsWith("/") || prefix[1].split("/").includes(".."))
  )
    return false;
  const cwd = prefix?.[1]?.replace(/\/$/, "") ?? ".";
  const concrete = prefix?.[2] ?? command;
  const files = new Set(await context.listFiles());
  return commands.some((item) => {
    if (item.provenance !== "documented" || item.cwd !== cwd) return false;
    if (item.command === concrete) return true;
    if (
      !(
        ["test", "single-test"].includes(item.purpose) &&
        concrete.startsWith(`${item.command} -- `)
      )
    )
      return false;
    const args =
      concrete
        .slice(`${item.command} -- `.length)
        .match(/(?:"[^"]+"|'[^']+'|\S+)/g) ?? [];
    if (!args.length) return false;
    return args
      .filter((arg) => !arg.startsWith("-"))
      .every((arg) => {
        const path = arg.replace(/^['"]|['"]$/g, "");
        return files.has(path) || files.has(`${cwd}/${path}`);
      });
  });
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
      commandContext(command.command, files) !== undefined &&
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
    assessment?: Finding["assessment"];
  }> = [];
  for (const invalid of invalidCommands) {
    const text = (await context.readText(invalid.file)) ?? "";
    const line = text.split(/\r?\n/)[invalid.line - 1] ?? "";
    const command = lineCommand(invalid.file, line);
    const manifest = commandContext(invalid.command, files);
    issues.push({
      check: "READY-01",
      severity: "Medium",
      title: "Agent instructions mention a command that is not defined",
      observation: `${invalid.file} names \`${invalid.command}\`, but no matching script or project target was found.`,
      remediation:
        "Update the command or add the corresponding script or target.",
      evidence: makeEvidence(invalid.file, invalid.line, text),
      reproduce: command,
      ...(manifest
        ? {
            assessment: {
              verdict: "supported" as const,
              reason: `The invocation is not defined by the repository's ${manifest} command configuration.`,
              evidence: [{ kind: "file" as const, path: manifest, line: 1 }],
            },
          }
        : {}),
    });
  }

  const discoveredCommands = await discoverCommands(context);
  const verificationFound = ["test", "lint", "typecheck"].every((purpose) =>
    discoveredCommands.some(
      (item) => item.purpose === purpose && item.provenance === "documented",
    ),
  );
  if (!verificationFound) {
    const paths = [
      ...new Set(
        discoveredCommands
          .filter((item) =>
            ["test", "lint", "typecheck"].includes(item.purpose),
          )
          .map((item) => item.source.path),
      ),
    ];
    const pattern = "(?:package\\.json|pyproject\\.toml|Makefile|justfile)";
    const command = pathEvidenceCommand(pattern);
    issues.push({
      check: "READY-02",
      severity: "Medium",
      title: "A complete verification sequence is not discoverable",
      observation:
        "A documented test, lint, and type-check command sequence could not all be found in the scoped repository.",
      remediation:
        "Add discoverable test, lint, and type-check commands to the project manifests.",
      evidence: {
        kind: paths.length ? "command" : "absence",
        command,
        result: paths.length
          ? paths.join("\n")
          : "(no documented test, lint, and typecheck commands)",
      },
      reproduce: command,
    });
  }

  const testFiles = files.filter((path) => testFilePattern.test(path));
  const singleTestFound = discoveredCommands.some(
    (item) =>
      item.purpose === "single-test" && item.provenance === "documented",
  );
  if (!singleTestFound) {
    const command = pathEvidenceCommand("(?:test|tests)/.*");
    issues.push({
      check: "READY-03",
      severity: "Low",
      title: "A single-test command is not discoverable",
      observation: testFiles.length
        ? "Test files exist, but no documented single-test command was found."
        : "No test files or documented single-test command were found in the scoped repository inventory.",
      remediation: "Document a command that runs one test file.",
      evidence: testFiles.length
        ? makeEvidence(
            testFiles[0] ?? "",
            1,
            (await context.readText(testFiles[0] ?? "")) ?? "",
          )
        : { kind: "absence", command, result: "(no test files found)" },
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
      observation: `${path} has ${lines} lines and ${bytes} bytes; the 150-line and 32 KiB thresholds are heuristics for review.`,
      remediation:
        "Review whether this file's length is useful for maintainers; the threshold is a heuristic, not a required rewrite.",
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

  const setupFiles = files.filter((path) =>
    /^(?:README[^/]*|AGENTS\.md|package\.json|pyproject\.toml|Makefile|justfile)$/i.test(
      path,
    ),
  );
  const setupMatch = discoveredCommands.filter(
    (item) => item.purpose === "setup" && item.provenance === "documented",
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
      ...(issue.assessment ? { assessment: issue.assessment } : {}),
    } satisfies Finding;
  });
}
