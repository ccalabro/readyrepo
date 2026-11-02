# Real provider runs

These rows are reserved for runs made by Cristian with his own provider keys. No real provider call was made while implementing Phase 3.

| Provider  | Model         | Fixture     |  Input tokens | Output tokens |          Cost | Date          |
| --------- | ------------- | ----------- | ------------: | ------------: | ------------: | ------------- |
| OpenAI    | [PLACEHOLDER] | `ts-strong` | [PLACEHOLDER] | [PLACEHOLDER] | [PLACEHOLDER] | [PLACEHOLDER] |
| Anthropic | [PLACEHOLDER] | `ts-strong` | [PLACEHOLDER] | [PLACEHOLDER] | [PLACEHOLDER] | [PLACEHOLDER] |
| xAI       | [PLACEHOLDER] | `ts-strong` | [PLACEHOLDER] | [PLACEHOLDER] | [PLACEHOLDER] | [PLACEHOLDER] |

Run each after building locally and setting only that provider's environment variable. Replace the model placeholder with a model ID you select; readyrepo has no recommended default.

```sh
OPENAI_API_KEY="$OPENAI_API_KEY" node dist/cli.js docs test/fixtures/ts-strong --provider openai --model <openai-model-id> --yes --out /tmp/readyrepo-openai-run
ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY" node dist/cli.js docs test/fixtures/ts-strong --provider anthropic --model <anthropic-model-id> --yes --out /tmp/readyrepo-anthropic-run
XAI_API_KEY="$XAI_API_KEY" node dist/cli.js docs test/fixtures/ts-strong --provider xai --model <xai-model-id> --yes --out /tmp/readyrepo-xai-run
```

Copy the actual provider, model ID, fixture, token counts, cost and date from each run into the table. Do not record or commit API keys.
