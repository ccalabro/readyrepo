const secretRules: Array<{ id: string; pattern: RegExp }> = [
  { id: "aws-access-key", pattern: /\bAKIA[A-Z0-9]{16}\b/g },
  { id: "github-token", pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { id: "openai-token", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  {
    id: "generic-credential",
    pattern:
      /\b(?:api[_-]?key|secret|token|password)\s*[:=]\s*["']?([A-Za-z0-9_\-/+=]{20,})["']?/gi,
  },
];

export function matchedSecretRule(value: string): string | undefined {
  for (const rule of secretRules) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(value)) return rule.id;
  }
  return undefined;
}

export function redactLine(value: string): string {
  for (const rule of secretRules) {
    rule.pattern.lastIndex = 0;
    value = value.replace(rule.pattern, `<redacted: matches ${rule.id}>`);
  }
  return value;
}

export function redactText(value: string): string {
  return value.split(/\r?\n/).map(redactLine).join("\n");
}

export function sanitizeRawReport(value: unknown): unknown {
  if (typeof value === "string") return redactText(value);
  if (Array.isArray(value)) return value.map(sanitizeRawReport);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        sanitizeRawReport(item),
      ]),
    );
  }
  return value;
}
