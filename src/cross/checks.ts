import type { RepoContext } from "../facts/repoContext.js";
import { isActionableFinding } from "../findings/assessment.js";
import type {
  CrossRepoFinding,
  FindingsDocument,
  RepoEvidenceItem,
} from "../findings/schema.js";
import { redactLine } from "../security/redaction.js";

export interface CrossRepoInput {
  name: string;
  role?: string;
  context: RepoContext;
  document: FindingsDocument;
}

interface Draft {
  check: string;
  title: string;
  observation: string;
  severity: "High" | "Medium" | "Low";
  repos: string[];
  evidence: RepoEvidenceItem[];
  reproduce: string;
  remediation: string;
  days: { low: number; high: number };
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'"'\u0022'`)}'`;
}

async function evidenceQuery(
  entry: CrossRepoInput,
  filePattern: RegExp,
  query: RegExp,
  commandForFiles: string | ((files: string[]) => string),
): Promise<RepoEvidenceItem> {
  const files = (await entry.context.listFiles()).filter((path) =>
    filePattern.test(path),
  );
  const results: string[] = [];
  for (const file of files) {
    const text = await entry.context.readText(file);
    if (text === null) continue;
    text.split(/\r?\n/).forEach((line, index) => {
      query.lastIndex = 0;
      if (query.test(line))
        results.push(`${file}:${index + 1}:${redactLine(line)}`);
    });
  }
  const result = results.join("\n").slice(0, 300);
  const command =
    typeof commandForFiles === "string"
      ? commandForFiles
      : commandForFiles(files);
  return results.length
    ? { kind: "command", command, result, repo: entry.name }
    : { kind: "absence", command, result: "(no output)", repo: entry.name };
}

async function rootFileEvidence(
  entry: CrossRepoInput,
  candidates: string[],
): Promise<RepoEvidenceItem> {
  const files = await entry.context.listFiles();
  const path = candidates.find((candidate) => files.includes(candidate));
  if (path) {
    const text = await entry.context.readText(path);
    if (text) return { kind: "file", path, line: 1, repo: entry.name };
    return {
      kind: "command",
      command: `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$'`,
      result: path,
      repo: entry.name,
    };
  }
  const alternatives = candidates
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  return evidenceQuery(
    entry,
    /./,
    new RegExp(`^(?:${alternatives})$`),
    `rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:${alternatives})$'`,
  ).then((item) =>
    item.kind === "command"
      ? {
          kind: "absence",
          command: item.command,
          result: "(no output)",
          repo: entry.name,
        }
      : item,
  );
}

function hasCheck(entry: CrossRepoInput, ids: string[]): boolean | undefined {
  if (
    ids.some((id) =>
      entry.document.findings.some(
        (finding) =>
          finding.source.check === id && isActionableFinding(finding),
      ),
    )
  )
    return false;
  if (
    ids.some((id) =>
      entry.document.strengths.some((strength) => strength.source.check === id),
    )
  )
    return true;
  return undefined;
}

async function verificationEvidence(
  entry: CrossRepoInput,
  check: string,
): Promise<RepoEvidenceItem> {
  const queries: Record<string, { files: RegExp; pattern: string }> = {
    "SNS-01": {
      files: /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/,
      pattern:
        '"test"\\s*:|\\[tool\\.pytest\\]|(?:^|\\s)(?:pytest|vitest|jest)(?:\\s|$)',
    },
    "SNS-02": {
      files: /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/,
      pattern:
        '"lint"\\s*:|\\[tool\\.(?:ruff|flake8|pylint)\\]|(?:^|\\s)(?:ruff|eslint|biome)(?:\\s|$)',
    },
    "SNS-03": {
      files: /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/,
      pattern:
        '"typecheck"\\s*:|"type-check"\\s*:|\\[tool\\.(?:mypy|pyright)\\]|(?:^|\\s)(?:mypy|pyright|tsc)(?:\\s|$)',
    },
    "CI-02": {
      files: /^\.github\/workflows\/.*\.ya?ml$/,
      pattern: "test|pytest|vitest|jest",
    },
  };
  const spec = queries[check];
  if (!spec)
    return {
      kind: "scanner",
      text: `No ${check} result was available.`,
      repo: entry.name,
    };
  return evidenceQuery(
    entry,
    spec.files,
    new RegExp(spec.pattern, "i"),
    (files) =>
      files.length
        ? `rg -n -i --no-heading '${spec.pattern}' ${files.map(shellQuote).join(" ")}`
        : "rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:package\\.json|pyproject\\.toml|Makefile|justfile)$'",
  );
}

