import { mkdir, readFile, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Command, CommanderError } from "commander";
import { harnessScoreAdapter } from "./adapters/harness-score.js";
import { createRepoContext, type RepoContext } from "./facts/repoContext.js";
import { getRepoMetadata, RepositoryReadError } from "./facts/repoFacts.js";
import {
  type FindingsDocument,
  findingsSchema,
  type IndexDocument,
  indexSchema,
} from "./findings/schema.js";
import { buildFindingsDocument } from "./normalize/normalize.js";
import { renderConsole } from "./render/console.js";
import { renderNotes } from "./render/notes.js";
import {
  renderCombinedVerification,
  renderVerification,
} from "./render/verification.js";
import { redactText } from "./security/redaction.js";
import {
  parseTargetsFile,
  resolvePathTargets,
  type TargetSpec,
} from "./targets.js";

const version = "0.1.0";
const knownFormats = new Set(["json", "md", "notes", "verification"]);

export interface CliIO {
  stdout(text: string): void;
  stderr(text: string): void;
}

interface ScanOptions {
  raw?: boolean;
  targets?: string;
  out?: string;
  format?: string;
  failOn?: "critical";
}

interface ScannedTarget {
  target: TargetSpec;
  context: RepoContext;
  document: FindingsDocument;
  raw: unknown;
}

interface TargetError {
  name: string;
  path: string;
  code: string;
  message: string;
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function formats(value: string | undefined): Set<string> {
  const selected = new Set(
    (value ?? "json,md")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );
  for (const item of selected) {
    if (!knownFormats.has(item))
      throw new Error(
        `Unknown format '${item}'. Use json, md, notes, verification.`,
      );
  }
  return selected;
}

function errorPath(target: TargetSpec, cwd: string): string {
  const relativePath = relative(cwd, target.path).replaceAll("\\", "/");
  if (!relativePath || relativePath === ".") return target.name;
  if (relativePath.startsWith("../")) return target.name;
  return relativePath;
}

async function scanTarget(target: TargetSpec): Promise<ScannedTarget> {
  const context = createRepoContext(target.path);
  const metadata = await getRepoMetadata(context);
  if (target.commit && metadata.commit !== target.commit) {
    throw Object.assign(
      new Error("The target commit does not match the requested commit."),
      {
        code: "commit-mismatch",
      },
    );
  }
  const raw = await harnessScoreAdapter.run(context);
  const document = await buildFindingsDocument(raw, context);
  return { target, context, document, raw };
}

async function writeTargetOutput(
  scanned: ScannedTarget,
  out: string,
  selected: Set<string>,
  io: CliIO,
): Promise<void> {
  await mkdir(resolve(out, "raw"), { recursive: true });
  await writeFile(resolve(out, "raw/harness-score.json"), json(scanned.raw));
  if (selected.has("json")) {
    await writeFile(resolve(out, "findings.json"), json(scanned.document));
  }
  if (selected.has("notes")) {
    await writeFile(
      resolve(out, "notes.txt"),
      `${renderNotes(scanned.document)}\n`,
    );
  }
  if (selected.has("verification")) {
    await writeFile(
      resolve(out, "verification.md"),
      `${renderVerification(scanned.document)}\n`,
    );
  }
  if (selected.has("md")) {
    // SPEC-AMBIGUITY: Phase 1 explicitly defers the founder summary, so md is reported and skipped.
    io.stderr("founder summary arrives in Phase 2\n");
  }
}

function counts(document: FindingsDocument) {
  const result = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const finding of document.findings) result[finding.severity] += 1;
  return result;
}

