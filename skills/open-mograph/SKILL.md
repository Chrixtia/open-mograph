---
name: open-mograph
description: >-
  Universal After Effects motion graphics engine and playbook for Remotion
  (+ optional Three.js) and zero-install Single-HTML Canvas. Use whenever creating,
  scaffolding, recreating, auditing, or fixing kinetic typography, OS/iPhone macro
  UI edits, 3D commercial launches, Swiss grids, data-viz explainers, vertical
  Shorts/Reels, or beat-synced motion with procedural SFX and strict QA gating.
license: MIT
compatibility: Remotion 4+, Node.js 22+ (@open-mograph/cli & @open-mograph/mcp), optional Three.js & Python 3 + ffmpeg
---

# `open-mograph` v2 — Universal AE Motion Graphics Engine & Skill

`open-mograph` turns Remotion, Three.js, and zero-install HTML5 Canvas into a studio-grade After Effects engine—preventing dead stops, anchor drift, uninstalled font fallbacks, repeated templates, and AI-demo clichés.

> **Engine, CLI & MCP Entrypoints**
> - **Node CLI / Package:** `npx open-mograph` (`init`, `validate-storyboard`, `audio`, `sfx`, `preflight`, `render --gl=auto --chunks=auto`, `qa`, `benchmark`, `sheet`, `gif`, `dissect`, `build-adapters`) · Engine: [`scripts/kit/`](./scripts/kit/index.ts)
> - **MCP Server (Grok Bot, ChatGPT, Claude, Muse, Cursor):** `npx @open-mograph/mcp` (`stdio` or `--http --port 3333`)
> - **Core Manuals:** [Anti-AI-Slop Rules](./references/anti-ai-slop-art-direction.md) · [Motion Physics](./references/motion-physics-and-curves.md) · [Velocity Blur & Optics](./references/velocity-blur-and-optics.md) · [Three.js 3D](./references/threejs-3d-pipeline.md) · [Pitfalls & QA](./references/remotion-pitfalls-and-qa.md)
> - **8 Style Blueprints:** [01 OS Macro](./references/styles/01-os-bento-ui.md) · [02 Kinetic Type](./references/styles/02-kinetic-type-lyric.md) · [03 3D Product](./references/styles/03-3d-commercial-product.md) · [04 Swiss Grid](./references/styles/04-swiss-brutalist-grid.md) · [05 Data-Viz](./references/styles/05-data-viz-vox-maps.md) · [06 Repo Launch](./references/styles/06-saas-repo-launch.md) · [07 9:16 Shorts](./references/styles/07-vertical-shorts-reels.md) · [08 Collage/Halation](./references/styles/08-editorial-collage-halation.md)

---

## Core Mandates (Read Before Authoring)

1. **Zero Dead-End Stops (`V ≠ 0`):** Pass scalar motion through `evalTrack` (C¹ splines), `evalSpringTrack`, `evalAnticipation`, or overlapping `evalCameraRig3D` impulses starting at **65%–84%** of prior moves.
2. **Exponential Locked Optical Zoom:** Accumulate `dLogZoom` and lock off-center focal targets within `< 0.01 px` using `evalLockedOpticalZoom`.
3. **Bundled Variable Typography + `<AutoFitText>`:** Bundle `@fontsource-variable/*` + `@fontsource/instrument-serif`, invoke `useWaitForFonts()`, pair grotesque + italic serif (`<EditorialHeadline>`), drive axes from speed (`<VariableKineticText>`), and prevent tilted overflow via `<AutoFitText>`.
4. **Anti-AI-Slop, Tall Macro, Rack Focus & Lyric Lock:** Zero debug HUDs (`STYLE 01 //`, `60 FPS LIVE`), zero `DETECTED MEMORY` badges, zero `backdropFilter` inside CSS 3D, and zero `marginTop: auto` flex voids. Lift heroes (`Layer3D z > 0`) above blurred chrome (`filter: blur(2.5–6px)`) and verify lyric viewport bounds (`verifyViewportVisibility`).
5. **Zero Repeatable Hero Components (1-of-1 Scene Rule):** Every act must introduce a unique `heroSurface` and `interactionMechanic` enforced via `storyboard.json` + `open-mograph validate-storyboard`.
6. **Procedural SFX + Strict `0–100` QA:** Auto-extract whip `whoosh`, `ui_tap`, `impact`, and `chime` WAVs via `sfx.ts` / `open-mograph sfx`, inspect dual-timestamp `preflight` stills, and pass `open-mograph benchmark --strict` (`Score >= 80/100`).
7. **Continuous Transform Morphs (Hard Ban on Slide/Carousel Cuts):** Never slide/wipe/hard-cut disjoint screens like PowerPoint slides. Always transform shared physical containers smoothly from Scene A into Scene B (`evalMorphBox`, `<MorphBox2D>`, `<Stage2D>` for Pure 2D, or locked optical portals; split `1→N` / merge `N→1`).
8. **Google-Verified Full-Bleed UI & Macro Follow Camera (`evalFollowCamera2D`):** Always research real current app layouts, SVG/image icons, and colors on Google before building any UI scene. Render apps **full-bleed** edge-to-edge (ban boxed floating cards surrounded by blank pastel margins), stay macro-zoomed (`1.4×–2.6×`) following each active word, chip, reaction, or scrubber via `evalFollowCamera2D`, and use crisp vector/overlay images where authentic.
9. **Default Canvas `1:1` (`1080×1080`):** Unless the user, platform, or a named template/blueprint specifies otherwise (e.g. `9:16` Shorts/Reels, `16:9` repo launch), author every composition, storyboard, scaffold, and Single-HTML canvas at a square `1:1` aspect ratio, `1080×1080` by default.

