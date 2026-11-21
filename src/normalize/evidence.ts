import type { RepoContext } from "../facts/repoContext.js";
import type { EvidenceItem, FileEvidence } from "../findings/schema.js";
import { matchedSecretRule, redactLine } from "../security/redaction.js";
import type { ScannerCheck } from "./severity.js";

export interface ResolvedEvidence {
  evidence: EvidenceItem[];
  reproduce: string;
  evidenceQuality?: "scanner-only";
}

const excludedGlobArgs =
  "--no-messages --files --hidden --no-ignore --sort path -g '!.git/**' -g '!node_modules/**' -g '!dist/**' -g '!coverage/**' -g '!.venv/**'";

const patterns: Record<
  string,
  { source: string; matches: RegExp; search?: string }
> = {
  "CTX-01": { source: "AGENTS\\.md", matches: /^AGENTS\.md$/i },
  "CTX-02": { source: "AGENTS\\.md", matches: /^AGENTS\.md$/i },
  "CTX-03": {
    source:
      "(?:(?:\\.cursor/rules|\\.windsurf/rules|\\.continue/rules|\\.github/instructions|\\.agents/rules|\\.claude/rules)/[^/]+\\.(?:mdc|md)|\\.clinerules)",
    matches:
      /^(?:\.cursor\/rules\/|\.windsurf\/rules\/|\.continue\/rules\/|\.github\/instructions\/|\.agents\/rules\/|\.claude\/rules\/).+\.(?:mdc|md)$|^\.clinerules$/i,
  },
  "CTX-04": {
    source:
      "(?:(?:\\.cursor/rules|\\.windsurf/rules|\\.continue/rules|\\.github/instructions|\\.agents/rules|\\.claude/rules)/[^/]+\\.(?:mdc|md)|\\.clinerules)",
    matches:
      /^(?:\.cursor\/rules\/|\.windsurf\/rules\/|\.continue\/rules\/|\.github\/instructions\/|\.agents\/rules\/|\.claude\/rules\/).+\.(?:mdc|md)$|^\.clinerules$/i,
    search: "^---\\s*$",
  },
  "CTX-05": {
    source:
      "(?:(?:\\.cursor/rules|\\.windsurf/rules|\\.continue/rules|\\.github/instructions|\\.agents/rules|\\.claude/rules)/[^/]+\\.(?:mdc|md)|\\.clinerules)",
    matches:
      /^(?:\.cursor\/rules\/|\.windsurf\/rules\/|\.continue\/rules\/|\.github\/instructions\/|\.agents\/rules\/|\.claude\/rules\/).+\.(?:mdc|md)$|^\.clinerules$/i,
    search: "alwaysApply\\s*:\\s*true",
  },
  "CTX-06": {
    source:
      "(?:(?:\\.cursor/rules|\\.windsurf/rules|\\.continue/rules|\\.github/instructions|\\.agents/rules|\\.claude/rules)/[^/]+\\.(?:mdc|md)|\\.clinerules)",
    matches:
      /^(?:\.cursor\/rules\/|\.windsurf\/rules\/|\.continue\/rules\/|\.github\/instructions\/|\.agents\/rules\/|\.claude\/rules\/).+\.(?:mdc|md)$|^\.clinerules$/i,
  },
  "CTX-07": { source: "README\\.md", matches: /^README\.md$/ },
  "CTX-08": { source: "\\.cursorrules", matches: /^\.cursorrules$/i },
  "SKL-01": {
    source: "(?:^|/)(?:SKILL\\.md|skill\\.md)",
    matches: /(?:^|\/)SKILL\.md$/i,
  },
  "SKL-02": {
    source: "(?:^|/)SKILL\\.md",
    matches: /(?:^|\/)SKILL\.md$/i,
  },
  "SKL-03": {
    source: "(?:^|/)(?:commands|workflows|prompts)/.*",
    matches: /(?:commands|workflows|prompts)\//i,
  },
  "SKL-04": { source: "SKILL\\.md", matches: /(?:^|\/)SKILL\.md$/i },
  "AGT-01": {
    source: "(?:^|/)(?:\\.cursor|\\.claude|\\.opencode|plugin)/agents/.*\\.md",
    matches: /(?:\.cursor|\.claude|\.opencode|plugin)\/agents\/.*\.md$/i,
  },
  "AGT-02": {
    source: "(?:^|/)(?:\\.cursor|\\.claude|\\.opencode|plugin)/agents/.*\\.md",
    matches: /(?:\.cursor|\.claude|\.opencode|plugin)\/agents\/.*\.md$/i,
  },
  "HKS-01": {
    source: "(?:^|/)(?:hooks\\.json|settings\\.json|config\\.json)",
    matches: /(?:hooks\.json|settings\.json|config\.json)$/i,
  },
  "HKS-02": {
    source: "(?:^|/)(?:hooks\\.json|settings\\.json|config\\.json)",
    matches: /(?:hooks\.json|settings\.json|config\.json)$/i,
  },
  "HKS-03": {
    source: "(?:^|/)(?:hooks\\.json|settings\\.json|config\\.json)",
    matches: /(?:hooks\.json|settings\.json|config\.json)$/i,
  },
  "HKS-04": {
    source: "(?:^|/)(?:hooks\\.json|settings\\.json|config\\.json)",
    matches: /(?:hooks\.json|settings\.json|config\.json)$/i,
  },
  "HKS-05": {
    source: "(?:^|/)(?:hooks\\.json|settings\\.json|config\\.json)",
    matches: /(?:hooks\.json|settings\.json|config\.json)$/i,
  },
  "SNS-01": {
    source: "(?:package\\.json|pyproject\\.toml|Makefile|justfile)",
    matches: /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/i,
    search: "(?:pytest|vitest|jest|mocha|unittest)",
  },
  "SNS-02": {
    source: "(?:package\\.json|pyproject\\.toml|Makefile|justfile)",
    matches: /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/i,
    search: "(?:ruff|eslint|biome|flake8|pylint)",
  },
  "SNS-03": {
    source: "(?:package\\.json|pyproject\\.toml|Makefile|justfile)",
    matches: /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/i,
    search: "(?:mypy|pyright|tsc|typecheck)",
  },
  "SNS-04": {
    source: "(?:package\\.json|pyproject\\.toml|Makefile|justfile)",
    matches: /^(?:package\.json|pyproject\.toml|Makefile|justfile)$/i,
    search: "(?:prettier|biome|black|ruff)",
  },
  "SNS-05": {
    source: "(?:^|/)(?:test|tests)/",
    matches: /(?:^|\/)(?:test|tests)\/[^/]+$/i,
  },
  "CI-01": {
    source:
      "(?:\\.github/workflows/.*|\\.circleci/.*|\\.buildkite/.*|bitbucket-pipelines\\.ya?ml|\\.gitlab-ci\\.ya?ml)",
    matches:
      /^(?:\.github\/workflows\/.*|\.circleci\/.*|\.buildkite\/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml)$/i,
  },
  "CI-02": {
    source:
      "(?:\\.github/workflows/.*|\\.circleci/.*|\\.buildkite/.*|bitbucket-pipelines\\.ya?ml|\\.gitlab-ci\\.ya?ml)",
    matches:
      /^(?:\.github\/workflows\/.*|\.circleci\/.*|\.buildkite\/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml)$/i,
    search: "(?:test|pytest|vitest|jest|mocha)",
  },
  "CI-03": {
    source:
      "(?:\\.github/workflows/.*|\\.circleci/.*|\\.buildkite/.*|bitbucket-pipelines\\.ya?ml|\\.gitlab-ci\\.ya?ml)",
    matches:
      /^(?:\.github\/workflows\/.*|\.circleci\/.*|\.buildkite\/.*|bitbucket-pipelines\.ya?ml|\.gitlab-ci\.ya?ml)$/i,
    search: "(?:ruff|eslint|biome|mypy|tsc|pyright|lint|typecheck)",
  },
  "CI-04": {
    source: "(?:\\.pre-commit-config\\.yaml|\\.pre-commit-config\\.yml)",
    matches: /^\.pre-commit-config\.ya?ml$/i,
  },
  "HYG-01": { source: "\\.gitignore", matches: /^\.gitignore$/ },
  "HYG-02": {
    source: "\\.gitignore",
    matches: /^\.gitignore$/,
    search: "\\.env",
  },
  "HYG-03": {
    source: "(?:^|/)\\.env(?:\\.[^/]+)?$",
    matches: /(?:^|\/)\.env(?:\.(?!example$|sample$)[^/]+)?$/i,
  },
  "HYG-04": {
    source: "(?:^|/)(?:\\.mcp\\.json|mcp\\.json)$",
    matches: /(?:^|\/)(?:\.mcp\.json|mcp\.json)$/i,
  },
  "HYG-05": {
    source: "^(?:LICENSE|LICENCE)(?:\\..*)?$",
    matches: /^(?:LICENSE|LICENCE)(?:\..*)?$/i,
  },
  "HYG-06": {
    source:
      "(?:^|/)(?:AGENTS\\.md|CLAUDE\\.md|SKILL\\.md|hooks\\.json|settings\\.json)",
    matches: /(?:AGENTS\.md|CLAUDE\.md|SKILL\.md|hooks\.json|settings\.json)$/i,
  },
  "HYG-07": { source: "(?:lock|\\.lock$)", matches: /(?:lock|\.lock$)/i },
  "HYG-08": {
    source: "(?:^|/)(?:\\.mcp\\.json|mcp\\.json)$",
    matches: /(?:^|\/)(?:\.mcp\.json|mcp\.json)$/i,
  },
};

