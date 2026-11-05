# Hybrid repository onboarding docs design

## Intent

Make `readyrepo docs` produce useful, reviewable architecture and onboarding drafts from large repositories. The current prompt selection overweights README files, can miss integrations mentioned only in source or configuration, and the `FIRST_WEEK.md` title does not explain the document's audience or purpose.

## Goals

- Find external services from documentation, manifests, imports, environment variable names, and configuration, including services such as Databricks that may not appear in a root README.
- Select a balanced set of documentation, source, and configuration evidence within the existing provider prompt limit.
- Build a useful module diagram from maintained repository files and their local imports, excluding generated and ignored files.
- Generate an onboarding document whose intended reader and use are explicit.
- Preserve privacy filtering, citation verification, the dry-run preview, and one provider request per generation.

## Non-goals

- Execute repository code, install packages, or make network calls during inventory or graph construction.
- Claim that a keyword or dependency proves a service is active in production.
- Build a complete language server, compiler, or runtime dependency graph.
- Change the `agents` or `plan` command behavior as part of this work.

## Approaches

1. Documentation-first ranking would follow repository guides and linked pages. It is inexpensive and gives existing documentation more weight, but misses integrations documented only in source or configuration.
2. A source graph alone would follow imports, manifests, and configuration. It can expose code structure and service clients, but may overlook human-maintained explanations and operational knowledge.
3. The selected hybrid builds a local inventory and lightweight graph from eligible files, seeds it with repository documentation, and expands selection through links, imports, manifests, configuration, and service indicators. This combines documented intent with code evidence while keeping file selection deterministic and local.

## Design

1. Build the inventory from the same redacted, allowlisted, non-credential files eligible for provider input. Exclude git-ignored and generated content, including framework build directories such as `.next`.
2. Extract lightweight metadata: document headings and relative links; package/dependency names; environment variable identifiers; service SDK/import names; and local source imports. Support clear patterns in JavaScript/TypeScript and Python first, while keeping manifests and documentation language-independent. Treat unmatched or dynamic imports as unknown rather than inventing edges.
3. Represent files/components and discovered service candidates as graph nodes. Add edges for documentation links, local imports, package ownership, and source/config references to service candidates. Retain the exact file and line evidence for each edge or service candidate.
4. Select inputs from documentation seeds and graph neighbors. Use diversity limits so README files cannot consume the prompt: include repository guides and linked docs, plus source/config evidence for components and detected services. Always keep cited findings and service-candidate evidence ahead of low-relevance files. Keep the 32,000-character prompt cap and show selected categories and truncation in `--dry-run`.
5. Send the compact graph summary, service candidates with cited evidence, findings, and selected excerpts in the existing single structured provider call. Require the model to distinguish a detected reference from a confirmed runtime integration; validate every output citation as today.
6. Render `ARCHITECTURE.md` with a maintained-source module diagram, principal flows, and an external-services section grounded in the service-candidate evidence. Replace `FIRST_WEEK.md` with `ONBOARDING.md` for a new engineer or coding agent, with verified setup, a purposeful reading order, and small evidence-based starter tasks. Label unknown ownership/contact information as a human-filled placeholder.

## Constraints and trade-offs

- The inventory remains local and deterministic; provider data is still explicitly reviewed through `--dry-run` and interactive confirmation.
- Lightweight static parsing will miss dynamic imports and indirect integrations. The output must say when evidence supports only a reference or candidate, and must not assert production use without evidence.
- A fixed prompt budget means not every file can be sent. Balanced category selection and the evidence graph should improve coverage; the dry-run remains the review surface for the exact files and prompt size.
- The renderer and CLI documentation must identify `ONBOARDING.md` as the guide for new contributors/agents and state where it is written.

## Open to the builder

- Choose the simplest maintained-file filters and parser patterns that fit the current repository context APIs.
- Choose concise graph and service-candidate representations that fit the prompt budget without losing source paths and line evidence.
- Keep unsupported languages and ambiguous service references explicit as unknowns rather than adding heavy parser dependencies.
