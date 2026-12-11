import type { FileEvidence } from "../findings/schema.js";
import { classifyCommandReference } from "../normalize/commandReferences.js";
import { redactText } from "../security/redaction.js";
import { inspectCi } from "./ci.js";
import type { RepoContext } from "./repoContext.js";

export type CommandPurpose =
  | "setup"
  | "test"
  | "single-test"
  | "lint"
  | "format"
  | "typecheck"
  | "build";
export interface RepositoryCommand {
  command: string;
  cwd: string;
  purpose: CommandPurpose;
  provenance: "documented" | "inferred";
  source: FileEvidence;
}

const purposeFor = (command: string): CommandPurpose | undefined => {
  const clean = command
    .trim()
    .replace(/^\$\s*/, "")
    .replace(/^corepack\s+/, "");
  if (
    /^(?:npm|pnpm|yarn|bun)\s+(?:install|i|ci)|^uv\s+sync|^(?:make|just)\s+setup\b/.test(
      clean,
    )
  )
    return "setup";
  if (/\b(?:test|pytest|vitest|jest|mocha|go test|cargo test)\b/i.test(clean))
    return /(?:^|\s)(?:[^\s]*\.(?:test|spec)\.[cm]?[jt]sx?|(?:[^\s/]+\/)*test_[^\s/]+\.py)(?=[:\s]|$)/i.test(
      clean,
    )
      ? "single-test"
      : "test";
  if (/\b(?:lint|ruff check|eslint|flake8|pylint)\b/i.test(clean))
    return "lint";
  if (/\b(?:format|prettier|biome format|ruff format)\b/i.test(clean))
    return "format";
  if (/\b(?:typecheck|type-check|mypy|pyright|tsc)\b/i.test(clean))
    return "typecheck";
  if (/\b(?:build|compile)\b/i.test(clean)) return "build";
  return undefined;
};

function lineAt(text: string, predicate: (line: string) => boolean): number {
  const index = text.split(/\r?\n/).findIndex(predicate);
  return index < 0 ? 1 : index + 1;
}

function commandEntry(
  command: string,
  cwd: string,
  purpose: CommandPurpose,
  path: string,
  line: number,
): RepositoryCommand {
  return {
    command,
    cwd,
    purpose,
    provenance: "documented",
    source: { kind: "file", path, line },
  };
}

