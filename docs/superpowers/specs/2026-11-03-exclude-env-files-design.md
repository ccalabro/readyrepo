# Exclude Environment Files from Repository Discovery

## Goal

Do not open or send any repository file whose basename begins with `.env` during provider-assisted discovery. Continue identifying dependencies and service connections from manifests, source imports and references, infrastructure/config files, and documentation.

## Behavior

- Treat every `.env*` file as withheld, including `.env.example`, `.env.sample`, `.env.local`, `.env.production`, and `.envrc`.
- Apply the exclusion before `RepoContext.readText` so values and variable names are not read by the provider-input selector.
- Keep `.env*` paths out of the repository graph as defense in depth.
- Continue recognizing environment variable identifiers when they appear in eligible source, configuration, or documentation files.
- Update privacy documentation to say that `.env*` files are excluded entirely.

## Non-goals

- Add an opt-in flag for environment-template names.
- Change scanning or send-allowlist behavior for other files.
- Claim that detected dependencies or service references prove runtime or production usage.
