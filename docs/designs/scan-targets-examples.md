# Show `--targets` File Examples

- **Author:** Cristian Calabro
- **Status:** Proposed
- **Date:** 2026-11-08

---

## Overview

Add compact JSON and YAML target-file examples to `readyrepo scan --help` and `CLI.md`. Each location will show the same sample data, including required target names and paths and examples of the optional company, role, and commit fields. The examples will explain which filename extension selects each format and that target paths are resolved relative to the target file.

## The Problem

The `scan` command currently describes `--targets` as a YAML or JSON target list. Its help shows a command using `targets.yaml`, and `CLI.md` repeats that command and the option description. Neither location shows the contents of a target file. Users therefore have to infer the nesting, required fields, optional fields, and path base from other documentation or source code.

The parser accepts an optional top-level `company` and requires a nonempty top-level `targets` list. Each target requires `name` and `path`, and may include `role` and `commit`. The parser selects JSON for a `.json` filename and YAML otherwise. Relative target paths are resolved from the directory containing the target file. The help and CLI reference should make these rules clear at the point where users choose the file format and create the file.

## Goals

- Show valid JSON and YAML target-file examples in `readyrepo scan --help` and `CLI.md`.
- Keep the examples identical across both locations and semantically equivalent across formats.
- Demonstrate `company`, required `name` and `path`, and optional `role` and `commit` fields.
- Label the examples `targets.json` and `targets.yml`, explain extension-based format selection, and state that target paths resolve relative to the target file.
- Make example parity and schema validity part of acceptance review.

## Non-Goals

- Change target parsing, validation, or scan behavior.
- Add fields, role values, or new target-file formats.
- Add a snippet generator or other new documentation tooling.
- Change the existing repository path or `--targets` command-line interfaces.

## Open Questions

None. The sample filenames, fields, values, file locations, and parity check are specified below.

## Critical User Journeys (CUJs)

### CUJ 1: Create a targets file from command help

- **Given**: A user wants to scan multiple repositories and has their repository paths.
- **When**: They run `readyrepo scan --help` and choose either `targets.json` or `targets.yml`.
- **Then**: They can copy the corresponding structure, replace the illustrative repository paths and commit pin with their own values, and understand that the paths are resolved from the directory containing the targets file.

### CUJ 2: Create a targets file from the CLI reference

- **Given**: A user is reading `CLI.md` before running a multi-repository scan.
- **When**: They follow the JSON or YAML example and use `readyrepo scan --targets <file>`.
- **Then**: The documented examples have the same shape and behavior as those shown by the installed command's help.

## Technical Plan (Architecture)

Keep target parsing and scan behavior unchanged. Add the JSON and YAML file examples to the existing `scan` command help text in `src/cli.ts`, alongside the current command examples. Add matching labeled examples to the `scan` section of `CLI.md`. Explain beside the examples that `.json` selects JSON, other extensions are parsed as YAML, and each target path is resolved relative to its file.

Use a top-level `company` and a `targets` list with two entries named `api` and `web`. The entries use relative paths `../repos/acme-api` and `../repos/acme-web` and supported roles `api` and `web`. The `api` entry includes the illustrative full commit string `0123456789abcdef0123456789abcdef01234567`. Tell users to replace it with the target repository's `HEAD` commit at the time they run the scan, because the scanner compares the supplied value exactly.

The examples must appear in both the runtime help and the documentation, so some duplication is unavoidable. Keep the snippets identical in both places, and add a focused CLI documentation test that captures `scan --help`, extracts the labeled JSON and YAML samples, confirms the copies in `CLI.md` match, and validates all four samples with the existing target-file parser. This makes drift visible without introducing a generator or a new runtime component.

Use these exact sample structures in both locations. The commit value is illustrative; users must replace it with the target repository's `HEAD` commit at the time they run the scan.

JSON example (`targets.json`):

```json
{
  "company": "acme",
  "targets": [
    {
      "name": "api",
      "path": "../repos/acme-api",
      "role": "api",
      "commit": "0123456789abcdef0123456789abcdef01234567"
    },
    {
      "name": "web",
      "path": "../repos/acme-web",
      "role": "web"
    }
  ]
}
```

YAML example (`targets.yml`):

```yaml
company: acme
targets:
  - name: api
    path: ../repos/acme-api
    role: api
    commit: 0123456789abcdef0123456789abcdef01234567
  - name: web
    path: ../repos/acme-web
    role: web
```

For both formats, `.json` selects JSON and other extensions are parsed as YAML. Each target's path is resolved relative to the directory containing the targets file.

```mermaid
flowchart LR
  A[readyrepo scan --help] --> B[src/cli.ts help examples]
  C[CLI.md] --> D[matching JSON and YAML examples]
  B -. parity and parser validation .- D
  B --> E[Existing --targets parser]
  D --> E
```

The data flow stays limited to static documentation and the existing parser:

- `src/cli.ts` supplies the examples shown by `readyrepo scan --help`.
- `CLI.md` provides the same examples for readers of the command reference.
- A focused test checks example parity and parsing; it does not scan repositories or call providers.
- `src/targets.ts` continues to own the file schema and path resolution.

## Alternatives Considered

### Show only YAML

- **Pros**: One sample format takes less space in help and is enough for users who choose YAML.
- **Cons**: Users who choose JSON still have to infer the document shape and field names.
- **Reason for Rejection**: Rejected by author: the request is to show both JSON and YAML samples because the parser accepts both formats.

### Show examples only in `CLI.md`