---

## 5-Phase Studio Workflow

### Phase A — Scaffold, Storyboard & Beat Mapping
```bash
npx open-mograph init my-video --template commercial   # or os-macro | shorts | dataviz | repo-launch
npx open-mograph audio track.mp3 public/audio.mp3 src/beat-sync.json --fps 60
npx open-mograph validate-storyboard storyboard.json
```

### Phase B — Select Style Blueprint (`01`–`08`) or Single-HTML Mode

| Use Case | Stack / Blueprint | Reference |
| :--- | :--- | :--- |
| **OS / App UI Morph & Macro** | Full-bleed Pure-2D `Stage2D` + `evalFollowCamera2D` *(or `Stage3D`)* | [01-os-bento-ui](./references/styles/01-os-bento-ui.md) |
| **Kinetic Type & Curved Lyrics** | `<EditorialHeadline>`, `<ScaleSlamText>`, `<OpticsCompensation>` | [02-kinetic-type-lyric](./references/styles/02-kinetic-type-lyric.md) |
| **3D Commercial Hardware** | `@remotion/three` `ThreeStage`, `StudioEnvironment`, `VelocityShader` | [03-3d-commercial-product](./references/styles/03-3d-commercial-product.md) |
| **Swiss / Neo-Brutalist Grid** | Hairline splits `[0.48, 0.68]`, hard masks, seamless portal loop | [04-swiss-brutalist-grid](./references/styles/04-swiss-brutalist-grid.md) |
| **Vox Data-Viz & Maps** | `<AnimatedCounter>`, `<KineticChart>`, `<MorphPath>` | [05-data-viz-vox-maps](./references/styles/05-data-viz-vox-maps.md) |
| **SaaS & Repo Launch** | Code-traced CLI/IDE 3D dives, interactive cursor drags | [06-saas-repo-launch](./references/styles/06-saas-repo-launch.md) |
| **`9:16` Shorts & Reels** | `1080×1920` safe zones, `1.5s` hooks, chunked captions | [07-vertical-shorts-reels](./references/styles/07-vertical-shorts-reels.md) |
| **Collage & 35mm Halation** | `12fps` cutouts over `60fps` camera + `<FilmHalation>` | [08-editorial-collage-halation](./references/styles/08-editorial-collage-halation.md) |
| **Chat-Only Web AI (No Shell)** | Zero-install Single-HTML Canvas + WebAudio SFX + WebM export | [`open-mograph-web-canvas`](../open-mograph-web-canvas/SKILL.md) |

### Phase C — Synthesize Foley & Pre-Flight Viewport Bounds
```bash
npx open-mograph sfx src/sfx-cues.json out/sfx.wav --mix-music public/audio.mp3 --out-mixed out/audio-mix.m4a
npx open-mograph preflight src/index.ts MainComp storyboard.json --out-dir out/preflight
```
Inspect `out/preflight/preflight-grid.png` (early + late frame per act) before full video rendering.

### Phase D — Render (`--gl=auto --chunks=auto`) & Pass Strict Benchmark
```bash
npx open-mograph render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=auto --audio public/audio.mp3 --sfx src/sfx-cues.json
npx open-mograph benchmark out/final.mp4 --beat-sync src/beat-sync.json --strict
npx open-mograph sheet out/final.mp4 out/sheet_2fps.png --fps 2
npx open-mograph gif out/final.mp4 out/preview.gif --width 800 --fps 24 --max-mb 8
```
*(Python fallback available via `python3 scripts/open_mograph_cli.py` for Python-only skill installs.)*