function toolchains(
  files: string[],
  texts: Map<string, string>,
): Array<{ language: string; value: string; path: string; line: number }> {
  const result: Array<{
    language: string;
    value: string;
    path: string;
    line: number;
  }> = [];
  const addFileValue = (language: string, path: string) => {
    if (!files.includes(path)) return;
    const text = texts.get(path) ?? "";
    const value = text.trim().split(/\r?\n/)[0]?.trim();
    if (value) result.push({ language, value, path, line: 1 });
  };
  addFileValue("Node", ".nvmrc");
  addFileValue("Node", ".node-version");
  addFileValue("Python", ".python-version");
  const packageJson = texts.get("package.json");
  if (packageJson) {
    try {
      const engines = (
        JSON.parse(packageJson) as { engines?: { node?: string } }
      ).engines;
      if (engines?.node) {
        const line =
          packageJson
            .split(/\r?\n/)
            .findIndex((text) => /"node"\s*:/.test(text)) + 1;
        result.push({
          language: "Node",
          value: engines.node,
          path: "package.json",
          line: Math.max(1, line),
        });
      }
    } catch {
      /* malformed manifests are left to scanner findings */
    }
  }
  const pyproject = texts.get("pyproject.toml");
  const requires = pyproject?.match(/^requires-python\s*=\s*["']([^"']+)["']/m);
  if (requires?.[1] && pyproject) {
    const line =
      pyproject
        .split(/\r?\n/)
        .findIndex((text) => /^requires-python\s*=/.test(text)) + 1;
    result.push({
      language: "Python",
      value: requires[1],
      path: "pyproject.toml",
      line: Math.max(1, line),
    });
  }
  return result;
}