const sensitiveChecks = new Set([
  "HYG-03",
  "HYG-04",
  "HYG-06",
  "HYG-08",
  "HKS-01",
  "HKS-02",
  "HKS-03",
  "HKS-04",
  "HKS-05",
]);

function quoteShell(value: string): string {
  return `'${value.replaceAll("'", `'"'"'`)}'`;
}

function fileCommand(path: string, text: string): string {
  return `rg -n -F -- ${quoteShell(text)} ${quoteShell(path)}`;
}

function usefulLine(
  content: string,
  id: string,
): { line: number; text: string } | undefined {
  const lines = content.split(/\r?\n/);
  const pattern =
    /(?:test|lint|type|format|ci|workflow|agent|readme|license|hook|skill|ruff|mypy|pytest|vitest|jest|mocha|mcp|env|ignore|command|script)/i;
  let index =
    id === "CTX-02" ? lines.findIndex((line) => /^#{1,6}\s/.test(line)) : -1;
  if (index < 0)
    index = lines.findIndex((line) => line.trim() && pattern.test(line));
  if (index < 0) index = lines.findIndex((line) => line.trim());
  if (index < 0) return undefined;
  return { line: index + 1, text: lines[index] ?? "" };
}

function safeFileEvidence(
  path: string,
  id: string,
  content: string,
): FileEvidence | undefined {
  const picked = usefulLine(content, id);
  if (!picked) return undefined;
  const excerpt = redactLine(picked.text).slice(0, 120);
  return {
    kind: "file",
    path,
    line: picked.line,
    ...(excerpt ? { excerpt } : {}),
  };
}

function resolvedPaths(check: ScannerCheck, files: string[]): string[] {
  const hinted = patterns[check.id];
  const evidenceMatches = files.filter((path) => check.evidence.includes(path));
  if (evidenceMatches.length) return evidenceMatches;
  return hinted ? files.filter((path) => hinted.matches.test(path)) : [];
}

function formatPathQuery(sourcePattern: string, paths: string[] = []): string {
  const pathPattern = paths.length
    ? paths
        .map((path) =>
          Array.from(path, (character) =>
            ".+*?^$()[]{}|\\".includes(character)
              ? `\\${character}`
              : character,
          ).join(""),
        )
        .join("|")
    : sourcePattern;
  const inventory = `rg ${excludedGlobArgs}`;
  const realEnvExclude =
    paths.length === 0 && sourcePattern === patterns["HYG-03"]?.source
      ? " | rg -v '(^|/)\\.env\\.(?:example|sample)$'"
      : "";
  return `${inventory} | rg '^(?:${pathPattern})$'${realEnvExclude}`;
}

export async function resolveEvidence(
  check: ScannerCheck,
  context: RepoContext,
): Promise<ResolvedEvidence> {
  const files = await context.listFiles();
  const paths = resolvedPaths(check, files);

  // HYG findings can concern credentials; list paths or use scanner evidence, never expose the file line.
  if (sensitiveChecks.has(check.id)) {
    const rule = patterns[check.id];
    if (rule) {
      const command = formatPathQuery(rule.source, paths);
      const result = paths.length ? paths.join("\n") : "(no output)";
      return {
        evidence: [
          { kind: paths.length ? "command" : "absence", command, result },
        ],
        reproduce: command,
      };
    }
  }

  const hint = patterns[check.id];
  const describesAbsence = /\b(?:no|not found|missing|does not|none)\b/i.test(
    check.evidence,
  );
  if (hint?.search && paths.length > 0 && describesAbsence) {
    const search = new RegExp(hint.search, "i");
    const matches: string[] = [];
    for (const path of paths) {
      const content = await context.readText(path);
      if (content === null) continue;
      content.split(/\r?\n/).forEach((line, index) => {
        if (search.test(line)) matches.push(`${path}:${index + 1}:${line}`);
        search.lastIndex = 0;
      });
    }
    if (matches.some((line) => matchedSecretRule(line))) {
      return {
        evidence: [
          { kind: "scanner", text: redactLine(check.evidence).slice(0, 300) },
        ],
        evidenceQuality: "scanner-only",
        reproduce: "rg --no-messages --files --hidden",
      };
    }
    const command = `rg -n -i --no-heading '${hint.search}' -- ${paths.map(quoteShell).join(" ")}`;
    const result = matches.length
      ? matches
          .map((line) => redactLine(line))
          .join("\n")
          .slice(0, 300)
      : "(no output)";
    return {
      evidence: [
        { kind: matches.length ? "command" : "absence", command, result },
      ],
      reproduce: command,
    };
  }

  for (const path of paths) {
    const content = await context.readText(path);
    if (content === null) continue;
    const evidence = safeFileEvidence(path, check.id, content);
    if (evidence) {
      if (check.id === "CTX-02") {
        const lines =
          content.split(/\r?\n/).length - (content.endsWith("\n") ? 1 : 0);
        const command = `rg --count --no-messages '^' ${quoteShell(path)}`;
        return {
          evidence: [{ kind: "command", command, result: String(lines) }],
          reproduce: command,
        };
      }
      const sourceText = content.split(/\r?\n/)[evidence.line - 1] ?? "";
      if (matchedSecretRule(sourceText)) {
        const command = formatPathQuery(
          path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        );
        return {
          evidence: [{ kind: "command", command, result: path }],
          reproduce: command,
        };
      }
      return {
        evidence: [evidence],
        reproduce: fileCommand(path, sourceText),
      };
    }
  }

  if (hint) {
    const command = formatPathQuery(hint.source, paths);
    const result = paths.length ? paths.join("\n") : "(no output)";
    return {
      evidence: [
        { kind: paths.length ? "command" : "absence", command, result },
      ],
      reproduce: command,
    };
  }

  const text =
    redactLine(check.evidence).slice(0, 300) || `No resolver for ${check.id}.`;
  return {
    evidence: [{ kind: "scanner", text }],
    evidenceQuality: "scanner-only",
    reproduce: "rg --no-messages --files --hidden",
  };
}
