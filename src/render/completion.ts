export function renderCompletion(
  title: string,
  files: string[],
  next: string,
): string {
  return `${title}\n${files.map((path) => `- ${path}`).join("\n")}\n\nNext: ${next}\n`;
}