export async function discoverCommands(
  context: RepoContext,
): Promise<RepositoryCommand[]> {
  const files = await context.listFiles();
  const commands: RepositoryCommand[] = [];
  const dirs = new Set(["."]);
  for (const file of files)
    if (
      file.endsWith("/package.json") ||
      file.endsWith("/pyproject.toml") ||
      file.endsWith("/Makefile") ||
      file.endsWith("/justfile")
    )
      dirs.add(file.slice(0, file.lastIndexOf("/")));
  for (const cwd of [...dirs].sort()) {
    const prefix = cwd === "." ? "" : `${cwd}/`;
    const local = new Set(
      files
        .filter((path) => path.startsWith(prefix))
        .map((path) => path.slice(prefix.length)),
    );
    const manager = local.has("pnpm-lock.yaml")
      ? "pnpm"
      : local.has("yarn.lock")
        ? "yarn"
        : local.has("bun.lock") || local.has("bun.lockb")
          ? "bun"
          : local.has("package-lock.json")
            ? "npm"
            : "npm";
    if (local.has("package.json")) {
      const path = `${prefix}package.json`;
      const text = (await context.readText(path)) ?? "";
      let scripts: Record<string, string> = {};
      try {
        scripts =
          (JSON.parse(text) as { scripts?: Record<string, string> }).scripts ??
          {};
      } catch {}
      for (const [name, body] of Object.entries(scripts)) {
        const purpose =
          name === "test"
            ? "test"
            : name === "lint"
              ? "lint"
              : name === "format"
                ? "format"
                : /type.?check/i.test(name)
                  ? "typecheck"
                  : name === "build"
                    ? "build"
                    : undefined;
        if (!purpose) continue;
        const command = `${manager}${manager === "npm" && name !== "test" ? " run" : ""} ${name}`;
        commands.push(
          commandEntry(
            command,
            cwd,
            purpose,
            path,
            lineAt(text, (line) => line.includes(`"${name}"`)),
          ),
        );
        if (purpose === "test" && /vitest|jest|mocha|pytest/.test(body)) {
          // A selector is documented only when its exact syntax appears in a source document or task.
        }
      }
      if (manager === "npm" && local.has("package-lock.json"))
        commands.push(
          commandEntry("npm ci", cwd, "setup", `${prefix}package-lock.json`, 1),
        );
      if (
        manager !== "npm" &&
        ["pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"].some((lock) =>
          local.has(lock),
        )
      ) {
        const lock =
          ["pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"].find(
            (item) => local.has(item),
          ) ?? "package.json";
        commands.push({
          ...commandEntry(
            `${manager} install`,
            cwd,
            "setup",
            `${prefix}${lock}`,
            1,
          ),
          provenance: "inferred",
        });
      }
    }
    for (const name of ["Makefile", "justfile"]) {
      const path = `${prefix}${name}`;
      if (!local.has(name)) continue;
      const text = (await context.readText(path)) ?? "";
      for (const match of text.matchAll(/^([A-Za-z0-9_.-]+)\s*:/gm)) {
        const target = match[1] ?? "";
        const purpose = purposeFor(
          `${name === "Makefile" ? "make" : "just"} ${target}`,
        );
        if (purpose)
          commands.push(
            commandEntry(
              `${name === "Makefile" ? "make" : "just"} ${target}`,
              cwd,
              purpose,
              path,
              lineAt(text, (line) => line.startsWith(`${target}:`)),
            ),
          );
      }
    }
    const misePath = `${prefix}mise.toml`;
    if (local.has("mise.toml")) {
      const text = (await context.readText(misePath)) ?? "";
      for (const match of text.matchAll(/^\[tasks\.([^\]]+)\]/gm)) {
        const name = match[1] ?? "";
        const line = lineAt(text, (item) => item.trim() === `[tasks.${name}]`);
        const purpose = name === "setup" ? "setup" : purposeFor(name);
        if (purpose)
          commands.push(
            commandEntry(`mise run ${name}`, cwd, purpose, misePath, line),
          );
      }
    }
  }

  for (const path of files.filter((file) =>
    /(?:^|\/)(?:README[^/]*\.md|AGENTS\.md|CLAUDE\.md|CONTRIBUTING\.md)$/i.test(
      file,
    ),
  )) {
    const text = await context.readText(path);
    if (text === null) continue;
    const lines = text.split(/\r?\n/);
    let shellFence = "";
    lines.forEach((line, index) => {
      const fence = line.match(/^\s*(`{3,}|~{3,})([\w-]*)\s*$/);
      if (fence) {
        if (shellFence && fence[1]?.[0] === shellFence[0]) shellFence = "";
        else if (
          !shellFence &&
          /^(?:sh|bash|shell|console|zsh)$/i.test(fence[2] ?? "")
        )
          shellFence = fence[1] ?? "";
        return;
      }
      const code = [...line.matchAll(/`([^`]+)`/g)].map(
        (match) => match[1] ?? "",
      );
      if (shellFence) code.push(line.trim().replace(/^\$\s*/, ""));
      else if (/^\s*\$\s/.test(line)) code.push(line.replace(/^\s*\$\s*/, ""));
      const documentedSetup = line.match(
        /\b((?:pnpm\s+(?:install|i)|npm\s+(?:install|ci)|yarn(?:\s+install)?|bun\s+install|uv\s+sync|make\s+setup|just\s+setup)(?:\s+--[\w-]+(?:\s+\w+)?)*)(?=$|[.,;\s])/i,
      )?.[1];
      if (documentedSetup) code.push(documentedSetup);
      for (let command of code) {
        let cwd = path.includes("/")
          ? path.slice(0, path.lastIndexOf("/"))
          : ".";
        const cd = command.match(/^cd\s+([A-Za-z0-9_./-]+)\s+&&\s+(.+)$/);
        if (cd?.[1] && cd[2]) {
          if (cd[1].startsWith("/") || cd[1].split("/").includes("..")) return;
          cwd = cd[1].replace(/\/$/, "") || ".";
          command = cd[2];
        }
        if (classifyCommandReference(command) !== "invocation") continue;
        const purpose = purposeFor(command);
        if (purpose)
          commands.push(commandEntry(command, cwd, purpose, path, index + 1));
      }
    });
  }

  const ci = await inspectCi(context);
  for (const item of ci.commands) {
    if (classifyCommandReference(item.command) !== "invocation") continue;
    const purpose = purposeFor(item.command);
    if (purpose)
      commands.push(
        commandEntry(item.command, ".", purpose, item.path, item.line),
      );
  }
  const seen = new Set<string>();
  const sourcePriority = (path: string) =>
    /(?:Makefile|justfile|mise\.toml)$/.test(path)
      ? 0
      : /(?:\.github\/workflows\/|\.circleci\/|\.buildkite\/|bitbucket-pipelines|\.gitlab-ci)/.test(
            path,
          )
        ? 1
        : /(?:package\.json|pyproject\.toml)$/.test(path)
          ? 2
          : 3;
  const purposeOrder: CommandPurpose[] = [
    "setup",
    "test",
    "single-test",
    "lint",
    "format",
    "typecheck",
    "build",
  ];
  return commands
    .filter((item) => redactText(item.command) === item.command)
    .sort(
      (a, b) =>
        purposeOrder.indexOf(a.purpose) - purposeOrder.indexOf(b.purpose) ||
        a.cwd.localeCompare(b.cwd) ||
        sourcePriority(a.source.path) - sourcePriority(b.source.path) ||
        a.source.path.localeCompare(b.source.path) ||
        a.source.line - b.source.line,
    )
    .filter((item) => {
      const key = `${item.cwd}\0${item.command}\0${item.purpose}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
