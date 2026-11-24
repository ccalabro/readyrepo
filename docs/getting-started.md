# Your first readyrepo review

Use `scan` to review repositories, `explain` to understand a finding, and `plan` to turn the evidence into proposed work. Agent instructions and onboarding docs are optional follow-ups.

Examples assume Git repositories at `./api` and `./web`. Replace those paths with your own. Keep the output directory external to the repositories you are reviewing.

## 1. Install from npm

Requires Node.js 20 or newer:

```sh
npm install --global readyrepo
readyrepo --version
readyrepo --help
```

Prefer a one-off command? Use npx instead:

```sh
npx readyrepo scan ./api --out /tmp/readyrepo-review
```

Throughout this guide, `readyrepo` means the installed executable. Replace it with `npx readyrepo` if you prefer npx. No clone, build step, or pnpm is needed to use a published package.

> **npm release pending:** these installation commands apply once readyrepo is published. To run the current source before release, use [developer setup](../CONTRIBUTING.md#develop-locally).

## 2. Scan one repository or several

### Start with one repository

```sh
readyrepo scan ./api --format json,md,verification --out /tmp/readyrepo-review
```

Open `/tmp/readyrepo-review/api/scan-output/summary.md`. It separates open leads from dismissed findings and proposes a work order. `findings.json` holds structured evidence; `verification.md` provides evidence rows for review. Follow the evidence before treating a finding as confirmed. Effort estimates can overlap.

### Review several repositories together

```sh
readyrepo scan ./api ./web --format json,md,verification --out /tmp/readyrepo-review
```

Start with `/tmp/readyrepo-review/summary.md` for the combined review and `/tmp/readyrepo-review/index.json` for target outcomes. Each repository still has its own `scan-output/` folder. Cross-repository findings appear in the combined report and `cross-repo.json`.

For a repeatable client or team review, save `targets.yaml` alongside the repository directories:

```yaml
company: acme
targets:
  - name: api
    path: ./api
    role: api
  - name: web
    path: ./web
    role: web
```

```sh
readyrepo scan --targets targets.yaml --out /tmp/readyrepo-review
```

Paths in the file resolve relative to the targets file; positional paths resolve from your shell's current directory. Targets can also specify an exact expected commit. See [the full targets reference](../CLI.md#targets-file).

Scanning reads files and Git metadata without executing target code or making provider requests. Add `--fail-on high` for a CI gate on actionable High or Critical findings. Exit 1 means the threshold was reached; a partial multi-target failure returns 4 and is recorded in `index.json`.

## 3. Explain findings and plan the work

### Inspect a finding before acting

Copy an ID from the current report; replace the example ID below:

```sh
readyrepo explain AIR-M1 --out /tmp/readyrepo-review/api/scan-output
```

`explain` prints the observation, assessment, evidence, reproduction steps, and remediation. It reads saved `findings.json` and does not rescan. Its `--out` points directly at the folder containing that file. Other commands treat `--out` as a root and append the repository name.

### Prepare a plan with your coding agent

```sh
readyrepo plan ./api --via agent --out /tmp/readyrepo-review
```

Open `/tmp/readyrepo-review/api/work-plan/AGENT_PROMPT.md`, give it to your coding agent with access to `./api`, and have it follow the instructions. This is **only a prompt**, not a generated plan. readyrepo needs no provider key for this route; your agent uses its own model and permissions.

The default engineering plan starts with up to three tasks, followed by an ordered backlog. Each task has finding references, cited evidence, implementation steps, acceptance criteria, prerequisites, and an engineer-day effort range. Documented validation commands include their working directory and source; readyrepo does not execute them. Unresolved findings become verification work, while remediation requires supported findings. Review each draft before implementation.

### Reuse the findings you reviewed

```sh
readyrepo plan ./api --from /tmp/readyrepo-review/api/scan-output/findings.json \
  --via agent --out /tmp/readyrepo-review
```

`--from` skips the readiness scan and retains that report's finding IDs. You can pass the `scan-output` directory instead of the file. Both the recorded scan and current checkout must be clean, with matching repository name and commit; scan to an external directory. If you have uncommitted changes, omit `--from` to plan from a fresh scan, or commit/stash them and create a new clean scan. Existing reports cannot reliably identify dirty contents. Combined reports are not accepted. A scan timestamp and file digest identify the saved input in the prompt or API generation record.

### Choose a consulting roadmap

```sh
readyrepo plan ./api --style roadmap --via agent --out /tmp/readyrepo-review
```

`--style roadmap` retains justified 30/60/90-day windows; later windows may remain empty. Both styles work through a coding agent or direct API generation, and both accept `--from`.

### Generate a finished plan through an API

Configure the provider key in your environment or secret manager. Do not put it in the target repository or a checked-in command:

| Provider    | Required key variable |
| ----------- | --------------------- |
| `openai`    | `OPENAI_API_KEY`      |
| `anthropic` | `ANTHROPIC_API_KEY`   |
| `xai`       | `XAI_API_KEY`         |

Choose an explicit model ID, then preview without a key or a provider call:

```sh
readyrepo plan ./api --via api \
  --provider openai --model YOUR_MODEL_ID --dry-run \
  --out /tmp/readyrepo-review
```

Review the selected files and findings. For direct generation, remove `--dry-run` and approve the interactive confirmation. A script must use `--yes` to authorize sending:

```sh
readyrepo plan ./api --via api \
  --provider openai --model YOUR_MODEL_ID --yes \
  --out /tmp/readyrepo-review
```

This writes `api/work-plan/work-plan.md` and `WORK_PLAN_GENERATED.md`. The generation record includes usage, provider warnings, and dropped evidence or unsupported tasks. Live provider charges and data-handling terms apply; see [privacy details](privacy.md).

### Plan repositories individually

`scan` accepts several paths or a targets file. **`plan` takes one target per invocation**:

```sh
readyrepo plan ./api --via agent --out /tmp/readyrepo-review
readyrepo plan ./web --via agent --out /tmp/readyrepo-review
```

There is no combined multi-repository plan command. Planning rescans each target unless `--from` selects that repository's matching clean saved scan; it does not load the saved combined report. Use the combined scan to decide which repository needs attention, then generate and review that repository's plan. The scan summary also provides a deterministic work order without AI.

## 4. Draft agent instructions and documentation

### Draft local agent instructions

```sh
readyrepo agents ./api --no-llm --out /tmp/readyrepo-review
```

Review `api/agents/AGENTS.md` and `CLAUDE.md`. These drafts use repository facts and documented project commands without calling an AI provider or executing the commands. Assisted agent generation is also available with `--via agent` or `--via api`.

### Draft onboarding and architecture docs

```sh
readyrepo docs ./api --via agent --out /tmp/readyrepo-review
```

Give `api/docs/onboarding/AGENT_PROMPT.md` to your coding agent. It creates onboarding and architecture documents in its own workspace. The prompt file itself is not a finished document.

For direct API generation, use the same key, preview, and consent flow as `plan`:

```sh
readyrepo docs ./api --via api \
  --provider openai --model YOUR_MODEL_ID --dry-run \
  --out /tmp/readyrepo-review
```

Remove `--dry-run` after reviewing selection, then approve the confirmation or supply `--yes` for an intentional scripted request. API output includes `ONBOARDING.md` and `ARCHITECTURE.md`; `--decisions` optionally requests inferred decision records. Preview roles and truncation notices help you see which source context is included.

## 5. Find and review the output

All generators use the same output root. Files below appear only when you request the corresponding command and mode:

```text
/tmp/readyrepo-review/
└── api/
    ├── scan-output/
    │   ├── summary.md                  ← start here after a scan
    │   ├── findings.json
    │   ├── verification.md             ← requires --format verification
    │   └── raw/harness-score.json
    ├── agents/
    │   ├── AGENTS.md                   ← local or API draft
    │   ├── CLAUDE.md
    │   ├── GENERATED.md                ← API generation record
    │   └── AGENT_PROMPT.md             ← coding-agent mode only
    ├── docs/onboarding/
    │   ├── ONBOARDING.md               ← API draft
    │   ├── ARCHITECTURE.md
    │   ├── DECISIONS.md                ← API --decisions only
    │   └── AGENT_PROMPT.md             ← coding-agent mode only
    ├── GENERATED.md                    ← docs API generation record
    └── work-plan/
        ├── work-plan.md                ← API draft
        ├── WORK_PLAN_GENERATED.md      ← plan API generation record
        └── AGENT_PROMPT.md             ← coding-agent mode only
```

A dry-run writes none of these files. Existing outputs from earlier commands may still be present; a prompt or older draft is not evidence that a new API call succeeded. Check the command result and generation record.

Review source citations, commands, suggested tasks, and dropped claims before adopting any generated file. Plans distinguish verification work from supported remediation. An empty suggested-fix list is valid when no finding is supported.

## Common questions

**Why did a scan return 1?** With `--fail-on`, it reached the severity threshold. Read the report. It does not mean the scan crashed.

**Why is there only `AGENT_PROMPT.md`?** You chose `--via agent`. Use that prompt with your coding agent, or choose `--via api` for direct generation.

**Why are no API files present?** Inspect stderr for a missing key, missing confirmation, provider error, or output validation failure. readyrepo reports an error instead of treating the prompt as a generated document.

**Does this modify my repository?** Keep `--out` external, as above. Target writes require `agents --write` or API `docs --write`; replacing existing target files also requires `--force`. Review external drafts first.

**Can a scan prove the repository is safe or an agent will perform well?** No. It checks repository facts and surfaces evidence for human review. It does not execute your tests or validate production behavior.

[Full CLI reference](../CLI.md) · [Example self-scan](../examples/readyrepo/) · [README](../README.md)