- **Pros**: Keeps the interactive `scan --help` output shorter and puts detailed examples in the longer command reference.
- **Cons**: Users who consult built-in help still do not see how to structure the target file.
- **Reason for Rejection**: Rejected by author: the examples are requested in both `scan --help` and `CLI.md` so they are available at either point of use.

### Generate help and documentation samples from a shared source

- **Pros**: A single source would prevent the examples from drifting between runtime help and documentation.
- **Cons**: It adds a generator, build or documentation wiring, and another piece of tooling to maintain for four short snippets.
- **Reason for Rejection**: Rejected by author: identical snippets plus a focused parity and parser-validity test can detect drift without adding a generator.

## Non-Functional Requirements

This documentation-only change adds no runtime work, provider calls, persistent state, or target repository writes. The test will parse temporary copies of the samples and will not initialize or scan their illustrative paths. The example commit pin must be clearly marked for replacement; if copied unchanged, the existing scanner will reject a target whose `HEAD` does not match it.

## Additional Resources

- `src/targets.ts` — current target file schema, format selection, and path resolution.
- `src/cli.ts` — current `scan` help text.
- `CLI.md` — current command reference.
- `test/phase1-targets.test.ts` — current tests for target file parsing.

## Future Improvements

Revisit a shared source or generator only if the examples grow or parity failures become frequent. The focused test is sufficient for the current small set of examples.

## Detailed Implementation Plan

### Implementation Phases and Checkpoints

1. **Phase 1 — Add the examples:** Update `src/cli.ts` and `CLI.md` with the exact JSON and YAML samples above, the labels, format note, relative-path note, and commit replacement note. **Checkpoint:** Run `corepack pnpm build`, inspect `corepack pnpm exec node dist/cli.js scan --help`, and confirm the help examples match the `CLI.md` examples.
2. **Phase 2 — Add regression coverage:** Update `test/phase1-cli.test.ts` with the parity and parser-validity test. **Checkpoint:** Run `corepack pnpm exec vitest run test/phase1-cli.test.ts` and confirm it passes.
3. **Phase 3 — Final verification:** Run the full lint, typecheck, and test commands; run the scanner with output directed outside the repository; and review Git status and changed files. **Checkpoint:** All commands complete, target-path checks pass, and no generated files or secrets are included in the changes.

### Target Files to Create/Modify

#### 1. `src/cli.ts` (Modify; Phase 1)

- **Type / Scope**: Commander help text for the `scan` command.
- **Proposed Changes**: Extend the existing `.addHelpText("after", ...)` section with the exact JSON and YAML sample structures in the Technical Plan. Use these exact labels in both help and `CLI.md`: `JSON example (targets.json):`, `YAML example (targets.yml):`, and `Path behavior:`. State that `.json` selects JSON and other extensions are parsed as YAML; each target path is relative to the directory containing the targets file. Say to replace the illustrative commit with the target repository's `HEAD` commit at the time the scan is run, because the scanner compares the supplied value exactly.

#### 2. `CLI.md` (Modify; Phase 1)

- **Type / Scope**: User-facing command reference.
- **Proposed Changes**: In the `scan` section, after the existing command examples and before the options table, add JSON and YAML code blocks immediately after the exact labels `JSON example (targets.json):` and `YAML example (targets.yml):`, followed by `Path behavior:` and the explanatory sentence. Copy the exact sample structures and explanatory text used in the CLI help. State that `.json` files are parsed as JSON, other extensions are parsed as YAML, and each target's path is resolved relative to the file containing the list. Tell users to replace the illustrative commit with the target repository's `HEAD` commit at the time they run the scan.

#### 3. `test/phase1-cli.test.ts` (Modify; Phase 2)

- **Type / Scope**: CLI documentation regression test.
- **Proposed Changes**: Add a focused test that captures output from `runCli(["scan", "--help"])` and reads `CLI.md`. Extract help JSON between `JSON example (targets.json):` and `YAML example (targets.yml):`; extract help YAML between `YAML example (targets.yml):` and `Path behavior:`. In `CLI.md`, extract the `json` and `yaml` fenced blocks immediately following the same labels. Strip only surrounding whitespace and Markdown fences. Write each of the four extracted samples to temporary `targets.json` or `targets.yml` files in one temporary directory and call the existing `parseTargetsFile()` function. Assert that the JSON and YAML parse results are equal across help and documentation, and that the parsed result has company `acme`, targets `api` and `web`, paths resolved as `resolve(tempDir, "../repos/acme-api")` and `resolve(tempDir, "../repos/acme-web")`, roles `api` and `web`, and the example commit string on `api`. Remove the temporary directory in the existing `afterEach` cleanup. The test must not initialize or scan the example repository paths.

### Verification Plan

- **Build**: `corepack pnpm build` (Phase 1 checkpoint).
- **Unit Tests**: `corepack pnpm test`, including the help/documentation parity and parser-validity test.
- **Static Analysis & Formatting**: `corepack pnpm lint` and `corepack pnpm typecheck`.
- **Manual Help Review**: Run `corepack pnpm exec node dist/cli.js scan --help`; confirm both labeled examples are readable, the explanatory notes are present, and command options remain visible.
- **Scanner Check**: Create an output directory outside the repo with `scan_output=$(mktemp -d)`, then run `corepack pnpm exec node dist/cli.js scan . --fail-on high --out "$scan_output"`. Inspect `$scan_output/readyrepo/scan-output/findings.json` and `$scan_output/readyrepo/scan-output/raw/harness-score.json`; confirm neither contains the repository's absolute path.
- **Workspace Review**: Check `git status --porcelain` and inspect changed files for generated files or secrets. Keep private brainstorm and review artifacts outside the repository.

---

_Drafted with EGM_