export async function buildCrossRepoFindings(
  entries: CrossRepoInput[],
): Promise<CrossRepoFinding[]> {
  if (entries.length < 2) return [];
  const drafts: Draft[] = [];
  const instructionStates = await Promise.all(
    entries.map(async (entry) => {
      const files = await entry.context.listFiles();
      return {
        entry,
        path: ["AGENTS.md", "CLAUDE.md"].find((name) => files.includes(name)),
      };
    }),
  );
  if (
    instructionStates.some((item) => item.path) &&
    instructionStates.some((item) => !item.path)
  ) {
    const evidence = await Promise.all(
      instructionStates.map(({ entry, path }) =>
        path
          ? rootFileEvidence(entry, [path])
          : rootFileEvidence(entry, ["AGENTS.md", "CLAUDE.md"]),
      ),
    );
    drafts.push({
      check: "AIX-01",
      title: "Agent instructions are missing from some repositories",
      observation:
        "Some repositories have root agent instructions while others do not.",
      severity: "Medium",
      repos: instructionStates.map(({ entry }) => entry.name),
      evidence,
      reproduce:
        evidence[0]?.kind === "file"
          ? `sed -n '1p' '${evidence[0].path}'`
          : evidence[0]?.kind === "absence"
            ? evidence[0].command
            : "rg --no-messages --files",
      remediation:
        "Decide which shared instructions should be present across repositories.",
      days: { low: 1, high: 2 },
    });
  }

  const verificationIds = ["SNS-01", "SNS-02", "SNS-03", "CI-02"];
  const statusByCheck = verificationIds.map((check) => ({
    check,
    statuses: entries.map((entry) => hasCheck(entry, [check])),
  }));
  const inconsistent = statusByCheck.filter(
    ({ statuses }) =>
      new Set(statuses.filter((status) => status !== undefined)).size > 1,
  );
  if (inconsistent.length) {
    const evidence: RepoEvidenceItem[] = [];
    for (const { check } of inconsistent)
      for (const entry of entries)
        evidence.push(await verificationEvidence(entry, check));
    const missingCiTests = entries.some((entry) =>
      entry.document.findings.some(
        (finding) =>
          finding.source.check === "CI-02" && isActionableFinding(finding),
      ),
    );
    drafts.push({
      check: "AIX-02",
      title: "Verification setups differ across repositories",
      observation: `Repositories differ in their test, lint, type-check or CI test setup (${inconsistent.map(({ check }) => check).join(", ")}).`,
      severity: missingCiTests ? "Medium" : "Low",
      repos: entries.map((entry) => entry.name),
      evidence,
      reproduce:
        evidence[0]?.kind === "command" || evidence[0]?.kind === "absence"
          ? evidence[0].command
          : "rg --no-messages --files",
      remediation:
        "Agree on a minimum verification sequence for every repository.",
      days: missingCiTests ? { low: 1, high: 2 } : { low: 0, high: 1 },
    });
  }

  const shared = entries.filter((entry) =>
    ["lib", "shared", "contracts", "schema", "sdk"].includes(entry.role ?? ""),
  );
  const undocumented = [] as Array<{
    entry: CrossRepoInput;
    missing: string[];
  }>;
  for (const entry of shared) {
    const files = await entry.context.listFiles();
    const missing: string[] = [];
    if (!files.some((path) => /^README(?:\.[^/]+)?$/i.test(path)))
      missing.push("README.md");
    if (!files.some((path) => /^(?:AGENTS\.md|CLAUDE\.md)$/i.test(path)))
      missing.push("AGENTS.md", "CLAUDE.md");
    if (missing.length) undocumented.push({ entry, missing });
  }
  if (undocumented.length) {
    const evidence: RepoEvidenceItem[] = [];
    for (const { entry, missing } of undocumented) {
      for (const filename of missing)
        evidence.push(await rootFileEvidence(entry, [filename]));
    }
    drafts.push({
      check: "AIX-03",
      title: "A shared library is missing basic documentation",
      observation: `Shared or contract repositories lack a README or agent instructions: ${undocumented.map(({ entry, missing }) => `${entry.name} (${missing.join(", ")})`).join("; ")}.`,
      severity: "Medium",
      repos: undocumented.map(({ entry }) => entry.name),
      evidence,
      reproduce:
        evidence[0]?.kind === "absence"
          ? evidence[0].command
          : "rg --no-messages --files",
      remediation:
        "Add a short README and the repository-specific agent instructions that contributors need.",
      days: { low: 1, high: 2 },
    });
  }

  const mentionsGuide = await Promise.all(
    entries.map(async (entry) => {
      const files = (await entry.context.listFiles()).filter((path) =>
        /^(?:README[^/]*|AGENTS\.md|CLAUDE\.md|docs\/.*)$/i.test(path),
      );
      for (const file of files) {
        const text = await entry.context.readText(file);
        if (
          text &&
          entries.some((other) => {
            if (other.name === entry.name) return false;
            const escaped = other.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            return new RegExp(
              `(?:^|[^a-z0-9._-])${escaped}(?:$|[^a-z0-9._-])`,
              "i",
            ).test(text);
          })
        )
          return true;
      }
      return false;
    }),
  );
  if (!mentionsGuide.some(Boolean)) {
    const evidence = await Promise.all(
      entries.map((entry) => {
        const otherNames = entries
          .filter((other) => other.name !== entry.name)
          .map((other) => other.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        const queryText = `(?:^|[^a-z0-9._-])(?:${otherNames.join("|")})(?:$|[^a-z0-9._-])`;
        return evidenceQuery(
          entry,
          /^(?:README[^/]*|AGENTS\.md|CLAUDE\.md|docs\/.*)$/i,
          new RegExp(queryText, "i"),
          (files) =>
            files.length
              ? `rg -il '${queryText}' ${files.map(shellQuote).join(" ")}`
              : "rg --no-messages --files --hidden --no-ignore -g '!.git/**' | rg '^(?:README[^/]*|AGENTS\\.md|CLAUDE\\.md|docs/.*)$'",
        );
      }),
    );
    drafts.push({
      check: "AIX-04",
      title: "No repository guide explains how these repositories fit together",
      observation:
        "No README, agent instruction or docs page was found that names another repository in this set.",
      severity: "Low",
      repos: entries.map((entry) => entry.name),
      evidence,
      reproduce:
        evidence[0]?.kind === "absence"
          ? evidence[0].command
          : "rg -il '<other-repo-name>' README* AGENTS.md docs",
      remediation:
        "Add a short architecture note that names the related repositories and explains how they fit together.",
      days: { low: 0, high: 1 },
    });
  }

  const toolchainFacts: Array<{
    entry: CrossRepoInput;
    language: string;
    value: string;
    path: string;
    line: number;
  }> = [];
  for (const entry of entries) {
    const files = await entry.context.listFiles();
    const texts = new Map<string, string>();
    for (const path of files.filter((file) =>
      [
        ".nvmrc",
        ".node-version",
        ".python-version",
        "package.json",
        "pyproject.toml",
      ].includes(file),
    )) {
      const text = await entry.context.readText(path);
      if (text !== null) texts.set(path, text);
    }
    const perRepo = new Map<string, ReturnType<typeof toolchains>[number]>();
    for (const fact of toolchains(files, texts)) {
      const previous = perRepo.get(fact.language);
      const priority = (path: string) =>
        path === ".nvmrc" || path === ".python-version"
          ? 0
          : path === ".node-version"
            ? 1
            : 2;
      if (!previous || priority(fact.path) < priority(previous.path))
        perRepo.set(fact.language, fact);
    }
    toolchainFacts.push(
      ...[...perRepo.values()].map((fact) => ({ entry, ...fact })),
    );
  }
  const driftLanguages = [
    ...new Set(
      toolchainFacts
        .filter(
          (fact, _, all) =>
            new Set(
              all
                .filter((item) => item.language === fact.language)
                .map((item) => item.value),
            ).size > 1,
        )
        .map((fact) => fact.language),
    ),
  ];
  if (driftLanguages.length) {
    const facts = toolchainFacts.filter((fact) =>
      driftLanguages.includes(fact.language),
    );
    const evidence: RepoEvidenceItem[] = [];
    for (const fact of facts) {
      const text = await fact.entry.context.readText(fact.path);
      const excerpt = text?.split(/\r?\n/)[fact.line - 1];
      evidence.push({
        kind: "file",
        path: fact.path,
        line: fact.line,
        ...(excerpt ? { excerpt: redactLine(excerpt).slice(0, 120) } : {}),
        repo: fact.entry.name,
      });
    }
    drafts.push({
      check: "AIX-05",
      title: "Pinned language versions differ across repositories",
      observation: `${facts
        .map((fact) => `${fact.entry.name} uses ${fact.language} ${fact.value}`)
        .join("; ")}.`,
      severity: "Low",
      repos: [...new Set(facts.map((fact) => fact.entry.name))],
      evidence,
      reproduce:
        evidence[0]?.kind === "file"
          ? `sed -n '${evidence[0].line}p' '${evidence[0].path}'`
          : evidence[0]?.kind === "command" || evidence[0]?.kind === "absence"
            ? evidence[0].command
            : "rg --no-messages --files",
      remediation:
        "Agree on compatible runtime versions where repositories are developed or deployed together.",
      days: { low: 0, high: 1 },
    });
  }

  const counts: Record<"High" | "Medium" | "Low", number> = {
    High: 0,
    Medium: 0,
    Low: 0,
  };
  return drafts.map((draft) => {
    const sequence = ++counts[draft.severity];
    return {
      id: `AIX-${draft.severity[0]}${sequence}`,
      area: "ai-readiness",
      title: draft.title,
      observation: draft.observation,
      severity: draft.severity,
      status: "lead",
      evidence: draft.evidence,
      reproduce: draft.reproduce,
      days: draft.days,
      source: { scanner: "readyrepo", check: draft.check },
      remediation: draft.remediation,
      contested: null,
      repos: draft.repos,
    };
  });
}
