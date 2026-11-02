import { describe, expect, it } from "vitest";
import {
  isSafeVerificationCommand,
  matchesCommandEvidence,
  matchesFileEvidence,
  parseVerificationRows,
  repositoryKeyForLocation,
} from "../scripts/verify-examples.mjs";

describe("example verification script", () => {
  it("parses escaped table delimiters inside verification commands", () => {
    const rows = parseVerificationRows(
      [
        "| # | Claim | Where | Command / file | Result |",
        "|---|---|---|---|---|",
        "| 1 | A check | AIR-H1 | `rg -n 'foo\\|bar' file` | `foo` |",
      ].join("\n"),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      location: "AIR-H1",
      commandOrFile: "`rg -n 'foo|bar' file`",
      result: "`foo`",
    });
  });

  it("allows read-only ripgrep commands and rejects shell execution or writes", () => {
    expect(isSafeVerificationCommand("rg -n 'foo' file | rg -v bar")).toBe(
      true,
    );
    expect(isSafeVerificationCommand("rg 'foo|bar' file | rg -v baz")).toBe(
      true,
    );
    expect(isSafeVerificationCommand("node -e 'process.exit(0)'")).toBe(false);
    expect(isSafeVerificationCommand("rg foo file > result.txt")).toBe(false);
    expect(isSafeVerificationCommand("rg foo file; rm -rf .")).toBe(false);
    expect(isSafeVerificationCommand("rg foo file & rm -rf .")).toBe(false);
  });

  it("accepts a recorded excerpt that was truncated at the evidence limit", () => {
    expect(
      matchesFileEvidence(`${"x".repeat(118)}…more`, `${"x".repeat(118)}…`),
    ).toBe(true);
    expect(
      matchesFileEvidence(`${"x".repeat(118)} and more`, "x".repeat(118)),
    ).toBe(true);
    expect(matchesFileEvidence("different source", "expected excerpt")).toBe(
      false,
    );
  });

  it("accounts for Markdown emphasis and single-file ripgrep prefixes", () => {
    expect(
      matchesCommandEvidence(
        "saleor/account/tests/__init__.py",
        "saleor/account/tests/**init**.py",
      ),
    ).toBe(true);
    expect(
      matchesCommandEvidence(
        "51:!.env.template",
        ".gitignore:51:!.env.template",
      ),
    ).toBe(true);
  });

  it("routes cross-repository evidence to its named target", () => {
    expect(repositoryKeyForLocation("cross-repo · AIX-L1 (api)")).toBe("api");
    expect(repositoryKeyForLocation("cross-repo · AIX-L1 (web)")).toBe("web");
  });
});