async function runScan(
  paths: string[],
  options: ScanOptions,
  io: CliIO,
): Promise<number> {
  if (options.targets && paths.length > 0) {
    throw new Error("Paths and --targets cannot be mixed.");
  }
  if (options.failOn && options.failOn !== "critical") {
    throw new Error("--fail-on supports only critical in Phase 1.");
  }
  if (options.raw) {
    if (options.targets || paths.length !== 1)
      throw new Error(
        "--raw requires exactly one path and cannot be combined with --targets.",
      );
    const rawPath = paths[0];
    if (!rawPath) throw new Error("--raw requires one repository path.");
    const result = await harnessScoreAdapter.run(
      createRepoContext(resolve(rawPath)),
    );
    io.stdout(json(result));
    return 0;
  }
  const cwd = process.cwd();
  const selection = options.targets
    ? await parseTargetsFile(resolve(cwd, options.targets))
    : resolvePathTargets(paths, cwd);
  const selected = formats(options.format);
  const multi = selection.multi;
  const firstTarget = selection.targets[0];
  if (!firstTarget)
    throw new Error("At least one repository target is required.");
  const out = resolve(
    cwd,
    options.out ??
      (multi ? "readyrepo-out" : `readyrepo-out/${firstTarget.name}`),
  );
  const successes: ScannedTarget[] = [];
  const errors: TargetError[] = [];

  for (const target of selection.targets) {
    try {
      const scanned = await scanTarget(target);
      successes.push(scanned);
      const targetOut = multi ? resolve(out, target.name) : out;
      await writeTargetOutput(scanned, targetOut, selected, io);
    } catch (error) {
      if (!multi) {
        const category =
          error instanceof RepositoryReadError
            ? "not a git repo or unreadable"
            : "scan failed";
        io.stderr(`Target '${target.name}' ${category}.\n`);
        return 3;
      }
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "scan-error";
      const message =
        code === "not-a-git-repo"
          ? "No .git directory found or repository is unreadable"
          : code === "commit-mismatch"
            ? "The target commit does not match the requested commit"
            : "The scanner could not complete this target";
      errors.push({
        name: target.name,
        path: errorPath(target, cwd),
        code,
        message,
      });
    }
  }

  const outputCode = errors.length
    ? 4
    : options.failOn === "critical" &&
        successes.some((item) =>
          item.document.findings.some(
            (finding) => finding.severity === "Critical",
          ),
        )
      ? 1
      : 0;
  if (multi) {
    const index: IndexDocument = indexSchema.parse({
      schemaVersion: "1.0",
      tool: { name: "readyrepo", version, mappingVersion: "1" },
      ...(selection.company ? { company: selection.company } : {}),
      generatedAt: new Date().toISOString(),
      repos: successes.map(({ target, document }) => ({
        name: target.name,
        ...(target.role ? { role: target.role } : {}),
        dir: target.name,
        commit: document.repo.commit,
        shallow: document.repo.shallow,
        dirty: document.repo.dirty,
        scanners: document.scanners,
        counts: counts(document),
        status: "ok",
      })),
      crossRepo: { counts: { High: 0, Medium: 0, Low: 0 } },
      errors,
    });
    await mkdir(out, { recursive: true });
    await writeFile(resolve(out, "index.json"), json(index));
    if (selected.has("notes")) {
      const lines = successes
        .map(({ target, document }) => renderNotes(document, target.name))
        .filter(Boolean);
      await writeFile(resolve(out, "notes.txt"), `${lines.join("\n")}\n`);
    }
    if (selected.has("verification")) {
      const entries = successes.map(({ target, document }) => ({
        name: target.name,
        document,
      }));
      await writeFile(
        resolve(out, "verification.md"),
        `${renderCombinedVerification(entries)}\n`,
      );
    }
  }

  for (const scanned of successes)
    io.stdout(`${renderConsole(scanned.document)}\n`);
  if (errors.length)
    io.stderr(`${errors.length} target(s) failed; see index.json.\n`);
  return outputCode;
}

// SPEC-AMBIGUITY: `explain` reads <out>/findings.json because SPEC does not define a separate input option.
async function runExplain(id: string, out: string, io: CliIO): Promise<number> {
  try {
    const parsed = findingsSchema.parse(
      JSON.parse(await readFile(resolve(out, "findings.json"), "utf8")),
    );
    const finding = parsed.findings.find((candidate) => candidate.id === id);
    if (!finding) {
      io.stderr(`Finding '${id}' was not found in the output directory.\n`);
      return 2;
    }
    const lines = [finding.title, finding.observation, "Evidence:"];
    for (const item of finding.evidence)
      lines.push(`- ${JSON.stringify(item)}`);
    lines.push(
      `Reproduce: ${finding.reproduce}`,
      `Remediation: ${finding.remediation}`,
    );
    io.stdout(`${redactText(lines.join("\n"))}\n`);
    return 0;
  } catch {
    io.stderr(
      "Could not read a valid findings.json from the output directory.\n",
    );
    return 2;
  }
}

export async function runCli(args: string[], io: CliIO): Promise<number> {
  let result = 0;
  const program = new Command()
    .name("readyrepo")
    .description("Evidence-based AI coding readiness reports")
    .version(version)
    .exitOverride();
  program.configureOutput({ writeOut: io.stdout, writeErr: io.stderr });
  program
    .command("scan")
    .argument("[paths...]", "repository paths")
    .option("--raw", "print the raw harness-score JSON")
    .option("--targets <file>", "YAML or JSON target list")
    .option("--out <directory>", "output directory")
    .option("--format <formats>", "comma-separated output formats")
    .option(
      "--fail-on <severity>",
      "exit 1 when the selected severity is present",
      "",
    )
    .action(async (paths: string[], options: ScanOptions) => {
      try {
        result = await runScan(paths ?? [], options, io);
      } catch (error) {
        io.stderr(
          `${error instanceof Error ? error.message : "Scan failed."}\n`,
        );
        result = error instanceof RepositoryReadError ? 3 : 2;
      }
    });
  program
    .command("explain")
    .argument("<id>", "finding ID")
    .requiredOption("--out <directory>", "scan output directory")
    .action(async (id: string, options: { out: string }) => {
      result = await runExplain(id, options.out, io);
    });
  try {
    await program.parseAsync(args, { from: "user" });
    return result;
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode;
    io.stderr(
      `${error instanceof Error ? error.message : "Invalid command."}\n`,
    );
    return 2;
  }
}

const noopIO: CliIO = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
};
if (
  process.argv[1] &&
  resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])
) {
  process.exitCode = await runCli(process.argv.slice(2), noopIO);
}
