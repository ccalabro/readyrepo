import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const exampleNames = [
  "express",
  "fastapi",
  "hono",
  "full-stack-fastapi-template",
  "saleor-multi",
];

function splitTableRow(line) {
  const cells = [];
  let current = "";
  let inCode = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === "`") inCode = !inCode;
    if (character === "|" && !inCode && line[index - 1] !== "\\") {
      cells.push(current);
      current = "";
      continue;
    }
    current += character;
  }
  cells.push(current);
  return cells.map((cell) => cell.trim().replaceAll("\\|", "|"));
}

export function parseVerificationRows(markdown) {
  return markdown
    .split(/\r?\n/)
    .filter((line) => /^\|\s*\d+\s*\|/.test(line))
    .map((line) => {
      const cells = splitTableRow(line);
      if (cells.length !== 7)
        throw new Error("A verification row does not have five columns.");
      return {
        number: cells[1],
        claim: cells[2],
        location: cells[3],
        commandOrFile: cells[4],
        result: cells[5],
      };
    });
}

export function isSafeVerificationCommand(command) {
  if (/[;&<>\r\n`]|\|\||\$\(|\$\{|\\\n/.test(command)) return false;
  const stages = [];
  let stage = "";
  let quote = "";
  let escaped = false;
  for (const character of command) {
    if (escaped) {
      stage += character;
      escaped = false;
    } else if (character === "\\") {
      stage += character;
      escaped = true;
    } else if (quote && character === quote) {
      stage += character;
      quote = "";
    } else if (!quote && (character === "'" || character === '"')) {
      stage += character;
      quote = character;
    } else if (!quote && character === "|") {
      stages.push(stage.trim());
      stage = "";
    } else {
      stage += character;
    }
  }
  if (quote) return false;
  stages.push(stage.trim());
  return (
    stages.length > 0 && stages.every((stage) => /^rg(?:\s|$)/.test(stage))
  );
}

function extractReferences(markdown) {
  return new Set(markdown.match(/\b(?:AIR|AIX)-[CHML]\d+\b/g) ?? []);
}

async function allFiles(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const child = join(path, entry.name);
      return entry.isDirectory() ? allFiles(child) : [child];
    }),
  );
  return files.flat();
}

function parseTargets(readme, multi) {
  if (!multi) {
    const upstream = readme.match(
      /^- Upstream: (https:\/\/github\.com\/[^\s]+)/m,
    )?.[1];
    const commit = readme.match(/^- Commit: `?([0-9a-f]{40})`?/im)?.[1];
    const license = readme.match(/^- License: (MIT|BSD-3-Clause)/im)?.[1];
    if (!upstream || !commit)
      throw new Error(
        "Example README must record one GitHub URL and full commit.",
      );
    return [{ name: "", url: upstream.replace(/\.git$/, ""), commit, license }];
  }
  const rows =
    readme.match(
      /^\|\s*(api|web)\s*\|\s*(https:\/\/github\.com\/[^ |]+)\s*\|\s*[^|]+\|\s*([^|]+)\|\s*`?([0-9a-f]{40})`?\s*\|/gm,
    ) ?? [];
  const targets = rows.map((row) => {
    const match = row.match(
      /^\|\s*(api|web)\s*\|\s*(https:\/\/github\.com\/[^ |]+)\s*\|\s*[^|]+\|\s*([^|]+)\|\s*`?([0-9a-f]{40})`?\s*\|/,
    );
    if (!match) throw new Error("Invalid Saleor target metadata row.");
    return {
      name: match[1],
      url: match[2].replace(/\.git$/, ""),
      license: match[3].trim(),
      commit: match[4],
    };
  });
  if (targets.length !== 2)
    throw new Error("Saleor example must pin api and web targets.");
  return targets;
}

async function checkout(target, directory) {
  const git = (args) => execFileSync("git", args, { stdio: "ignore" });
  git(["init", "--quiet", directory]);
  git(["-C", directory, "remote", "add", "origin", `${target.url}.git`]);
  git([
    "-C",
    directory,
    "fetch",
    "--quiet",
    "--depth=1",
    "origin",
    target.commit,
  ]);
  git(["-C", directory, "checkout", "--quiet", "--detach", "FETCH_HEAD"]);
  const actual = execFileSync("git", ["-C", directory, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  if (actual !== target.commit)
    throw new Error(
      `${target.url} checkout did not match the recorded commit.`,
    );
  const license = await readFile(join(directory, "LICENSE"), "utf8");
  if (target.license?.includes("BSD") && !/BSD 3-Clause/i.test(license))
    throw new Error(`${target.name} license no longer matches BSD-3-Clause.`);
  if (
    target.license?.includes("MIT") &&
    !/MIT License|The MIT License/i.test(license)
  )
    throw new Error(`${target.name} license no longer matches MIT.`);
  return directory;
}

export function repositoryKeyForLocation(location) {
  return location.match(/\b(api|web)\b/)?.[1] ?? "";
}

function repoRootFor(row, roots, singleRoot) {
  if (singleRoot) return singleRoot;
  const name = repositoryKeyForLocation(row.location);
  if (name === "api" || name === "web") return roots[name];
  throw new Error(
    `Cannot identify repository for verification row ${row.number}.`,
  );
}

function expectedOutput(actual, expected) {
  const normalized = actual.replace(/\r\n/g, "\n").replace(/\n+/g, " ").trim();
  const wanted = expected.trim().replaceAll("**", "__");
  if (wanted === "(no output)") return normalized.length === 0;
  if (wanted === "(line exists)") return normalized.length > 0;
  const withoutSingleFilePrefix = wanted.replace(/^[^\s:]+:\d+:/, "");
  const withoutLineNumber = normalized.replace(/^\d+:/, "");
  return [
    [normalized, wanted],
    [normalized, withoutSingleFilePrefix],
    [withoutLineNumber, withoutSingleFilePrefix],
  ].some(([actualValue, expectedValue]) =>
    expectedValue.length >= 300
      ? actualValue.startsWith(expectedValue)
      : actualValue === expectedValue,
  );
}

export function matchesCommandEvidence(actual, expected) {
  return expectedOutput(actual, expected);
}

export function matchesFileEvidence(actual, expected) {
  const wanted = expected.trim();
  const found = actual.trim();
  if (wanted === "(line exists)") return found.length > 0;
  return wanted.length >= 100 ? found.startsWith(wanted) : found === wanted;
}

async function verifyFileRow(row, repository) {
  const reference = row.commandOrFile.replace(/^(?:api|web) · /, "");
  const match = reference.match(/^(.+):(\d+)$/);
  if (!match)
    throw new Error(`Unsupported file reference in row ${row.number}.`);
  const path = match[1];
  const lineNumber = Number(match[2]);
  if (
    path.startsWith("/") ||
    /^[A-Za-z]:[\\/]/.test(path) ||
    path.split(/[\\/]/).includes("..")
  )
    throw new Error(`Unsafe file path in row ${row.number}.`);
  const source = await readFile(join(repository, path), "utf8");
  const lines = source.split(/\r?\n/);
  if (row.result.trim() === "(line exists)") {
    if (lineNumber > lines.length)
      throw new Error(
        `File line is missing in verification row ${row.number}.`,
      );
    return;
  }
  const content = (lines[lineNumber - 1] ?? "").trim();
  if (!matchesFileEvidence(content, row.result))
    throw new Error(`File line is missing in verification row ${row.number}.`);
}

function verifyCommandRow(row, repository) {
  const command = row.commandOrFile.slice(1, -1);
  if (!isSafeVerificationCommand(command))
    throw new Error(`Unsafe verification command in row ${row.number}.`);
  const result = spawnSync(command, {
    cwd: repository,
    shell: true,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 1)
    throw new Error(`Verification command failed in row ${row.number}.`);
  if (!expectedOutput(result.stdout ?? "", row.result))
    throw new Error(
      `Command output mismatch in verification row ${row.number}.`,
    );
}

async function verifyExample(name, tempRoot) {
  const directory = join(root, "examples", name);
  const readme = await readFile(join(directory, "README.md"), "utf8");
  const targets = parseTargets(readme, name === "saleor-multi");
  const roots = {};
  let singleRoot;
  for (const target of targets) {
    const targetDir = join(tempRoot, name, target.name || "repo");
    await mkdir(targetDir, { recursive: true });
    roots[target.name] = await checkout(target, targetDir);
    if (!target.name) singleRoot = roots[""];
  }
  const verification = await readFile(
    join(directory, "verification.md"),
    "utf8",
  );
  const rows = parseVerificationRows(verification);
  if (!rows.length) throw new Error(`${name} has no verification rows.`);
  const summary = await readFile(join(directory, "summary.md"), "utf8");
  const availableIds = new Set();
  for (const file of await allFiles(directory)) {
    if (!file.endsWith("findings.json") && !file.endsWith("cross-repo.json"))
      continue;
    const data = JSON.parse(await readFile(file, "utf8"));
    for (const finding of data.findings ?? []) availableIds.add(finding.id);
  }
  const rowIds = new Set(
    rows
      .map(({ location }) => location.match(/\b(?:AIR|AIX)-[CHML]\d+\b/)?.[0])
      .filter(Boolean),
  );
  for (const id of extractReferences(summary)) {
    if (!availableIds.has(id))
      throw new Error(`${name} summary claim ${id} has no finding.`);
    if (!rowIds.has(id))
      throw new Error(`${name} summary claim ${id} has no verification row.`);
  }
  for (const row of rows) {
    const repository = repoRootFor(row, roots, singleRoot);
    if (!repository) throw new Error(`No checkout for row ${row.number}.`);
    if (row.commandOrFile.startsWith("`")) verifyCommandRow(row, repository);
    else await verifyFileRow(row, repository);
  }
  return rows.length;
}

async function main() {
  const tempRoot = await mkdtemp(join(tmpdir(), "readyrepo-verify-examples-"));
  try {
    let total = 0;
    for (const name of exampleNames) {
      const count = await verifyExample(name, tempRoot);
      total += count;
      process.stdout.write(`${name}: ${count} verification rows passed\n`);
    }
    process.stdout.write(
      `${exampleNames.length} examples verified (${total} rows).\n`,
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    process.stderr.write(
      `${error instanceof Error ? error.message : "Example verification failed."}\n`,
    );
    process.exitCode = 1;
  });
}
