# Provider validation

The automated suite uses recorded structured responses and the AI SDK mock model. It needs no API keys and never calls a real provider. See `test/phase3-cli.test.ts` and `test/phase5-plan.test.ts` for end-to-end generation coverage.

Maintainer-authorized live OpenAI smoke runs were also performed separately. Their private repository inputs, generated documents, logs, and usage records stay outside this source repository. This page does not publish those materials or imply live coverage for every provider/model. Anthropic and xAI have preview and recorded-response coverage; no live smoke result for them is claimed here.

## Run your own preview

With readyrepo installed, choose the provider and an explicit model ID:

```sh
readyrepo docs /path/to/public-or-synthetic-repo --via api \
  --provider openai --model YOUR_MODEL_ID --dry-run --out /tmp/readyrepo-provider-review
```

A preview needs no key and sends nothing. For an intentional live run, configure the provider key outside the target, remove `--dry-run`, and approve the interactive prompt. Use `--yes` only when you intend a script to send the selected text. The same pattern applies to `agents` and `plan`.

Record the commit, provider/model, command, outcome, input/output usage, warnings, and dropped claims in an external review folder. Read the generated files and validate diagrams as well as exit codes. Do not infer cost if the provider does not supply it, and never record keys or private source in a public issue.

Successful generation and valid citations do not prove semantic correctness or better agent performance. See [Getting started](getting-started.md) and [Privacy](privacy.md).
