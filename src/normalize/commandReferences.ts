export type CommandReferenceKind =
  | "invocation"
  | "template"
  | "file"
  | "unknown";

const wrappers = /^(?:\$\s*)?(?:corepack\s+)?/i;

export function classifyCommandReference(text: string): CommandReferenceKind {
  const trimmed = text.trim().replace(wrappers, "");
  if (!trimmed) return "unknown";
  if (/^(?:[\w.-]+\.(?:ini|toml|ya?ml|json|md|cfg)|\.[\w.-]+)$/.test(trimmed))
    return "file";
  if (/[<>*]|\$\{[^}]*\}|<[^>]+>/.test(trimmed)) return "template";
  const command = trimmed.replace(/^`|`$/g, "");
  if (
    /^(?:pnpm|npm|yarn|bun)\s+(?:run\s+)?(?:install|ci|test|lint|typecheck|build|format|[a-zA-Z][\w:-]*)\b(?:\s|$)/.test(
      command,
    )
  )
    return "invocation";
  if (/^uv\s+add\s+\S+/.test(command)) return "invocation";
  if (/^uv\s+run\s+python\s+\S+\.py(?:\s|$)/.test(command)) return "invocation";
  if (
    /^uv\s+(?:sync|run\s+(?:pytest|ruff|mypy|pyright|python\s+-m\s+pytest)\b)(?:\s|$)/.test(
      command,
    )
  )
    return "invocation";
  if (/^(?:pytest|ruff|mypy|pyright)\b(?:\s|$)/.test(command))
    return "invocation";
  if (/^(?:make|just)\s+[\w.-]+(?:\s|$)/.test(command)) return "invocation";
  return "unknown";
}
