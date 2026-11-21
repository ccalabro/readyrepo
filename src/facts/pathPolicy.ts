import { basename } from "node:path";

const generated = new Set([
  ".git",
  "node_modules",
  "dist",
  "coverage",
  ".venv",
  "build",
  "out",
  "target",
  "vendor",
  ".next",
  ".nuxt",
  ".output",
  ".svelte-kit",
  ".turbo",
  "__pycache__",
  "generated",
  "readyrepo-out",
]);

export function isGeneratedPath(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  return (
    parts.some((part) => generated.has(part)) ||
    parts.some(
      (part, index) => part === ".claude" && parts[index + 1] === "worktrees",
    )
  );
}

export function isGeneratedFilePath(path: string): boolean {
  return isGeneratedPath(path) || /(?:\.generated|\.min)\.[^.]+$/i.test(path);
}

export function isTestPath(path: string): boolean {
  const parts = path.toLowerCase().split("/");
  const file = basename(path).toLowerCase();
  return (
    parts.some((part) =>
      ["test", "tests", "__tests__", "fixtures", "fixture"].includes(part),
    ) || /(^|[._-])(test|spec)([._-]|$)/.test(file)
  );
}
