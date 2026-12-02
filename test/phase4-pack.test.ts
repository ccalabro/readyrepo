import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("npm package contents", () => {
  it("contains only the release allowlist and no fixtures or private files", () => {
    const output = execFileSync("npm", ["pack", "--dry-run", "--json"], {
      encoding: "utf8",
      // npm is a .cmd shim on Windows and requires the command shell.
      shell: process.platform === "win32",
    });
    const result = JSON.parse(output) as
      | { files: { path: string }[] }[]
      | Record<string, { files: { path: string }[] }>;
    const packageInfo = Array.isArray(result)
      ? result[0]
      : Object.values(result)[0];
    const paths = packageInfo?.files.map(({ path }) => path) ?? [];
    const allowed =
      /^(?:package\.json|README\.md|CLI\.md|CHANGELOG\.md|LICENSE|NOTICE|dist\/|schema\/)/;
    const forbidden =
      /(?:^|\/)(?:test|tests|fixtures?|examples|PRIVATE_PLAYBOOK_NOTES|private[-_]notes)(?:\/|$)|planted[-_]secrets/i;
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => !allowed.test(path))).toEqual([]);
    expect(paths.filter((path) => forbidden.test(path))).toEqual([]);
    // npm pack on windows-latest has taken about 25 seconds.
  }, 60_000);
});
