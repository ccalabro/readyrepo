import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isCliEntrypoint } from "../src/cli.js";

let temporary: string | undefined;

afterEach(async () => {
  if (temporary) await rm(temporary, { recursive: true, force: true });
  temporary = undefined;
});

describe("CLI executable detection", () => {
  it("recognizes the npm bin symlink as the current executable", async () => {
    temporary = await mkdtemp(join(tmpdir(), "readyrepo-entrypoint-"));
    const modulePath = join(temporary, "dist", "cli.js");
    const binDirectory = join(temporary, "node_modules", ".bin");
    const binPath = join(binDirectory, "readyrepo");
    await mkdir(join(temporary, "dist"), { recursive: true });
    await mkdir(binDirectory, { recursive: true });
    await writeFile(modulePath, "");
    await symlink(modulePath, binPath);

    expect(isCliEntrypoint(modulePath, binPath)).toBe(true);
    expect(isCliEntrypoint(modulePath, join(temporary, "other.js"))).toBe(
      false,
    );
    expect(isCliEntrypoint(modulePath, undefined)).toBe(false);
  });
});
