# `open-mograph`

**Universal After Effects–grade motion graphics engine, 5 Agent Skills, open-source MCP server (`stdio` + HTTP), procedural foley synthesizer, and zero-install Single-HTML runtime.**

[![CI](https://github.com/Chrixtia/open-mograph/actions/workflows/ci.yml/badge.svg)](https://github.com/Chrixtia/open-mograph/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](./LICENSE)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-5%20Published-FF3B1D)](./skills)
[![QA Benchmark](https://img.shields.io/badge/QA%20Benchmark-98%2F100%20PASS-16A34A)](#verified-benchmark-scoreboard)

**Default canvas: `1:1` (`1080×1080`)** unless the user, platform, or a named template specifies otherwise (e.g. `9:16` Shorts/Reels, `16:9` repo launch).

`open-mograph` turns any AI coding assistant, MCP bot, or browser artifact model into an After Effects motion studio—replacing flat slides and dead-stop AI templates with **C¹ through-velocity splines & analytical springs**, **exponential `< 0.01 px` locked optical zoom**, **3-tier axis-snapped velocity blur**, **elevated `Layer3D` shallow-DOF rack focus**, **procedural 48 kHz stereo foley (`whoosh`, `impact`, `ui_tap`, `chime`)**, **declarative Storyboard IR verification**, and an **anti-PowerPoint `0–100` benchmark gate**.

<p align="center">
  <img src="./assets/open-mograph-readme-showcase.gif" alt="Open Mograph: install the toolkit, explore kinetic typography, product motion and data visualization, and discover five agent skills" width="800" />
</p>

> **Try Zero-Install Live Playground:** Open [`playground/index.html`](./playground/index.html) in any browser for 60 fps **Pure 2D iOS Morph Stage**, Editorial Kinetic Type, and Vox Data-Viz scenes with live Speed HUD, WebAudio SFX, and 1-click WebM export (`6.3 KB` gzipped [`open-mograph-html.min.js`](./dist/open-mograph-html.min.js)).

---

## Use With Any AI (Universal 4-Tier Setup Matrix)

Every coding-agent rule, prompt pack, `llms.txt` index, and `.skill` bundle is auto-generated from one source of truth and drift-checked in CI:

| AI Platform / Tool | How to Install or Connect |
| :--- | :--- |
| **Claude Code / Codex / Cursor / Antigravity / Gemini CLI / Windsurf / OpenCode** | `npx skills add Chrixtia/open-mograph` (installs all 5 [`agentskills.io`](https://agentskills.io) skills; repo root also ships auto-synced [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), [`GEMINI.md`](./GEMINI.md), [`.cursor/rules/open-mograph.mdc`](./.cursor/rules/open-mograph.mdc), [`.github/copilot-instructions.md`](./.github/copilot-instructions.md)) |
| **Claude Code Plugin Marketplace** | `/plugin marketplace add Chrixtia/open-mograph` → `/plugin install open-mograph@open-mograph` |
| **Claude Desktop / Claude.ai Projects** | Upload [`dist/open-mograph.skill`](./dist/open-mograph.skill) or paste [`dist/prompt-packs/open-mograph-full.md`](./dist/prompt-packs/open-mograph-full.md) |
| **xAI Grok Build (CLI)** | Run `npx skills add Chrixtia/open-mograph` or use the included [`.grok/workflows/open-mograph.js`](./.grok/workflows/open-mograph.js) workflow + `npx @open-mograph/mcp` |
| **Grok Bot / ChatGPT Connectors / Remote Meta Muse** | Start open-source Streamable HTTP MCP: `npx @open-mograph/mcp --http --port 3333 --token YOUR_SECRET` and connect `http://127.0.0.1:3333/mcp` |
| **ChatGPT Custom GPT / Gemini Gems / Grok Custom Instructions** | Paste [`dist/prompt-packs/open-mograph-lite.md`](./dist/prompt-packs/open-mograph-lite.md) (`3,638` chars — fits strict `<= 7.5k` character limits) |
| **Chat-Only Web AIs (No Node/Remotion)** | Give the model [`llms.txt`](./llms.txt) or [`open-mograph-web-canvas`](./skills/open-mograph-web-canvas/SKILL.md) to emit a single `.html` artifact using `dist/open-mograph-html.min.js` |

---

## 5 Installable Skills (`npx skills add Chrixtia/open-mograph`)

| Skill | Purpose |
| :--- | :--- |
| **[`open-mograph`](./skills/open-mograph/SKILL.md)** | Complete AE physics & 3D motion engine, 8 studio blueprints, Storyboard IR, procedural SFX, and `0–100` QA gate |
| **[`open-mograph-repo-launch`](./skills/open-mograph-repo-launch/SKILL.md)** | Factual 15–30s GitHub repo & SaaS launch trailers (traces every on-screen stat to real codebase files) |
| **[`open-mograph-shorts`](./skills/open-mograph-shorts/SKILL.md)** | Retention-engineered `9:16` (`1080×1920`) YouTube Shorts / Reels / TikTok edits with platform UI safe zones |
| **[`open-mograph-dataviz`](./skills/open-mograph-dataviz/SKILL.md)** | CSV/JSON → Vox-style animated charts (`<KineticChart>`), `<AnimatedCounter>`, and `<MorphPath>` maps |
| **[`open-mograph-web-canvas`](./skills/open-mograph-web-canvas/SKILL.md)** | Zero-install Single-HTML Canvas + WebAudio SFX + 1-click WebM export for chat-only AIs |

---

## 8 Studio Style Blueprints

1. **[OS / Bento / Tall `9:19.5` Phone Macro](./skills/open-mograph/references/styles/01-os-bento-ui.md)** — Seamless `1080×2340` iOS 18 macro traversal, Dynamic Island morphs, cross-app metaphors, elevated `Layer3D` rack-focus bokeh, and no-void keyboard stacking.
2. **[Kinetic Typography & Curved Lyric Flow](./skills/open-mograph/references/styles/02-kinetic-type-lyric.md)** — `<EditorialHeadline>` grotesque + italic serif contrast, `<ScaleSlamText>` (`4.4× → 1×`), `<AutoFitText>`, velocity-driven variable axes, and curved wide-lens `<OpticsCompensation>` walls.
3. **[3D Commercial & Studio Product Launch](./skills/open-mograph/references/styles/03-3d-commercial-product.md)** — `@remotion/three` `RoomEnvironment` PMREM studio reflections, beveled `RoundedBoxGeometry` hardware, `1:1` CSS ↔ Three.js frustum parity, and GLSL velocity shaders.
4. **[Swiss / Neo-Brutalist Graphic Grid](./skills/open-mograph/references/styles/04-swiss-brutalist-grid.md)** — Continuous hairline dividers (`[0.48, 0.68]` safe headline columns), hard `overflow: hidden` editorial text masks, and seamless dot-to-portal infinite loops.
5. **[Data-Viz & Vox Editorial Maps](./skills/open-mograph/references/styles/05-data-viz-vox-maps.md)** — Spring-driven `<KineticChart>` (`bar`, `horizontalBar`, `line`, `donut`), tabular `<AnimatedCounter>`, leader callouts, and SVG path morphs (`<MorphPath>`).
6. **[SaaS & Open-Source Repo Launch](./skills/open-mograph/references/styles/06-saas-repo-launch.md)** — Code-verified 4-act launch architecture with oblique 3D terminal macro dives (`<CursorTypewriter>`) and locked optical zoom transitions.
7. **[Vertical `9:16` Shorts, Reels & TikTok](./skills/open-mograph/references/styles/07-vertical-shorts-reels.md)** — Clears bottom `340 px` & right `160 px` platform UI zones, fires visual hooks inside `1.0s`, and resets visual surfaces every `2.5s`.
8. **[Editorial Collage & 35mm Halation](./skills/open-mograph/references/styles/08-editorial-collage-halation.md)** — Tactile `12 fps` quantized cutouts floating inside smooth `60 fps` camera glides, lossless PNG `<FilmGrain>`, warm `<FilmHalation>`, and Kodak color grades.

---

## Pure Node CLI, Smart Renderer & Open-Source MCP Server

Monorepo workspaces: [`@open-mograph/engine`](./packages/engine) · [`@open-mograph/cli`](./packages/cli) · [`@open-mograph/mcp`](./packages/mcp) · [`@open-mograph/html-runtime`](./packages/html-runtime) *(plus [`open_mograph_cli.py`](./skills/open-mograph/scripts/open_mograph_cli.py) fallback)*.

```bash
# 1. Scaffold a ready-to-render Remotion 4 project + Storyboard IR
npx open-mograph init my-edit --template commercial

# 2. Enforce 1-of-1 scene uniqueness, <= 0.6s max hold & restrained palette
npx open-mograph validate-storyboard storyboard.json

# 3. Synthesize 48 kHz stereo procedural foley (whoosh, ui_tap, impact, chime)
npx open-mograph sfx sfx-cues.json out/sfx.wav --mix-music public/beat.mp3 --out-mixed out/mix.m4a

# 4. Render early + late dual-timestamp pre-flight contact grid per scene
npx open-mograph preflight src/index.ts MainComp storyboard.json

# 5. Smart render (--gl=auto GPU/SwANGLE, --chunks=auto crash-resumable, --draft 0.5x proxy)
npx open-mograph render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=auto --audio public/beat.mp3 --sfx sfx-cues.json

# 6. Strict 0-100 benchmark audit + beat-to-motion correlation
npx open-mograph benchmark out/final.mp4 --beat-sync src/beat-sync.json --strict
```

### MCP Server (`@open-mograph/mcp`)
Connects cleanly over **`stdio`** (`npx @open-mograph/mcp`) or **Streamable HTTP** (`npx @open-mograph/mcp --http --port 3333`) exposing **9 Blueprint/Schema Resources** and **10 Tools**:
`get_style_blueprint` · `validate_storyboard` · `verify_viewport_bounds` · `scaffold_project` · `analyze_audio_beats` · `generate_sfx_track` · `render_preflight_stills` · `render_video` · `run_qa_benchmark` · `export_preview_gif`.

---

## Verified Benchmark Scoreboard

Real measured audit from `node packages/cli/dist/cli.js benchmark showcase/out/commercial-2d-morph.mp4 --beat-sync showcase/src/beat-sync.json --strict`:

| Metric | CommercialAd Pure-2D iOS Morph Result | Gate |
| :--- | :--- | :--- |
| **Open-Mograph Quality Score** | **`98 / 100` (`PASS`)** | `>= 80 / 100` |
| **Score Breakdown** | `flow=29/30`, `continuity=25/25`, `beat=20/20`, `hygiene=15/15`, `contrast=8.5/10` | Per-pillar check |
| **Center Crop (`50%×50%`) Motion** | `mean_diff = 5.477`, `near_static = 1.34%` | Anti-static center lock |
| **Full Frame Motion** | `mean_diff = 3.315`, `near_static = 2.23%` | Zero frozen slides |
| **Beat-to-Motion Correlation** | **`82%`** (`60 fps` 128.57 BPM strong kicks & procedural 48 kHz iOS foley) | `±0.15s` peak lock |
| **Defects (`Dead Stops` / `Black Flashes` / `Edge Bleeds`)** | **`0` / `0` / `0`** | Strict zero-tolerance |
| **Cross-AI Adapter Sync & Unit Tests** | `npm run sync:check` **`0` drift** · `5` skills · full workspace suite **`PASS`** (`26/26`) | CI verified on push |

---

## Run & Verify Locally

```bash
npm install
npm run build
npm test
npm --workspace=showcase run typecheck
node packages/cli/dist/cli.js benchmark showcase/out/commercial-2d-morph.mp4 --beat-sync showcase/src/beat-sync.json --strict
```

## License

[MIT](./LICENSE) © 2026 Christian V
