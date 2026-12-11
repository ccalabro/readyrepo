import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

describe("install guidance for the published package", () => {
  it("describes npm installation without a pending-release caveat", () => {
    const readme = read("../README.md");
    const gettingStarted = read("../docs/getting-started.md");
    const showcase = read("../examples/readyrepo/README.md");
    for (const text of [readme, gettingStarted, showcase]) {
      expect(text).not.toMatch(/npm release pending/i);
      expect(text).not.toMatch(/before the npm release/i);
      expect(text).not.toMatch(/once the package is published/i);
    }
    expect(readme).toContain("npm install --global readyrepo");
    expect(readme).toContain("npx readyrepo");
    expect(gettingStarted).toContain("npm install --global readyrepo");
  });
});
