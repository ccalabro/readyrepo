# Showcase assets

- `readyrepo-overview.html`: editable diagram source; loads the public Geist stylesheet from Google Fonts.
- `readyrepo-overview.svg`: portable README diagram exported from that HTML.
- `readyrepo-social.png`: 2400 × 1264 social image exported from the same source.
- `readyrepo-demo.mp4`: 136-second, narrated 1920 × 1080 command walkthrough, with captions.
- `readyrepo-demo.srt` / `readyrepo-demo.vtt`: separate subtitle files.
- `readyrepo-demo-cover.jpg`: video cover image.
- `demo/`: narration, scenes, look, and settings used to render the video.
- `style-guide.md`: project palette and typography decisions.

The video opens by defining readyrepo and showing the outcomes for engineering teams and consultants: evidence to review, a proposed plan, and repository guidance. It gives a walkthrough roadmap, then shows npm/npx installation before any command explanation. The command sequence is `scan` → multi-repository scan → `explain` → `plan` → `agents` → `docs`, followed by a call to try readyrepo on one repository. Scan and plan remain the main technical story.

The walkthrough includes targets files, one-plan-per-target behavior, and coding-agent versus API generation. Commands use the installed `readyrepo` executable. The diagram provides a compact scan → explain → plan overview.

This is an illustrated release walkthrough with example repository names and shortened output, not a screen recording or a live API run. npm publication is still pending; installed-command checks use a locally packed tarball. The plan segment shows the engineering default: implementation steps, acceptance criteria, prerequisites and effort estimates. `--style roadmap` remains available for calendar windows, and `--from` can reuse a matching clean per-repository saved scan. Planning still takes one target rather than the combined multi-repository report. See the first-run guide for current usage. No private client input or agent-performance result is shown.

## Rebuild the video

The video was made with [explainroo](https://github.com/vincentsch/explainroo), using local Kokoro narration and local rendering. Requires Node.js 20.11+, Chrome/Chromium, and ffmpeg. The first setup downloads speech models. No provider key or paid service is needed.

Copy the video sources to an external workspace to keep generated caches out of this repository:

```sh
mkdir -p /tmp/readyrepo-video
cp -R docs/media/demo/. /tmp/readyrepo-video/
npx --yes explainroo@0.6.1 doctor --fetch
npx --yes explainroo@0.6.1 voice /tmp/readyrepo-video
npx --yes explainroo@0.6.1 check /tmp/readyrepo-video --view-width 854
npx --yes explainroo@0.6.1 sheet /tmp/readyrepo-video
npx --yes explainroo@0.6.1 render /tmp/readyrepo-video
npx --yes explainroo@0.6.1 verify /tmp/readyrepo-video
```

Output is under `/tmp/readyrepo-video/out/`. Inspect the frames and checks before replacing the checked-in assets. Configure `EXPLAINROO_FFMPEG` and `EXPLAINROO_FFPROBE` if those programs are not on PATH. Do not run upload or publishing commands as part of a rebuild.

## Rebuild the diagram

The diagram uses [diagram-design](https://github.com/cathrynlavery/diagram-design). Its self-check and geometry checks passed. With that skill installed, run its `scripts/export_svg.py` with `--system-fonts` (portable SVG, font fallback allowed) and `scripts/export_png.py` at scale 2 against `readyrepo-overview.html`. The PNG requires Python Playwright and an available Chromium browser. The HTML is the source of truth; keep its accessible title/description when editing.

The readyrepo-created assets are under Apache-2.0. The bundled Geist files retain their SIL Open Font License and notice in `demo/assets/fonts/LICENSE.txt`. The tools have their own licenses; their source code and model weights are not vendored here. The PNG and video render Geist directly. The portable SVG declares Geist but falls back if the font is not installed, so the README uses the PNG for a consistent appearance. Nothing has been uploaded or posted.
