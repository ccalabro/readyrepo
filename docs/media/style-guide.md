# readyrepo showcase style

Matches [ccalabro.dev](https://www.ccalabro.dev/), selected by Cristian. Sampled the rendered homepage and `/assets/index-BUIFh4yf.css` on 2026-11-21. This project-local guide leaves installed skill defaults unchanged.

| Role              | Value     | Source                                                |
| ----------------- | --------- | ----------------------------------------------------- |
| Paper             | `#ffffff` | Site light background                                 |
| Secondary surface | `#f8fafc` | `--bg-alt`                                            |
| Ink               | `#0f172a` | Body and heading computed color                       |
| Muted             | `#475569` | `--text-muted`                                        |
| Accent            | `#2563eb` | Primary button computed background / `--brand-strong` |
| Decorative rule   | `#cbd5e1` | `--border-strong`                                     |
| Essential arrows  | `#64748b` | Site slate palette; readable on white                 |

Use white surfaces, slate typography, blue emphasis, rounded corners, and generous whitespace. Do not add decorative gradients or shadows. The site intentionally uses pure white, so the showcase keeps it.

## Brand fidelity receipt

- Heading: **Geist 600**, exact family and weight. Body: **Geist 400**, exact family and weight. The diagram also uses Geist 600 for node names.
- Site font source: `https://www.ccalabro.dev/fonts/geist-latin-{400,500,600}-normal.woff2`. The video bundles those exact files with their SIL Open Font License notice.
- Diagram font source: the public [Geist stylesheet](https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap). Browser inspection confirmed the Latin 400/600 faces loaded and the heading resolves to Geist. No serif substitution is used.
- Technical labels use the site's CSS system-monospace stack in the diagram. No rendered code element was present on the sampled homepage, so this role is a deliberate fallback, not an exact observed font match. The video retains explainroo's bundled technical font for terminals.
- README/social PNG and video preserve the rendered typography. The portable SVG can use a platform fallback when Geist is unavailable; the README embeds the PNG.
- Ink, muted text, and the strong blue accent exceed 4.5:1 on white. Decorative borders are not used as the sole carrier of meaning.

The diagram shows optional routes, not automatic execution of all generators. Local agent drafts use repository facts directly. The video uses shortened, illustrated command output. Neither asset includes private client material, invented scanner scores, or agent-performance claims.
