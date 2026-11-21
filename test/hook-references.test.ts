import { describe, expect, it } from "vitest";
import { extractHookScriptPaths } from "../src/normalize/hookReferences.js";

describe("hook script reference extraction", () => {
  it.each([
    ["command -v tool >/dev/null 2>&1 && tool gate || true", [], true],
    ["python scripts/gate.py >/dev/null 2>&1", ["scripts/gate.py"], true],
    ['bash "scripts/check gate.sh"', ["scripts/check gate.sh"], true],
    ["./scripts/gate.sh", ["scripts/gate.sh"], true],
    ["node scripts/check.js", ["scripts/check.js"], true],
    ["python " + "$" + "{HOOK_SCRIPT}", [], false],
    ["python $(lookup-hook)", [], false],
    ["bash scripts/gate.sh <<EOF", [], false],
    ["bash scripts/gate.sh && for item in x; do echo $item; done", [], false],
  ] as const)(
    "extracts only literal script paths from %s",
    (command, paths, complete) => {
      expect(extractHookScriptPaths(command)).toEqual({ paths, complete });
    },
  );
});
