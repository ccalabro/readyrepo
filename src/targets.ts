import { readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

const roleSchema = z.enum([
  "api",
  "web",
  "mobile",
  "infra",
  "lib",
  "shared",
  "contracts",
  "schema",
  "sdk",
  "other",
]);
const targetSchema = z.object({
  name: z.string().regex(/^[a-z0-9._-]+$/),
  path: z.string().min(1),
  commit: z.string().optional(),
  role: roleSchema.optional(),
});
const targetsDocumentSchema = z.object({
  company: z.string().optional(),
  targets: z.array(targetSchema).min(1),
});

export interface TargetSpec {
  name: string;
  path: string;
  commit?: string;
  role?: z.infer<typeof roleSchema>;
}

export interface TargetSelection {
  company?: string;
  targets: TargetSpec[];
  multi: boolean;
}

function validateNames(targets: TargetSpec[]): void {
  const names = new Set<string>();
  for (const target of targets) {
    if (!/^[a-z0-9._-]+$/.test(target.name)) {
      throw new Error(
        `Invalid target name '${target.name}'; use [a-z0-9._-]+.`,
      );
    }
    if (target.name === "cross-repo")
      throw new Error("The target name 'cross-repo' is reserved.");
    if (names.has(target.name))
      throw new Error(
        `Target names must be unique; duplicate '${target.name}'.`,
      );
    names.add(target.name);
  }
}

export async function parseTargetsFile(file: string): Promise<TargetSelection> {
  const absoluteFile = resolve(file);
  const text = await readFile(absoluteFile, "utf8");
  let parsed: unknown;
  try {
    parsed = absoluteFile.toLowerCase().endsWith(".json")
      ? JSON.parse(text)
      : parseYaml(text);
  } catch (error) {
    throw new Error(
      `Cannot parse targets file: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const validated = targetsDocumentSchema.safeParse(parsed);
  if (!validated.success) {
    const message = validated.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    if (validated.error.issues.some((issue) => issue.path.at(-1) === "name")) {
      throw new Error(`Invalid target name: ${message}`);
    }
    throw new Error(`Invalid targets file: ${message}`);
  }
  const targets = validated.data.targets.map((target) => ({
    name: target.name,
    path: resolve(dirname(absoluteFile), target.path),
    ...(target.commit ? { commit: target.commit } : {}),
    ...(target.role ? { role: target.role } : {}),
  }));
  validateNames(targets);
  return {
    ...(validated.data.company ? { company: validated.data.company } : {}),
    targets,
    multi: true,
  };
}

export function resolvePathTargets(
  paths: string[],
  cwd: string,
  targetsFile?: string,
): TargetSelection {
  if (targetsFile && paths.length)
    throw new Error("Paths and --targets cannot be mixed.");
  if (targetsFile) throw new Error("Use parseTargetsFile() to load --targets.");
  if (!paths.length)
    throw new Error("Provide at least one repository path or --targets file.");
  const targets = paths.map((path) => ({
    name: basename(resolve(cwd, path)),
    path: resolve(cwd, path),
  }));
  validateNames(targets);
  return { targets, multi: targets.length > 1 };
}
