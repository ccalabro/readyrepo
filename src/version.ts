import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export function readPackageVersion(moduleUrl = import.meta.url): string {
  let directory = dirname(fileURLToPath(moduleUrl));
  for (let depth = 0; depth < 5; depth += 1) {
    try {
      const parsed = JSON.parse(
        readFileSync(join(directory, "package.json"), "utf8"),
      ) as { name?: string; version?: string };
      if (parsed.name === "readyrepo" && parsed.version) return parsed.version;
    } catch {
      // This directory is not the package root.
    }
    const parent = dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }
  throw new Error("readyrepo version could not be read from package.json");
}

export const version = readPackageVersion();
