# Readable architecture output design

## Intent

Make `readyrepo docs` produce an architecture draft that a new contributor can scan: a compact subsystem diagram with only evidence-backed local import links, plus a short explanation of what static analysis could not establish.

## Goals

- Collapse nested source directories into a small set of recognizable areas.
- Show resolved cross-area imports and avoid inventing relationships.
- Remove the exhaustive provider-context file inventory from `ARCHITECTURE.md`.
- Bound repeated service evidence citations so large repositories do not produce enormous documents.

## Non-goals

- Build a complete runtime or deployment architecture graph.
- Add heavyweight language parsers or execute repository code.
- Change provider context selection or the `GENERATED.md` audit record.

## Approaches

1. Keep the current directory-level Mermaid graph and only remove the context list. This is the smallest change, but leaves an unreadable graph with no useful connections.
2. Generate an LLM-authored architecture diagram. It could express semantic relationships, but would add unsupported edges and require new schema and citation validation.
3. **Selected:** map source packages into recognizable architectural layers and aggregate dependency edges between those layers. Show only cross-layer summaries in the reader-facing diagram; clearly state when no such edges were resolved. Remove the redundant context list and show at most three evidence locations per external-service candidate.

## Design

Use the existing full sendable-file inventory rather than the provider's small prompt selection. Group recognized packages into layers such as frontend, backend API, application core, infrastructure adapters, and runtime/wiring. Treat root-level files inside `src` as individual modules and exclude migration, test, and repository tooling trees. Resolve unambiguous Python module suffixes for applications that add source directories to `sys.path`. Detect a frontend HTTP API client only when it uses `API_BASE` and a literal `/api/` path, and connect it to a Django URL root that includes `api/`. Aggregate links by source and destination layer, label the relationship type, show counts of distinct package-level links, and cap the diagram at eight layer connections. Keep ordering deterministic. Render a short explanatory note when no cross-layer links were found. Preserve the detailed file list in the existing generation audit record, not the reader-facing architecture document.

Cap external-service evidence shown in `ARCHITECTURE.md` at three locations per candidate and indicate how many additional locations were omitted. Keep the candidate language and citations so the reader can inspect representative evidence without flooding the page.

## Constraints

- Use only graph evidence already extracted from maintained, non-generated files.
- Label frontend-to-backend route edges as HTTP API links; label local module edges as imports.
- Do not imply that absence of a static import edge proves runtime independence.
- Keep existing output filenames and provider schema unchanged.
