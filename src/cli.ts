import { realpathSync } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { Command, CommanderError, Option } from "commander";
import { harnessScoreAdapter } from "./adapters/harness-score.js";
import type { ReadyRepoConfig } from "./config.js";
import { applySeverityOverrides, parseReadyRepoConfig } from "./config.js";
import { buildCrossRepoFindings } from "./cross/checks.js";
import {
  renderCrossRepoNotes,
  renderCrossRepoVerification,
} from "./cross/render.js";
import { discoverCommands } from "./facts/commands.js";
import { createRepoContext, type RepoContext } from "./facts/repoContext.js";
import { getRepoMetadata, RepositoryReadError } from "./facts/repoFacts.js";
import { isActionableFinding } from "./findings/assessment.js";
import {
  crossRepoDocumentSchema,
  type FindingsDocument,
  findingsSchema,
  type IndexDocument,
  indexSchema,
} from "./findings/schema.js";
import {
  buildAgentAdditionsPrompt,
  generateAgentAdditions,
} from "./llm/agentLlm.js";
import { generateAgentFiles } from "./llm/agents.js";
import {
  type DocumentationSelection,
  maxGenerationPromptChars,
  selectContextFiles,
} from "./llm/context.js";
import {
  buildOnboardingPrompt,
  filterSupportedFirstTasks,
  fitReadingPack,
  generateOnboardingContent,
} from "./llm/docs.js";
import {
  buildEngineeringPlanPrompt,
  generateEngineeringPlan,
  verifyEngineeringPlan,
} from "./llm/engineeringPlan.js";
import {
  buildWorkPlanPrompt,
  findingsForAvailablePlanContext,
  generateWorkPlan,
  selectWorkPlanFiles,
  selectWorkPlanPaths,
  toVerifiableWorkPlan,
  validateWorkPlanAssessments,
  verifiedWorkPlanSchema,
} from "./llm/plan.js";
import { loadSavedPlanInput } from "./llm/planInput.js";
import {
  createLlmProvider,
  type LlmProvider,
  type ProviderName,
  providerKeys,
} from "./llm/provider.js";
import { selectReadingPack } from "./llm/readingPack.js";
import { redactModelOutput, selectSendableFiles } from "./llm/redact.js";
import {
  buildRepositoryGraph,
  type RepositoryGraph,
} from "./llm/repositoryGraph.js";
import {
  agentAdditionSchema,
  omitMissingCitationLines,
  onboardingSchema,
} from "./llm/schemas.js";
import { verifyCitations } from "./llm/verifier.js";
import { buildFindingsDocument } from "./normalize/normalize.js";
import { mappingVersion } from "./normalize/severity.js";
import { renderAgentAdditionsPrompt } from "./render/agentAdditionsPrompt.js";
import { renderAgentPrompt } from "./render/agentPrompt.js";
import { renderCombinedSummary } from "./render/combinedSummary.js";
import { renderCompletion } from "./render/completion.js";
import { renderConsole } from "./render/console.js";
import {
  renderEngineeringPlan,
  renderEngineeringPlanAgentPrompt,
} from "./render/engineeringPlan.js";
import { renderNotes } from "./render/notes.js";
import {
  renderAgentAdditions,
  renderGenerationRecord,
  renderOnboardingDocs,
} from "./render/onboarding.js";
import { renderSummary } from "./render/summary.js";
import {
  renderCombinedVerification,
  renderVerification,
} from "./render/verification.js";
import { renderWorkPlan } from "./render/workPlan.js";
import { renderWorkPlanAgentPrompt } from "./render/workPlanAgentPrompt.js";
import { redactText } from "./security/redaction.js";
import {
  parseTargetsFile,
  resolvePathTargets,
  type TargetSpec,
} from "./targets.js";
import { version } from "./version.js";

const knownFormats = new Set(["json", "md", "notes", "verification"]);

export interface CliIO {
  stdout(text: string): void;
  stderr(text: string): void;
  confirm?(question: string): Promise<boolean>;
  ask?(question: string): Promise<string>;
}

export interface CliDependencies {
  createProvider(provider: ProviderName, model: string): LlmProvider;
}

const defaultCliDependencies: CliDependencies = {
  createProvider: createLlmProvider,
};

interface ScanOptions {
  raw?: boolean;
  targets?: string;
  out?: string;
  format?: string;
  failOn?: "critical" | "high";
}

interface DeliveryOptions {
  provider?: ProviderName;
  model?: string;
  dryRun?: boolean;
  yes?: boolean;
  out?: string;
  via?: "api" | "agent";
}

interface AgentOptions extends DeliveryOptions {
  llm?: boolean;
  write?: boolean;
  force?: boolean;
}

interface DocsOptions extends DeliveryOptions {
  decisions?: boolean;
  write?: boolean;
  force?: boolean;
}

interface PlanOptions extends DeliveryOptions {
  style?: "engineering" | "roadmap";
  from?: string;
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

function safeErrorDetail(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const redacted = redactText(message).replace(/\s+/g, " ").trim();
  return redacted.slice(0, 300) || "Unknown error";
}

async function readConfig(cwd: string): Promise<ReadyRepoConfig> {
  try {
    return parseReadyRepoConfig(
      await readFile(resolve(cwd, "readyrepo.config.yaml"), "utf8"),
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    )
      return {};
    throw error;
  }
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
  if (isAbsolute(relativePath) || relativePath.startsWith("../"))
    return target.name;
  return relativePath;
}

async function scanTarget(
  target: TargetSpec,
  config: ReadyRepoConfig,
): Promise<ScannedTarget> {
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
  const document = applySeverityOverrides(
    await buildFindingsDocument(raw, context),
    config.severityOverrides,
  );
  return { target, context, document, raw };
}

// Only these filenames belong to scan format selection. Never remove whole directories.
async function removeUnselectedReports(
  out: string,
  selected: Set<string>,
  jsonFile: "findings.json" | "cross-repo.json",
): Promise<void> {
  const reports = [
    ["json", jsonFile],
    ["md", "summary.md"],
    ["notes", "notes.txt"],
    ["verification", "verification.md"],
  ] as const;
  for (const [format, file] of reports) {
    if (!selected.has(format)) await rm(resolve(out, file), { force: true });
  }
}

async function writeTargetOutput(
  scanned: ScannedTarget,
  out: string,
  selected: Set<string>,
): Promise<void> {
  await removeUnselectedReports(out, selected, "findings.json");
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
    await writeFile(
      resolve(out, "summary.md"),
      `${renderSummary(scanned.document)}\n`,
    );
  }
}

function counts(document: FindingsDocument) {
  const result = { Critical: 0, High: 0, Medium: 0, Low: 0, rejected: 0 };
  for (const finding of document.findings)
    if (isActionableFinding(finding)) result[finding.severity] += 1;
    else result.rejected += 1;
  return result;
}

