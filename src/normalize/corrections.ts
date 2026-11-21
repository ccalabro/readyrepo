import { inspectCi } from "../facts/ci.js";
import type { RepoContext } from "../facts/repoContext.js";
import type { FileEvidence, Finding } from "../findings/schema.js";
import { redactLine } from "../security/redaction.js";

export async function applyCorrections(
  findings: Finding[],
  context: RepoContext,
): Promise<Finding[]> {
  const corrected = findings.map((finding) => ({ ...finding }));
  const files = await context.listFiles();
  const readme = files.find(
    (path) =>
      !path.includes("/") && /^readme\.md$/i.test(path) && path !== "README.md",
  );
  if (readme) {
    const index = corrected.findIndex(
      (finding) =>
        finding.source.scanner === "harness-score" &&
        finding.source.check === "CTX-07",
    );
    if (index >= 0) {
      const firstLine =
        (await context.readText(readme))?.split(/\r?\n/, 1)[0] ?? "";
      const evidence: FileEvidence = {
        kind: "file",
        path: readme,
        line: 1,
        ...(firstLine ? { excerpt: redactLine(firstLine).slice(0, 120) } : {}),
      };
      const original = corrected[index];
      if (original)
        corrected[index] = {
          ...original,
          contested: { by: "readyrepo", evidence: [evidence] },
        };
    }
  }

  const ci = await inspectCi(context);
  const hasScopedRules = files.some((path) =>
    /^(?:\.cursor\/rules\/.*\.mdc|\.windsurf\/rules\/.*\.md|\.continue\/rules\/.*\.md|\.github\/instructions\/.*\.md|\.agents\/rules\/.*\.md|\.claude\/rules\/.*\.md|\.clinerules)$/i.test(
      path,
    ),
  );
  for (let index = 0; index < corrected.length; index += 1) {
    const finding = corrected[index];
    if (finding?.source.scanner !== "harness-score") continue;
    if (
      ["CTX-04", "CTX-05", "CTX-06"].includes(finding.source.check) &&
      !hasScopedRules
    ) {
      corrected[index] = {
        ...finding,
        assessment: {
          verdict: "not-applicable",
          reason:
            "No rule files exist in the scoped repository inventory, so rule metadata, applicability, and size checks do not apply.",
          evidence: [
            {
              kind: "absence",
              command:
                "rg --no-messages --files --hidden -g '!.git/**' | rg '^(?:\\.cursor/rules/.*\\.mdc|\\.windsurf/rules/.*\\.md|\\.continue/rules/.*\\.md|\\.github/instructions/.*\\.md|\\.agents/rules/.*\\.md|\\.claude/rules/.*\\.md|\\.clinerules)$'",
              result: "(no output)",
            },
          ],
        },
      };
    } else if (
      finding.source.check === "CI-01" &&
      ci.files.length > 0 &&
      !finding.assessment
    ) {
      corrected[index] = {
        ...finding,
        assessment: {
          verdict: "false-positive",
          reason:
            "Supported checked-in CI files exist in the scoped inventory; this establishes configuration presence, not test execution.",
          evidence: ci.files.map((path) => ({
            kind: "file" as const,
            path,
            line: 1,
          })),
        },
      };
    } else if (finding.source.check === "CI-02" && ci.tests === "present") {
      corrected[index] = {
        ...finding,
        assessment: {
          verdict: "false-positive",
          reason:
            "Active checked-in CI script contains a recognized test invocation; the original scanner lead is retained for review.",
          evidence: ci.evidence,
        },
      };
    } else if (
      finding.source.check === "CI-01" &&
      !finding.assessment &&
      ci.tests === "absent" &&
      ci.files.length === 0
    ) {
      corrected[index] = {
        ...finding,
        assessment: {
          verdict: "supported",
          reason:
            "No supported checked-in CI file exists in the scoped repository inventory; hosted checks are not assessed.",
          evidence: ci.evidence,
        },
      };
    }
  }
  return corrected;
}
