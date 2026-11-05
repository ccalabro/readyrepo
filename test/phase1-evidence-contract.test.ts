import { execFileSync, spawnSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../src/cli.js";

let temporary: string | undefined;
afterEach(async () => {
  vi.useRealTimers();
  if (temporary) await rm(temporary, { recursive: true, force: true });
  temporary = undefined;
});

function quoteValues(value: string): string[] {
  return [...value.matchAll(/'((?:[^']|'"'"')*)'/g)].map((match) =>
    (match[1] ?? "").replaceAll(`'"'"'`, "'"),
  );
}

function replayRg(command: string, cwd: string): string {
  if (command.startsWith("rg -il")) {
    const [pattern, ...paths] = quoteValues(command);
    try {
      return execFileSync("rg", ["-i", "-l", pattern ?? "", ...paths], {
        cwd,
        encoding: "utf8",
      }).trimEnd();
    } catch (error) {
      if ((error as { status?: number }).status === 1) return "(no output)";
      throw error;
    }
  }
  if (command.includes(" | rg ")) {
    const [inventory, ...filters] = command.split(" | rg ");
    const inventoryArgs = [
      "--no-messages",
      "--files",
      "--hidden",
      "--no-ignore",
      "--sort",
      "path",
    ];
    for (const glob of quoteValues(inventory ?? "").slice(0))
      inventoryArgs.push("-g", glob);
    let paths = "";
    try {
      paths = execFileSync("rg", inventoryArgs, { cwd, encoding: "utf8" });
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status !== 1) throw error;
    }
    let lines = paths.split(/\r?\n/).filter(Boolean);
    for (const filter of filters) {
      const quoted = quoteValues(filter);
      const invert = /^-v\s/.test(filter ?? "");
      const matcher = new RegExp(quoted[0] ?? "");
      lines = lines.filter((path) =>
        invert ? !matcher.test(path) : matcher.test(path),
      );
    }
    return lines.join("\n") || "(no output)";
  }
  if (command.startsWith("rg --count")) {
    const [pattern, path] = quoteValues(command);
    try {
      return execFileSync(
        "rg",
        ["--count", "--no-messages", pattern ?? "", path ?? ""],
        { cwd, encoding: "utf8" },
      ).trimEnd();
    } catch (error) {
      if ((error as { status?: number }).status === 1) return "(no output)";
      throw error;
    }
  }
  if (command.startsWith("rg -n -i --no-heading")) {
    const [pattern, ...paths] = quoteValues(command);
    try {
      return execFileSync(
        "rg",
        ["-n", "-i", "--no-heading", pattern ?? "", "--", ...paths],
        { cwd, encoding: "utf8" },
      ).trimEnd();
    } catch (error) {
      if ((error as { status?: number }).status === 1) return "(no output)";
      throw error;
    }
  }
  if (command.startsWith("rg -n -F")) {
    const [text, path] = quoteValues(command);
    try {
      return execFileSync("rg", ["-n", "-F", "--", text ?? "", path ?? ""], {
        cwd,
        encoding: "utf8",
      }).trimEnd();
    } catch (error) {
      if ((error as { status?: number }).status === 1) return "(no output)";
      throw error;
    }
  }
  if (command.startsWith("rg --no-messages --files --hidden")) {
    try {
      return execFileSync("rg", ["--no-messages", "--files", "--hidden"], {
        cwd,
        encoding: "utf8",
      }).trimEnd();
    } catch (error) {
      if ((error as { status?: number }).status === 1) return "(no output)";
      throw error;
    }
  }
  throw new Error(`Unrecognized recorded read-only command: ${command}`);
}

describe("evidence contract", () => {
  it("keeps evidence resolvable and recorded commands reproducible", async () => {
    const rg = spawnSync("rg", ["--version"], { encoding: "utf8" });
    if (rg.error && "code" in rg.error && rg.error.code === "ENOENT") {
      console.warn(
        "Skipping evidence command replay: ripgrep (rg) is not installed.",
      );
      return;
    }
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-evidence-"));
    const target = join(temporary, "py-strong");
    await cp(resolve("test/fixtures/py-strong"), target, { recursive: true });
    execFileSync("git", ["init", "-q"], { cwd: target });
    execFileSync("git", ["config", "user.email", "fixture@example.invalid"], {
      cwd: target,
    });
    execFileSync("git", ["config", "user.name", "Fixture"], { cwd: target });
    execFileSync("git", ["add", "."], { cwd: target });
    execFileSync("git", ["commit", "-qm", "fixture"], { cwd: target });
    const output = join(temporary, "out");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-31T00:00:00.000Z"));
    expect(
      await runCli(
        [
          "scan",
          target,
          "--out",
          output,
          "--format",
          "json,notes,verification",
        ],
        { stdout: () => {}, stderr: () => {} },
      ),
    ).toBe(0);
    const secondOutput = join(temporary, "out-repeat");
    expect(
      await runCli(
        [
          "scan",
          target,
          "--out",
          secondOutput,
          "--format",
          "json,notes,verification",
        ],
        { stdout: () => {}, stderr: () => {} },
      ),
    ).toBe(0);
    const firstReport = JSON.parse(
      await readFile(
        join(output, "py-strong", "scan-output", "findings.json"),
        "utf8",
      ),
    );
    const repeatedReport = JSON.parse(
      await readFile(
        join(secondOutput, "py-strong", "scan-output", "findings.json"),
        "utf8",
      ),
    );
    firstReport.generatedAt = "";
    repeatedReport.generatedAt = "";
    expect(repeatedReport).toEqual(firstReport);
    for (const file of [
      "py-strong/scan-output/notes.txt",
      "py-strong/scan-output/verification.md",
      "py-strong/scan-output/raw/harness-score.json",
    ]) {
      expect(await readFile(join(secondOutput, file), "utf8")).toBe(
        await readFile(join(output, file), "utf8"),
      );
    }
    const report = JSON.parse(
      await readFile(
        join(output, "py-strong", "scan-output", "findings.json"),
        "utf8",
      ),
    ) as {
      findings: Array<{
        id: string;
        title: string;
        evidence: Array<Record<string, unknown>>;
        reproduce: string;
      }>;
      strengths: Array<{
        title: string;
        evidence: Array<Record<string, unknown>>;
      }>;
    };
    const entries = [...report.findings, ...report.strengths];
    for (const entry of entries) {
      expect(
        entry.evidence.length,
        `${entry.title} has evidence`,
      ).toBeGreaterThan(0);
      for (const item of entry.evidence) {
        if (item.kind === "file") {
          const content = await readFile(
            join(target, String(item.path)),
            "utf8",
          );
          const lines = content.split(/\r?\n/);
          expect(Number(item.line)).toBeGreaterThanOrEqual(1);
          expect(lines[Number(item.line) - 1]).toBeDefined();
          expect(String(item.excerpt ?? "").length).toBeLessThanOrEqual(120);
        } else if (item.kind === "command" || item.kind === "absence") {
          expect(replayRg(String(item.command), target)).toBe(item.result);
        }
      }
    }
    for (const finding of report.findings) {
      expect(replayRg(finding.reproduce, target)).not.toContain(temporary);
    }
  });
});