async function runScan(
  paths: string[],
  options: ScanOptions,
  io: CliIO,
  cwd: string,
): Promise<number> {
  const config = await readConfig(cwd);
  if (options.targets && paths.length > 0) {
    throw new Error("Paths and --targets cannot be mixed.");
  }
  // SPEC-AMBIGUITY: Phase 2 adds `high` to the Phase 1 `critical` option documented in §11.
  if (options.failOn && !["critical", "high"].includes(options.failOn)) {
    throw new Error("--fail-on supports critical or high.");
  }
  if (options.raw) {
    if (options.out || options.format || options.failOn)
      throw new Error(
        "--raw cannot be combined with --out, --format, or --fail-on.",
      );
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
  const selection = options.targets
    ? await parseTargetsFile(resolve(cwd, options.targets))
    : resolvePathTargets(paths, cwd);
  const selected = formats(options.format);
  const multi = selection.multi;
  const firstTarget = selection.targets[0];
  if (!firstTarget)
    throw new Error("At least one repository target is required.");
  const out = resolve(cwd, options.out ?? config.outputDir ?? "readyrepo-out");
  const successes: ScannedTarget[] = [];
  const errors: TargetError[] = [];

  for (const target of selection.targets) {
    try {
      const scanned = await scanTarget(target, config);
      successes.push(scanned);
      const targetOut = resolve(out, target.name, "scan-output");
      await writeTargetOutput(scanned, targetOut, selected);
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

  if (!multi) {
    // A valid readyrepo index identifies an output root previously used for aggregates.
    let previousIndex: unknown;
    try {
      previousIndex = JSON.parse(
        await readFile(resolve(out, "index.json"), "utf8"),
      );
    } catch (error) {
      if (
        !(error instanceof SyntaxError) &&
        !(
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "ENOENT"
        )
      )
        throw error;
    }
    const previous = indexSchema.safeParse(previousIndex);
    if (previous.success && previous.data.tool.name === "readyrepo") {
      await removeUnselectedReports(out, new Set(), "cross-repo.json");
      await rm(resolve(out, "index.json"), { force: true });
    }
  }

  const crossFindings = multi
    ? crossRepoDocumentSchema.parse({
        schemaVersion: "1.1",
        findings: await buildCrossRepoFindings(
          successes.map(({ target, context, document }) => ({
            name: target.name,
            ...(target.role ? { role: target.role } : {}),
            context,
            document,
          })),
        ),
      }).findings
    : [];

  const outputCode = errors.length
    ? 4
    : options.failOn &&
        [
          ...successes.flatMap((item) => item.document.findings),
          ...crossFindings,
        ].some(
          (finding) =>
            (isActionableFinding(finding) && finding.severity === "Critical") ||
            (isActionableFinding(finding) &&
              options.failOn === "high" &&
              finding.severity === "High"),
        )
      ? 1
      : 0;
  if (multi) {
    const index: IndexDocument = indexSchema.parse({
      schemaVersion: "1.1",
      tool: { name: "readyrepo", version, mappingVersion },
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
      crossRepo: {
        counts: {
          High: crossFindings.filter(
            (finding) =>
              finding.severity === "High" && isActionableFinding(finding),
          ).length,
          Medium: crossFindings.filter(
            (finding) =>
              finding.severity === "Medium" && isActionableFinding(finding),
          ).length,
          Low: crossFindings.filter(
            (finding) =>
              finding.severity === "Low" && isActionableFinding(finding),
          ).length,
        },
      },
      errors,
    });
    await removeUnselectedReports(out, selected, "cross-repo.json");
    await mkdir(out, { recursive: true });
    await writeFile(resolve(out, "index.json"), json(index));
    if (selected.has("json")) {
      await writeFile(
        resolve(out, "cross-repo.json"),
        json({ schemaVersion: "1.1", findings: crossFindings }),
      );
    }
    if (selected.has("md")) {
      await writeFile(
        resolve(out, "summary.md"),
        `${renderCombinedSummary(
          index,
          successes.map(({ target, document }) => ({
            name: target.name,
            ...(target.role ? { role: target.role } : {}),
            document,
          })),
          crossFindings,
        )}\n`,
      );
    }
    if (selected.has("notes")) {
      const lines = successes
        .map(({ target, document }) => renderNotes(document, target.name))
        .filter(Boolean);
      const crossNotes = renderCrossRepoNotes(crossFindings);
      if (crossNotes) lines.push(crossNotes);
      await writeFile(resolve(out, "notes.txt"), `${lines.join("\n")}\n`);
    }
    if (selected.has("verification")) {
      const entries = successes.map(({ target, document }) => ({
        name: target.name,
        document,
      }));
      const verification = renderCombinedVerification(entries);
      const firstDataRow =
        verification.split("\n").filter((line) => line.startsWith("| "))
          .length - 2;
      const crossRows = renderCrossRepoVerification(
        crossFindings,
        firstDataRow,
      );
      await writeFile(
        resolve(out, "verification.md"),
        `${verification}${crossRows ? `\n${crossRows}` : ""}\n`,
      );
    }
  }

  for (const scanned of successes)
    io.stdout(`${renderConsole(scanned.document)}\n`);
  const reportFiles = (directory: string, aggregate = false) => [
    ...(aggregate
      ? [resolve(directory, "index.json")]
      : [resolve(directory, "raw/harness-score.json")]),
    ...[
      ["json", aggregate ? "cross-repo.json" : "findings.json"],
      ["md", "summary.md"],
      ["notes", "notes.txt"],
      ["verification", "verification.md"],
    ].flatMap(([format, filename]) =>
      format && filename && selected.has(format)
        ? [resolve(directory, filename)]
        : [],
    ),
  ];
  const writtenFiles = [
    ...successes.flatMap(({ target }) =>
      reportFiles(resolve(out, target.name, "scan-output")),
    ),
    ...(multi ? reportFiles(out, true) : []),
  ];
  const reviewDirectory = multi
    ? out
    : resolve(out, firstTarget.name, "scan-output");
  const reviewFile = selected.has("md")
    ? "summary.md"
    : multi
      ? "index.json"
      : selected.has("verification")
        ? "verification.md"
        : selected.has("json")
          ? "findings.json"
          : selected.has("notes")
            ? "notes.txt"
            : "raw/harness-score.json";
  io.stdout(
    renderCompletion(
      "Reports written:",
      writtenFiles,
      `open ${resolve(reviewDirectory, reviewFile)}.`,
    ),
  );
  if (errors.length)
    io.stderr(
      `${errors.length} target(s) failed; see ${resolve(out, "index.json")}.\n`,
    );
  return outputCode;
}

function textDiff(path: string, before: string | null, after: string): string {
  const oldLines = before?.split(/\r?\n/) ?? [];
  const newLines = after.split(/\r?\n/);
  const lines = [
    `--- a/${path}`,
    `+++ b/${path}`,
    `@@ -1,${oldLines.length} +1,${newLines.length} @@`,
  ];
  for (const line of oldLines) if (line) lines.push(`-${line}`);
  for (const line of newLines) if (line) lines.push(`+${line}`);
  return `${lines.join("\n")}\n`;
}

function credentialFindingPaths(
  findings: FindingsDocument["findings"],
  files: string[],
): string[] {
  const paths = new Set<string>();
  for (const finding of findings) {
    if (
      finding.severity !== "Critical" ||
      !/credential|secret|token|api key/i.test(
        `${finding.title} ${finding.observation}`,
      )
    )
      continue;
    for (const item of finding.evidence) {
      if (item.kind === "file") paths.add(item.path);
      if (item.kind === "command" || item.kind === "absence")
        for (const path of files)
          if (item.result.includes(path)) paths.add(path);
    }
  }
  return [...paths];
}

async function runPlan(
  targetPath: string,
  options: PlanOptions,
  io: CliIO,
  cwd: string,
  dependencies: CliDependencies,
): Promise<number> {
  const resolved = await resolveDeliveryRequest(options, io);
  if (typeof resolved === "number") return resolved;
  const config = await readConfig(cwd);
  const target = resolve(cwd, targetPath);
  if (!(await stat(target)).isDirectory())
    throw new Error("The target must be a directory.");
  const style = options.style ?? "engineering";
  const targetSpec = {
    name: target.split(/[\\/]/).at(-1) ?? "repository",
    path: target,
  };
  const context = createRepoContext(target);
  const saved = options.from
    ? await loadSavedPlanInput(resolve(cwd, options.from), context)
    : undefined;
  const scanned = saved
    ? { target: targetSpec, context, document: saved.document }
    : await scanTarget(targetSpec, config);
  const provenance =
    saved?.provenance ??
    `Fresh scan: ${scanned.document.generatedAt}; commit ${scanned.document.repo.commit}; checkout ${scanned.document.repo.dirty ? "dirty" : "clean"}.`;
  const paths = await scanned.context.listFiles();
  const planPaths = new Set(
    selectWorkPlanPaths(paths, scanned.document.findings),
  );
  const eligibleFiles = await selectSendableFiles(
    scanned.context,
    config.sendAllowlist,
    credentialFindingPaths(scanned.document.findings, paths),
    planPaths,
  );
  const discoveredCommands = await discoverCommands(scanned.context);
  const commandsFor = (files: typeof eligibleFiles.files) =>
    discoveredCommands.filter((command) =>
      files.some((file) => file.path === command.source.path),
    );
  const buildPrompt = (files: typeof eligibleFiles.files) => {
    const findings = findingsForAvailablePlanContext(
      scanned.document.findings,
      files,
    );
    const prompt =
      resolved.via === "agent"
        ? (style === "engineering"
            ? renderEngineeringPlanAgentPrompt
            : renderWorkPlanAgentPrompt)(
            scanned.document.repo.name,
            files,
            findings,
            commandsFor(files),
          )
        : (style === "engineering"
            ? buildEngineeringPlanPrompt
            : buildWorkPlanPrompt)(files, findings, commandsFor(files));
    return `${provenance}\n\n${prompt}`;
  };
  const planFiles = selectWorkPlanFiles(
    eligibleFiles.files,
    scanned.document.findings,
    buildPrompt,
  );
  if (!planFiles.length)
    throw new Error(
      "No eligible repository files were found for planning. Check the sendAllowlist configuration or add a README or project manifest.",
    );
  const planFindings = findingsForAvailablePlanContext(
    scanned.document.findings,
    planFiles,
  );
  const planCommands = commandsFor(planFiles);
  const prompt = buildPrompt(planFiles);
  io.stdout(`Plan style: ${style}\n${provenance}\n`);
  const tokenEstimate = Math.ceil(prompt.length / 4);
  io.stdout(
    `Files included in ${resolved.via === "agent" ? "agent prompt" : "provider input"} (${planFiles.length}):\n`,
  );
  for (const file of planFiles) io.stdout(`- ${file.path}\n`);
  io.stdout("Findings included:\n");
  for (const finding of scanned.document.findings)
    io.stdout(`- ${finding.id} (${finding.severity}): ${finding.title}\n`);
  io.stdout(`Estimated input tokens: about ${tokenEstimate}\n`);
  const outputRoot = resolve(
    cwd,
    resolved.out ?? config.outputDir ?? "readyrepo-out",
  );
  const planOut = resolve(outputRoot, scanned.target.name, "work-plan");
  if (resolved.via === "agent") {
    const destination = resolve(planOut, "AGENT_PROMPT.md");
    if (resolved.dryRun) {
      io.stdout(`Prompt destination: ${destination}\n`);
      return 0;
    }
    await mkdir(resolve(destination, ".."), { recursive: true });
    await writeFile(destination, `${prompt}\n`);
    io.stdout(
      renderCompletion(
        "Agent prompt written:",
        [destination],
        "give this prompt to a coding agent with repository access. It must generate the finished plan.",
      ),
    );
    return 0;
  }
  if (resolved.dryRun) return 0;
  const providerName = resolved.provider;
  const model = resolved.model;
  if (!providerName || !model) throw new Error("API delivery is incomplete.");
  const provider = dependencies.createProvider(providerName, model);
  if (!resolved.yes) {
    if (!io.confirm) {
      io.stderr(
        "This session is non-interactive; rerun with --yes to send these files.\n",
      );
      return 2;
    }
    if (
      !(await io.confirm(
        `Send ${planFiles.length} files and ${scanned.document.findings.length} findings (about ${tokenEstimate} tokens) to ${providerName}? [y/N] `,
      ))
    ) {
      io.stdout("Cancelled; no files were sent.\n");
      return 0;
    }
  }

  try {
    const metadata = {
      repo: scanned.document.repo.name,
      commit: scanned.document.repo.commit,
      provider: providerName,
      model,
    };
    if (style === "engineering") {
      const result = await generateEngineeringPlan(
        provider,
        planFiles,
        planFindings,
        planCommands,
      );
      const validated = await verifyEngineeringPlan(
        redactModelOutput(result.output),
        scanned.context,
        planFindings,
        planCommands,
        planFiles,
      );
      const plan = renderEngineeringPlan(
        validated.plan,
        metadata,
        planFindings,
      );
      const record = [
        "# Work plan generation record",
        "",
        "- Style: engineering",
        `- Input: ${provenance}`,
        `- Provider: ${providerName}`,
        `- Model: ${model}`,
        `- Commit: ${metadata.commit}`,
        `- Input tokens: ${result.usage.inputTokens ?? tokenEstimate}`,
        `- Output tokens: ${result.usage.outputTokens ?? 0}`,
        `- Provider warnings: ${result.warnings.length}`,
        ...(result.warnings.length
          ? result.warnings.map(
              ({ type, message }) => `  - ${type}: ${message}`,
            )
          : ["- No provider warnings"]),
        `- Files sent: ${planFiles.map(({ path }) => `\`${path}\``).join(", ") || "none"}`,
        `- Evidence claims dropped: ${validated.evidenceDropped.length}`,
        ...validated.evidenceDropped.map(
          ({ claim, reason }) => `  - ${claim}: ${reason}`,
        ),
        `- Unsupported plan tasks or commands dropped: ${validated.dropped.length}`,
        ...validated.dropped.map(
          ({ claim, reason }) => `  - ${claim}: ${reason}`,
        ),
      ].join("\n");
      await mkdir(planOut, { recursive: true });
      await writeFile(
        resolve(planOut, "work-plan.md"),
        `${plan}\n\n${provenance}\n`,
      );
      await writeFile(
        resolve(planOut, "WORK_PLAN_GENERATED.md"),
        `${record}\n`,
      );
      io.stdout(
        renderCompletion(
          "Work plan written:",
          [
            resolve(planOut, "work-plan.md"),
            resolve(planOut, "WORK_PLAN_GENERATED.md"),
          ],
          `open ${resolve(planOut, "work-plan.md")} and review the tasks and generation record.`,
        ),
      );
      return 0;
    }
    const result = await generateWorkPlan(
      provider,
      planFiles,
      planFindings,
      planCommands,
    );
    const verified = await verifyCitations(
      redactModelOutput(toVerifiableWorkPlan(result.output)),
      scanned.context,
      scanned.document.findings.map(({ id }) => id),
    );
    const parsed = verifiedWorkPlanSchema.safeParse(verified.value);
    if (!parsed.success) {
      io.stderr(
        "Generated work plan did not pass evidence validation; no files were written.\n",
      );
      return 2;
    }
    const validFindingIds = new Set(
      scanned.document.findings.map(({ id }) => id),
    );
    const invalidFindingId = Object.values(parsed.data.phases)
      .flat()
      .flatMap((task) => task.findingIds)
      .find((id) => !validFindingIds.has(id));
    if (invalidFindingId) {
      io.stderr(
        `Generated work plan refers to unknown finding ${invalidFindingId}; no files were written.\n`,
      );
      return 2;
    }
    const assessmentValidated = validateWorkPlanAssessments(
      parsed.data,
      planFindings,
    );
    await mkdir(planOut, { recursive: true });
    const plan = renderWorkPlan(
      assessmentValidated.plan,
      {
        repo: scanned.document.repo.name,
        commit: scanned.document.repo.commit,
        provider: providerName,
        model,
      },
      planFindings,
    );
    await writeFile(resolve(planOut, "work-plan.md"), `${plan}\n`);
    await writeFile(
      resolve(planOut, "WORK_PLAN_GENERATED.md"),
      `${[
        "# Work plan generation record",
        "",
        "- Style: roadmap",
        `- Input: ${provenance}`,
        `- Provider: ${providerName}`,
        `- Model: ${model}`,
        `- Commit: ${scanned.document.repo.commit}`,
        `- Input tokens: ${result.usage.inputTokens ?? tokenEstimate}`,
        `- Output tokens: ${result.usage.outputTokens ?? 0}`,
        `- Provider warnings: ${result.warnings.length}`,
        ...(result.warnings.length
          ? result.warnings.map(
              ({ type, message }) => `  - ${type}: ${message}`,
            )
          : ["- No provider warnings"]),
        `- Files sent: ${planFiles.map(({ path }) => `\`${path}\``).join(", ") || "none"}`,
        `- Evidence claims dropped: ${verified.dropped.length}`,
        ...verified.dropped.map(
          ({ claim, reason }) => `  - ${claim}: ${reason}`,
        ),
        `- Unsupported plan tasks dropped: ${assessmentValidated.dropped.length}`,
        ...assessmentValidated.dropped.map(
          ({ claim, reason }) => `  - ${claim}: ${reason}`,
        ),
      ].join("\n")}\n`,
    );
    io.stdout(
      renderCompletion(
        "Work plan written:",
        [
          resolve(planOut, "work-plan.md"),
          resolve(planOut, "WORK_PLAN_GENERATED.md"),
        ],
        `open ${resolve(planOut, "work-plan.md")} and review the tasks and generation record.`,
      ),
    );
    return 0;
  } catch (error) {
    io.stderr(
      `Provider request or work plan validation failed for ${providerName}: ${safeErrorDetail(error)}. No files were written.\n`,
    );
    return 2;
  }
}

async function writeGeneration(
  target: string,
  out: string,
  folder: string,
  generated: Map<string, string>,
  manifest: string,
  options: AgentOptions | DocsOptions,
  io: CliIO,
  manifestOut = out,
): Promise<number> {
  const destination = resolve(out, folder);
  const existing = new Map<string, string | null>();
  if (options.write) {
    for (const path of generated.keys()) {
      try {
        existing.set(path, await readFile(resolve(target, path), "utf8"));
      } catch (error) {
        if (
          !(
            error &&
            typeof error === "object" &&
            "code" in error &&
            error.code === "ENOENT"
          )
        )
          throw error;
        existing.set(path, null);
      }
    }
    const conflicts = [...existing].filter(([, content]) => content !== null);
    if (conflicts.length && !options.force) {
      io.stderr(
        `Refusing to overwrite existing files: ${conflicts.map(([path]) => path).join(", ")}. Use --force to replace them.\n`,
      );
      return 2;
    }
  }
  await mkdir(destination, { recursive: true });
  for (const [path, content] of generated) {
    const outputPath = resolve(destination, path);
    await mkdir(resolve(outputPath, ".."), { recursive: true });
    await writeFile(outputPath, content);
    if (options.write) {
      const targetPath = resolve(target, path);
      await mkdir(resolve(targetPath, ".."), { recursive: true });
      io.stdout(textDiff(path, existing.get(path) ?? null, content));
      await writeFile(targetPath, content);
    }
  }
  await writeFile(resolve(manifestOut, "GENERATED.md"), manifest);
  if (folder === "docs/onboarding") {
    await rm(resolve(destination, "FIRST_WEEK.md"), { force: true });
  }
  return 0;
}

const providerNames = ["openai", "anthropic", "xai"] as const;

function isProviderName(value: string): value is ProviderName {
  return (providerNames as readonly string[]).includes(value);
}

async function asked(io: CliIO, question: string): Promise<string | undefined> {
  if (!io.ask) return undefined;
  return (await io.ask(question)).trim();
}

function selectionFromPack(
  files: { path: string; content: string }[],
  truncatedPaths: string[],
  graph: RepositoryGraph,
): DocumentationSelection {
  const categories: DocumentationSelection["categories"] = {
    docs: 0,
    manifest: 0,
    config: 0,
    source: 0,
    test: 0,
    other: 0,
  };
  for (const file of files) {
    const category =
      graph.files.find((item) => item.path === file.path)?.category ?? "other";
    categories[category] += 1;
  }
  return { files, categories, truncatedPaths };
}

async function resolveDeliveryRequest(
  options: DeliveryOptions,
  io: CliIO,
): Promise<DeliveryOptions | number> {
  let via = options.via;
  if (!via) {
    const answer = (
      await asked(io, "Deliver via api or agent? ")
    )?.toLowerCase();
    if (answer === "api" || answer === "agent") via = answer;
  }
  if (via !== "api" && via !== "agent") {
    io.stderr(
      "Choose delivery with --via api or --via agent. No files were written.\n",
    );
    return 2;
  }
  if (via === "agent") {
    const generation = options as DocsOptions;
    if (
      options.provider ||
      options.model ||
      options.yes ||
      generation.write ||
      generation.force ||
      generation.decisions
    )
      throw new Error(
        "Provider, confirmation, write, force, and decisions options are not supported with --via agent.",
      );
    return { ...options, via };
  }
  let provider = options.provider;
  if (!provider) {
    const answer = await asked(io, "Provider (openai, anthropic, xai): ");
    if (answer && isProviderName(answer)) provider = answer;
  }
  if (!provider) {
    io.stderr("--provider is required.\n");
    return 2;
  }
  let model = options.model?.trim();
  if (!model) model = await asked(io, "Model ID: ");
  if (!model) {
    io.stderr("--model is required.\n");
    return 2;
  }
  const key = providerKeys[provider];
  if (!options.dryRun && !process.env[key]) {
    io.stderr(`Missing ${key}.\n`);
    return 2;
  }
  return { ...options, via, provider, model };
}

async function runAgentPrompt(
  targetPath: string,
  options: DocsOptions,
  io: CliIO,
  cwd: string,
): Promise<number> {
  const config = await readConfig(cwd);
  const target = resolve(cwd, targetPath);
  if (!(await stat(target)).isDirectory())
    throw new Error("The target must be a directory.");
  const context = createRepoContext(target);
  const scanned = await scanTarget(
    { name: target.split(/[\\/]/).at(-1) ?? "repository", path: target },
    config,
  );
  const selected = await selectSendableFiles(
    context,
    config.sendAllowlist,
    credentialFindingPaths(
      scanned.document.findings,
      await context.listFiles(),
    ),
  );
  const graph = buildRepositoryGraph(selected.files);
  const pack = selectReadingPack(selected.files, graph);
  const out = resolve(
    cwd,
    options.out ?? config.outputDir ?? "readyrepo-out",
    target.split(/[\\/]/).at(-1) ?? "repository",
  );
  const destination = resolve(out, "docs/onboarding/AGENT_PROMPT.md");
  if (options.dryRun) {
    io.stdout("Reading order:\n");
    for (const file of pack.files) io.stdout(`- ${file.role}: ${file.path}\n`);
    if (pack.missingSpec) io.stdout("No primary spec was found.\n");
    if (pack.missingRuntime)
      io.stdout("No credible runtime entry was found.\n");
    io.stdout(`Prompt destination: ${destination}\n`);
    return 0;
  }
  await mkdir(resolve(destination, ".."), { recursive: true });
  const prompt = renderAgentPrompt({
    repositoryPath: target,
    pack,
    findings: scanned.document.findings,
  });
  await writeFile(destination, prompt);
  io.stdout(
    renderCompletion(
      "Agent prompt written:",
      [destination],
      "give this prompt to a coding agent with repository access. It must generate ONBOARDING.md and ARCHITECTURE.md.",
    ),
  );
  return 0;
}

async function runAgentAdditionsPrompt(
  targetPath: string,
  options: DeliveryOptions,
  io: CliIO,
  cwd: string,
): Promise<number> {
  const config = await readConfig(cwd);
  const target = resolve(cwd, targetPath);
  if (!(await stat(target)).isDirectory())
    throw new Error("The target must be a directory.");
  const context = createRepoContext(target);
  const scanned = await scanTarget(
    { name: target.split(/[\\/]/).at(-1) ?? "repository", path: target },
    config,
  );
  const files = await context.listFiles();
  const selected = await selectSendableFiles(
    context,
    config.sendAllowlist,
    credentialFindingPaths(scanned.document.findings, files),
  );
  const date = new Date().toISOString().slice(0, 10);
  const baseAgents = await generateAgentFiles(context, { version, date });
  const buildPrompt = (inputFiles: typeof selected.files) =>
    renderAgentAdditionsPrompt(
      scanned.document.repo.name,
      scanned.document.findings,
      baseAgents,
      inputFiles,
      files,
    );
  const inputFiles = selectContextFiles(
    selected.files,
    scanned.document.findings,
    buildPrompt,
    20_000,
  );
  const prompt = buildPrompt(inputFiles);
  const outputRoot = resolve(
    cwd,
    options.out ?? config.outputDir ?? "readyrepo-out",
  );
  const out = resolve(outputRoot, target.split(/[\\/]/).at(-1) ?? "repository");
  const destination = resolve(out, "agents/AGENT_PROMPT.md");
  io.stdout(`Files included in agent prompt (${inputFiles.length}):\n`);
  for (const file of inputFiles) io.stdout(`- ${file.path}\n`);
  io.stdout(`Prompt size: ${prompt.length.toLocaleString()} characters\n`);
  if (options.dryRun) {
    io.stdout(`Prompt destination: ${destination}\n`);
    return 0;
  }
  await mkdir(resolve(destination, ".."), { recursive: true });
  await writeFile(destination, prompt);
  io.stdout(
    renderCompletion(
      "Agent prompt written:",
      [destination],
      "give this prompt to a coding agent with repository access. It must generate the finished agent files.",
    ),
  );
  return 0;
}

async function runDocs(
  targetPath: string,
  options: DocsOptions,
  io: CliIO,
  cwd: string,
  dependencies: CliDependencies,
): Promise<number> {
  if (options.force && !options.write)
    throw new Error("--force requires --write.");
  const resolved = await resolveDeliveryRequest(options, io);
  if (typeof resolved === "number") return resolved;
  if (resolved.via === "agent")
    return runAgentPrompt(targetPath, resolved, io, cwd);
  return runLlmGeneration("docs", targetPath, resolved, io, cwd, dependencies);
}

async function runLlmGeneration(
  kind: "agents" | "docs",
  targetPath: string,
  options: AgentOptions | DocsOptions,
  io: CliIO,
  cwd: string,
  dependencies: CliDependencies,
): Promise<number> {
  if (options.force && !options.write)
    throw new Error("--force requires --write.");
  if (!options.provider) throw new Error("--provider is required.");
  if (!options.model?.trim()) throw new Error("--model is required.");
  const config = await readConfig(cwd);
  const target = resolve(cwd, targetPath);
  if (!(await stat(target)).isDirectory())
    throw new Error("The target must be a directory.");
  const context = createRepoContext(target);
  const scanned = await scanTarget(
    { name: target.split(/[\\/]/).at(-1) ?? "repository", path: target },
    config,
  );
  const files = await context.listFiles();
  const selected = await selectSendableFiles(
    context,
    config.sendAllowlist,
    credentialFindingPaths(scanned.document.findings, files),
  );
  const date = new Date().toISOString().slice(0, 10);
  const baseAgents = await generateAgentFiles(context, { version, date });
  const includeDecisions = Boolean((options as DocsOptions).decisions);
  const repositoryGraph =
    kind === "docs" ? buildRepositoryGraph(selected.files) : undefined;
  const buildPrompt = (inputFiles: typeof selected.files): string => {
    if (kind === "agents")
      return buildAgentAdditionsPrompt(
        inputFiles,
        baseAgents,
        scanned.document.findings,
      );
    if (!repositoryGraph)
      throw new Error("The documentation graph could not be constructed.");
    return buildOnboardingPrompt(
      inputFiles,
      scanned.document.findings,
      includeDecisions,
      repositoryGraph,
    );
  };
  const readingPack = repositoryGraph
    ? selectReadingPack(selected.files, repositoryGraph)
    : undefined;
  const fittedPack =
    readingPack && repositoryGraph
      ? fitReadingPack(
          readingPack,
          scanned.document.findings,
          includeDecisions,
          repositoryGraph,
        )
      : undefined;
  const documentationSelection =
    fittedPack && repositoryGraph
      ? selectionFromPack(
          fittedPack.files,
          fittedPack.truncatedPaths,
          repositoryGraph,
        )
      : undefined;
  const inputFiles = documentationSelection
    ? documentationSelection.files
    : selectContextFiles(
        selected.files,
        scanned.document.findings,
        buildPrompt,
      );
  const prompt = buildPrompt(inputFiles);
  const tokenEstimate = Math.ceil(prompt.length / 4);
  io.stdout(`Files included in provider input (${inputFiles.length}):\n`);
  if (readingPack && fittedPack) {
    for (const file of readingPack.files) {
      const state = fittedPack.truncatedPaths.includes(file.path)
        ? "truncated"
        : "complete";
      io.stdout(`- ${file.role}: ${file.path} (${state})\n`);
    }
    if (readingPack.missingSpec) io.stdout("No primary spec was found.\n");
    if (readingPack.missingRuntime)
      io.stdout("No credible runtime entry was found.\n");
  } else {
    for (const file of inputFiles) io.stdout(`- ${file.path}\n`);
  }
  io.stdout(
    `Prompt size: ${prompt.length.toLocaleString()} / ${maxGenerationPromptChars.toLocaleString()} characters\n`,
  );
  io.stdout(`Estimated input tokens: about ${tokenEstimate}\n`);
  if (options.dryRun) return 0;

  const provider = dependencies.createProvider(options.provider, options.model);
  if (!options.yes) {
    if (!io.confirm) {
      io.stderr(
        "This session is non-interactive; rerun with --yes to send these files.\n",
      );
      return 2;
    }
    if (
      !(await io.confirm(
        `Send ${inputFiles.length} files (about ${tokenEstimate} tokens) to ${options.provider}? [y/N] `,
      ))
    ) {
      io.stdout("Cancelled; no files were sent.\n");
      return 0;
    }
  }

  let generated: Map<string, string>;
  let tokens = { inputTokens: tokenEstimate, outputTokens: 0 };
  let providerWarnings: Array<{ type: string; message: string }> = [];
  let dropped: Awaited<ReturnType<typeof verifyCitations>>["dropped"] = [];
  try {
    if (kind === "agents") {
      const result = await generateAgentAdditions(
        provider,
        inputFiles,
        baseAgents,
        scanned.document.findings,
      );
      providerWarnings = result.warnings;
      const verified = await verifyCitations(
        omitMissingCitationLines(redactModelOutput(result.output)),
        context,
        scanned.document.findings.map(({ id }) => id),
      );
      dropped = verified.dropped;
      const validated = agentAdditionSchema.safeParse(verified.value);
      if (!validated.success) {
        io.stderr(
          "Generated agent content did not pass citation verification; no files were written.\n",
        );
        return 2;
      }
      generated = renderAgentAdditions(baseAgents, {
        ...validated.data,
        version,
        date,
      });
      tokens = {
        inputTokens: result.usage.inputTokens ?? tokenEstimate,
        outputTokens: result.usage.outputTokens ?? 0,
      };
    } else {
      if (!repositoryGraph || !documentationSelection)
        throw new Error("The documentation context could not be constructed.");
      const result = await generateOnboardingContent(
        provider,
        inputFiles,
        scanned.document.findings,
        Boolean((options as DocsOptions).decisions),
        repositoryGraph,
      );
      providerWarnings = result.warnings;
      const safeOutput = redactModelOutput(result.output);
      if (!(options as DocsOptions).decisions) safeOutput.decisions = [];
      const normalizedOutput = omitMissingCitationLines(safeOutput);
      const verified = await verifyCitations(
        normalizedOutput,
        context,
        scanned.document.findings.map(({ id }) => id),
        { allowComponentDirectories: true },
      );
      dropped = verified.dropped;
      const validated = onboardingSchema.safeParse(verified.value);
      if (!validated.success) {
        io.stderr(
          "Generated onboarding content did not pass citation verification; no files were written.\n",
        );
        return 2;
      }
      if (
        (options as DocsOptions).decisions &&
        validated.data.decisions.length < 3
      ) {
        io.stderr(
          "Fewer than three verified decision records were returned; no files were written.\n",
        );
        return 2;
      }
      const firstTasks = filterSupportedFirstTasks(
        validated.data.firstTasks,
        scanned.document.findings,
      );
      dropped = [...dropped, ...firstTasks.dropped];
      generated = renderOnboardingDocs(
        { ...validated.data, firstTasks: firstTasks.tasks },
        (await discoverCommands(context)).filter(
          (item) =>
            ["setup", "test", "lint", "format", "typecheck", "build"].includes(
              item.purpose,
            ) && item.provenance === "documented",
        ),
        repositoryGraph,
        documentationSelection,
        {
          version,
          date,
          provider: options.provider,
          model: options.model,
          inputTokens: result.usage.inputTokens ?? tokenEstimate,
          outputTokens: result.usage.outputTokens ?? 0,
          files: inputFiles.map(({ path }) => path),
          dropped,
          warnings: providerWarnings,
        },
        scanned.document.findings,
      );
      tokens = {
        inputTokens: result.usage.inputTokens ?? tokenEstimate,
        outputTokens: result.usage.outputTokens ?? 0,
      };
    }
  } catch (error) {
    io.stderr(
      `Provider request or structured output failed for ${options.provider}: ${safeErrorDetail(error)}. No generated files were written.\n`,
    );
    return 2;
  }

  const manifest = renderGenerationRecord({
    version,
    date,
    provider: options.provider,
    model: options.model,
    ...tokens,
    files: inputFiles.map(({ path }) => path),
    dropped,
    warnings: providerWarnings,
  });
  generated.delete("GENERATED.md");
  const outputRoot = resolve(
    cwd,
    options.out ?? config.outputDir ?? "readyrepo-out",
  );
  const out = resolve(outputRoot, target.split(/[\\/]/).at(-1) ?? "repository");
  const written = await writeGeneration(
    target,
    out,
    kind === "agents" ? "agents" : "docs/onboarding",
    generated,
    manifest,
    options,
    io,
    kind === "agents" ? resolve(out, "agents") : undefined,
  );
  if (written !== 0) return written;
  const folder =
    kind === "agents"
      ? resolve(out, "agents")
      : resolve(out, "docs/onboarding");
  const record =
    kind === "agents"
      ? resolve(folder, "GENERATED.md")
      : resolve(out, "GENERATED.md");
  const primary = resolve(
    folder,
    kind === "agents" ? "AGENTS.md" : "ONBOARDING.md",
  );
  io.stdout(
    renderCompletion(
      `readyrepo ${kind} wrote:`,
      [
        ...[...generated.keys()].map((path) => resolve(folder, path)),
        record,
        ...(options.write
          ? [...generated.keys()].map((path) => resolve(target, path))
          : []),
      ],
      `open ${primary} and review the drafts and generation record before adopting them.`,
    ),
  );
  return 0;
}

async function runAgents(
  targetPath: string,
  options: AgentOptions,
  io: CliIO,
  cwd: string,
  dependencies: CliDependencies,
): Promise<number> {
  if (options.llm !== false) {
    const resolved = await resolveDeliveryRequest(options, io);
    if (typeof resolved === "number") return resolved;
    if (resolved.via === "agent")
      return runAgentAdditionsPrompt(targetPath, resolved, io, cwd);
    return runLlmGeneration(
      "agents",
      targetPath,
      { ...options, ...resolved },
      io,
      cwd,
      dependencies,
    );
  }
  if (
    options.provider ||
    options.model ||
    options.dryRun ||
    options.yes ||
    options.via
  )
    throw new Error("Provider options cannot be combined with --no-llm.");
  if (options.force && !options.write)
    throw new Error("--force requires --write.");
  const config = await readConfig(cwd);
  const target = resolve(cwd, targetPath);
  if (!(await stat(target)).isDirectory())
    throw new Error("The target must be a directory.");
  const generated = await generateAgentFiles(createRepoContext(target), {
    version,
    date: new Date().toISOString().slice(0, 10),
  });
  const outputRoot = resolve(
    cwd,
    options.out ?? config.outputDir ?? "readyrepo-out",
  );
  const repositoryOut = resolve(
    outputRoot,
    target.split(/[\\/]/).at(-1) ?? "repository",
  );
  const agentOut = resolve(repositoryOut, "agents");
  await mkdir(agentOut, { recursive: true });
  for (const [path, content] of generated)
    await writeFile(resolve(agentOut, path), content);
  if (options.write) {
    const existing = new Map<string, string | null>();
    for (const path of generated.keys()) {
      try {
        existing.set(path, await readFile(resolve(target, path), "utf8"));
      } catch (error) {
        if (
          !(
            error &&
            typeof error === "object" &&
            "code" in error &&
            error.code === "ENOENT"
          )
        )
          throw error;
        existing.set(path, null);
      }
    }
    const conflicts = [...existing].filter(([, content]) => content !== null);
    if (conflicts.length && !options.force) {
      io.stderr(
        `Refusing to overwrite existing files: ${conflicts.map(([path]) => path).join(", ")}. Use --force to replace them.\n`,
      );
      return 2;
    }
    for (const [path, content] of generated) {
      const file = resolve(target, path);
      await mkdir(resolve(file, ".."), { recursive: true });
      io.stdout(textDiff(path, existing.get(path) ?? null, content));
      await writeFile(file, content);
    }
  }
  io.stdout(
    renderCompletion(
      "Agent drafts written:",
      [
        ...[...generated.keys()].map((path) => resolve(agentOut, path)),
        ...(options.write
          ? [...generated.keys()].map((path) => resolve(target, path))
          : []),
      ],
      `review ${resolve(agentOut, "AGENTS.md")} and ${resolve(agentOut, "CLAUDE.md")} before adopting them in the repository.`,
    ),
  );
  return 0;
}

// SPEC-AMBIGUITY: `explain` reads <out>/findings.json because SPEC does not define a separate input option.
async function runExplain(
  id: string,
  out: string,
  io: CliIO,
  cwd: string,
): Promise<number> {
  try {
    const parsed = findingsSchema.parse(
      JSON.parse(await readFile(resolve(cwd, out, "findings.json"), "utf8")),
    );
    const finding = parsed.findings.find((candidate) => candidate.id === id);
    if (!finding) {
      io.stderr(`Finding '${id}' was not found in the output directory.\n`);
      return 2;
    }
    const lines = [finding.title, finding.observation];
    if (finding.assessment) {
      lines.push(
        `Assessment: ${finding.assessment.verdict}`,
        `Assessment reason: ${finding.assessment.reason}`,
      );
      for (const item of finding.assessment.evidence)
        lines.push(`Assessment evidence: ${JSON.stringify(item)}`);
    }
    lines.push("Evidence:");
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

export async function runCli(
  args: string[],
  io: CliIO,
  cwd = process.cwd(),
  dependencies = defaultCliDependencies,
): Promise<number> {
  let result = 0;
  const program = new Command()
    .name("readyrepo")
    .description("Evidence-based AI coding readiness reports")
    .version(version)
    .exitOverride();
  program.configureOutput({ writeOut: io.stdout, writeErr: io.stderr });
  program
    .command("scan")
    .description("Scan repositories and write evidence-based readiness reports")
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
    .addHelpText(
      "after",
      [
        "\nExamples:",
        "  readyrepo scan ./service --format json,md,verification",
        "  readyrepo scan --targets targets.yaml --out ./readyrepo-out",
        "",
        "JSON example (targets.json):",
        "{",
        '  "company": "acme",',
        '  "targets": [',
        "    {",
        '      "name": "api",',
        '      "path": "../repos/acme-api",',
        '      "role": "api",',
        '      "commit": "0123456789abcdef0123456789abcdef01234567"',
        "    },",
        "    {",
        '      "name": "web",',
        '      "path": "../repos/acme-web",',
        '      "role": "web"',
        "    }",
        "  ]",
        "}",
        "",
        "YAML example (targets.yml):",
        "company: acme",
        "targets:",
        "  - name: api",
        "    path: ../repos/acme-api",
        "    role: api",
        "    commit: 0123456789abcdef0123456789abcdef01234567",
        "  - name: web",
        "    path: ../repos/acme-web",
        "    role: web",
        "",
        "Path behavior:",
        "Use .json for JSON; other extensions are parsed as YAML.",
        "Target paths are resolved relative to the directory containing the targets file.",
        "The commit value is illustrative; replace it with the target repository's HEAD commit at scan time.",
        "The scanner compares the supplied commit exactly.",
        "",
      ].join("\n"),
    )
    .action(async (paths: string[], options: ScanOptions) => {
      try {
        result = await runScan(paths ?? [], options, io, cwd);
      } catch (error) {
        io.stderr(
          `${error instanceof Error ? error.message : "Scan failed."}\n`,
        );
        result = error instanceof RepositoryReadError ? 3 : 2;
      }
    });
  program
    .command("explain")
    .description("Show a finding and its evidence from a scan report")
    .argument("<id>", "finding ID")
    .requiredOption("--out <directory>", "scan output directory")
    .addHelpText(
      "after",
      "\nExample:\n  readyrepo explain AIR-H1 --out ./readyrepo-out/service/scan-output\n",
    )
    .action(async (id: string, options: { out: string }) => {
      result = await runExplain(id, options.out, io, cwd);
    });
  program
    .command("plan")
    .description("Generate an engineering task plan or a consulting roadmap")
    .argument("<target>", "repository path")
    .addOption(
      new Option("--style <style>", "plan structure")
        .choices(["engineering", "roadmap"])
        .default("engineering"),
    )
    .option(
      "--from <report>",
      "use a matching clean scan's findings.json or scan-output directory without rescanning",
    )
    .addOption(
      new Option(
        "--via <mode>",
        "deliver via provider API or coding-agent prompt",
      ).choices(["api", "agent"]),
    )
    .addOption(
      new Option("--provider <provider>", "LLM provider").choices([
        "openai",
        "anthropic",
        "xai",
      ]),
    )
    .option("--model <id>", "provider model ID")
    .option("--dry-run", "list files and estimate tokens without sending")
    .option("--yes", "send without interactive confirmation")
    .option("--out <directory>", "output directory")
    .addHelpText(
      "after",
      "\nExamples:\n  readyrepo plan ./service --via api --provider openai --model <model-id> --dry-run\n  readyrepo plan ./service --via agent\n  readyrepo plan ./service --from /tmp/reports/service/scan-output --via agent\n  readyrepo plan ./service --style roadmap --via agent\n",
    )
    .action(async (target: string, options: PlanOptions) => {
      try {
        result = await runPlan(target, options, io, cwd, dependencies);
      } catch (error) {
        io.stderr(
          `${error instanceof Error ? error.message : "Work plan generation failed."}\n`,
        );
        result = error instanceof RepositoryReadError ? 3 : 2;
      }
    });
  program
    .command("agents")
    .description("Create deterministic or provider-assisted agent files")
    .argument("<target>", "repository path")
    .option(
      "--no-llm",
      "generate deterministic starter files without a provider",
    )
    .addOption(
      new Option("--provider <provider>", "LLM provider").choices([
        "openai",
        "anthropic",
        "xai",
      ]),
    )
    .addOption(
      new Option(
        "--via <mode>",
        "deliver via provider API or coding-agent prompt",
      ).choices(["api", "agent"]),
    )
    .option("--model <id>", "provider model ID")
    .option(
      "--dry-run",
      "show selected files and bounded prompt size without sending",
    )
    .option("--yes", "send without interactive confirmation")
    .option("--out <directory>", "output directory")
    .option("--write", "copy generated files into the target")
    .option("--force", "overwrite existing target files (requires --write)")
    .addHelpText(
      "after",
      "\nExamples:\n  readyrepo agents ./service --via api --provider openai --model <model-id> --out ./readyrepo-out\n  readyrepo agents ./service --via agent --out ./readyrepo-out\n  readyrepo agents ./service --no-llm --out ./readyrepo-out\n",
    )
    .action(async (target: string, options: AgentOptions) => {
      try {
        result = await runAgents(target, options, io, cwd, dependencies);
      } catch (error) {
        io.stderr(
          `${error instanceof Error ? error.message : "Agent generation failed."}\n`,
        );
        result = 2;
      }
    });
  program
    .command("docs")
    .description("Prepare onboarding docs through a provider or coding agent")
    .argument("<target>", "repository path")
    .addOption(
      new Option(
        "--via <mode>",
        "deliver via provider API or coding-agent prompt",
      ).choices(["api", "agent"]),
    )
    .addOption(
      new Option("--provider <provider>", "LLM provider").choices([
        "openai",
        "anthropic",
        "xai",
      ]),
    )
    .option("--model <id>", "provider model ID")
    .option(
      "--dry-run",
      "show selected files and bounded prompt size without sending",
    )
    .option("--yes", "send without interactive confirmation")
    .option("--decisions", "include inferred decision records")
    .option("--out <directory>", "output directory")
    .option("--write", "copy generated files into the target")
    .option("--force", "overwrite existing target files (requires --write)")
    .addHelpText(
      "after",
      "\nExamples:\n  readyrepo docs ./service --via api --provider openai --model <model-id> --dry-run\n  readyrepo docs ./service --via agent --out ./readyrepo-out\n",
    )
    .action(async (target: string, options: DocsOptions) => {
      try {
        result = await runDocs(target, options, io, cwd, dependencies);
      } catch (error) {
        io.stderr(
          `${error instanceof Error ? error.message : "Docs generation failed."}\n`,
        );
        result = 2;
      }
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
  ...(process.stdin.isTTY
    ? {
        confirm: async (question: string) => {
          const prompt = createInterface({
            input: process.stdin,
            output: process.stdout,
          });
          try {
            return /^y(?:es)?$/i.test((await prompt.question(question)).trim());
          } finally {
            prompt.close();
          }
        },
        ask: async (question: string) => {
          const prompt = createInterface({
            input: process.stdin,
            output: process.stdout,
          });
          try {
            return (await prompt.question(question)).trim();
          } finally {
            prompt.close();
          }
        },
      }
    : {}),
};
export function isCliEntrypoint(
  modulePath: string,
  argumentPath: string | undefined,
): boolean {
  if (!argumentPath) return false;
  try {
    return realpathSync(modulePath) === realpathSync(argumentPath);
  } catch {
    return false;
  }
}

if (isCliEntrypoint(fileURLToPath(import.meta.url), process.argv[1])) {
  process.exitCode = await runCli(process.argv.slice(2), noopIO);
}
