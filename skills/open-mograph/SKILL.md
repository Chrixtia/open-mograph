---
name: open-mograph
description: >-
  Production engine and playbook for creating After Effects–grade kinetic motion
  graphics in Remotion (+ optional Three.js). Use whenever creating, recreating,
  auditing, or fixing mograph videos, kinetic typography, UI/Bento product edits,
  3D commercial renders, Swiss grid animations, or beat-synced camera choreography
  with velocity-based motion blur, 3D depth, locked optical zoom, and C1
  continuous keyframes without dead-end stops.
license: MIT
compatibility: Remotion 4+, Node.js 22+, optional Three.js (@remotion/three), Python 3 with ffmpeg and numpy
---

# `open-mograph` — After Effects Motion Graphics Engine & Skill

`open-mograph` turns Remotion (plus optional `@remotion/three`) into a studio-grade After Effects motion engine—eliminating robotic slides, system-font fallbacks, AI-demo clichés, anchor drift, and dead-stop keyframes.

> **Bundled Files**
> - **Engine Kit (`scripts/kit/`)**: [`curves.ts`](./scripts/kit/curves.ts), [`camera3d.ts`](./scripts/kit/camera3d.ts), [`fonts.ts`](./scripts/kit/fonts.ts), [`motion-blur.tsx`](./scripts/kit/motion-blur.tsx), [`ae-fx.tsx`](./scripts/kit/ae-fx.tsx), [`typography.tsx`](./scripts/kit/typography.tsx), [`layout3d.tsx`](./scripts/kit/layout3d.tsx), [`three/`](./scripts/kit/three/index.ts)
> - **CLI Tool**: [`open_mograph_cli.py`](./scripts/open_mograph_cli.py) (`audio`, `sheet`, `qa`, `mux`, `gif`, `dissect`)
> - **Core Manuals**: [Anti-AI-Slop Art Direction](./references/anti-ai-slop-art-direction.md) · [Motion Physics & Curves](./references/motion-physics-and-curves.md) · [Velocity Blur & Optics](./references/velocity-blur-and-optics.md) · [Three.js 3D Pipeline](./references/threejs-3d-pipeline.md) · [Remotion Pitfalls & QA](./references/remotion-pitfalls-and-qa.md)
> - **Style Blueprints**: [OS / Bento / Glass UI](./references/styles/01-os-bento-ui.md) · [Kinetic Type & Lyric Flow](./references/styles/02-kinetic-type-lyric.md) · [3D Commercial & Product](./references/styles/03-3d-commercial-product.md) · [Swiss / Neo-Brutalist Grid](./references/styles/04-swiss-brutalist-grid.md)

---

## Core Mandates (Read Before Coding)

1. **Zero Dead-End Stops (`V ≠ 0` through motion):** Pass keyframes through `evalTrack` (`mode: 'continuous'` C¹ Hermite splines) or overlap additive impulses (`evalCameraRig3D`) starting each new impulse at **65%–84%** of the previous move.
2. **Exponential Locked Optical Zoom:** Accumulate `dLogZoom` (`zoom = exp(Σ dLogZoom)`) and lock off-center focal targets with `evalLockedOpticalZoom` (`< 0.01 px` drift).
3. **Real Bundled Variable Fonts & Editorial Contrast:** Never rely on uninstalled system `"Inter"`. Always bundle `@fontsource-variable/*` + `@fontsource/instrument-serif` and call `useWaitForFonts()`. Drive `wght`/`wdth`/`slnt` dynamically from velocity (`<VariableKineticText>`, `<EditorialHeadline>`, `<ScaleSlamText>`).
4. **Anti-AI-Slop Craft, Tall-Device Macro, Rack Focus & Lyric Lock:** Zero debug overlays (`STYLE 01 //`, `60 FPS LIVE`), zero fake badges (`DETECTED MEMORY`), and **zero squashed floating iPad cards**. Author mobile OS scenes at true **tall iPhone `9:19.5` (`1080×2340`) proportions** inside a seamless edge-bleed plane traversed by a tilted (`10°–20°`, `1.04×–1.45×`) 3D macro camera. **Lock every scene's sung lyric / primary headline safely inside the visible viewport across BOTH start and end of its phrase**, and enforce **Shallow-DOF Rack Focus** (`Layer3D z > 0` foreground hero over `filter: blur(2.5–6px)` peripheral chrome/keyboards/icons). Read [Anti-AI-Slop Art Direction](./references/anti-ai-slop-art-direction.md).
5. **Zero Repeatable Hero Components (1-of-1 Scene Rule):** Every act/scene in a video MUST introduce a unique hero UI surface, visual motif, and compositional layout. **Never** reuse the same hero card, player, photo frame, or dialog template across multiple scenes in one video by just swapping images or text. Only low-level engine primitives (`Stage3D`, `Layer3D`, `FilmGrain`, `EditorialHeadline`) and tiny OS chrome atoms (`StatusBar`, `HomeIndicator`) may be shared.
6. **No Blind Delivery (Dual-Timestamp Pre-Flight + Strict QA):** Verify BOTH early and late pre-flight stills of every lyric/hero scene before full video render, pass `open_mograph_cli.py qa --strict`, and inspect the 2 fps contact sheet and final MP4 playback.

---

## 5-Phase Production Pipeline

### Phase A — Dissect Reference & Map Beats
```bash
python3 scripts/open_mograph_cli.py dissect <ref_video_or_audio> ./dissect_out --fps 60
```
Extract `bpm`, `onsetFrames`, `strongBeatFrames`, and 3-band energy (`bass`, `mid`, `high`), then distill 8–12 codified motion rules and physical match-cut bridges before writing JSX.

### Phase B — Select Style Blueprint, Typography & 3D Strategy

| Style | Best For | Primary Stack | Blueprint |
| :--- | :--- | :--- | :--- |
| **OS / Bento / Glass UI** | Dynamic Island morphs, 3D composer windows, cursor & Bézier drags | CSS 3D (`Stage3D`, `MorphContainer`, `GlossyFloor`, `CursorTypewriter`) | [01-os-bento-ui](./references/styles/01-os-bento-ui.md) |
| **Kinetic Type & Lyric** | Editorial hooks, curved wide-lens walls, velocity-stretched type | CSS 3D (`EditorialHeadline`, `ScaleSlamText`, `OpticsCompensation`, `DeepGlow`) | [02-kinetic-type-lyric](./references/styles/02-kinetic-type-lyric.md) |
| **3D Commercial / Product** | Studio-lit glass/metal hardware & architectural slabs | Three.js (`ThreeStage`, `StudioEnvironment`, `RoundedBoxGeometry`, `VelocityShader`) | [03-3d-commercial-product](./references/styles/03-3d-commercial-product.md) |
| **Swiss / Neo-Brutalist** | Bold editorial grids, hard mask wipes, geometric match cuts | CSS 2D/3D (`evalTrack`, hairlines, `EditorialHeadline`) | [04-swiss-brutalist-grid](./references/styles/04-swiss-brutalist-grid.md) |

> **Aspect Presets:** Author against `useVideoConfig()`. Use `1280×720` (`16:9` README/commercial), `1080×1080` (`1:1`), or `1080×1920` (`9:16`) at `60 fps` (or `30 fps`).

### Phase C — Choreograph Continuous Motion, Match Cuts & Dynamic Fonts
1. Import bundled font CSS in `src/index.ts` and invoke `useWaitForFonts()` in your root component.
2. Drive the world camera with `evalCameraRig3D(f, moves, base, { autoBank: true, lockedZooms })` and `<Stage3D camera={cam}>`.
3. Bridge every scene physically (`MatchCut` pill expansion, locked optical zoom dive into an inner dark viewport, or 3D camera squaring up `ry → 0°` into a flat Swiss grid).
4. Pair variable grotesque axes (`computeVelocityFontAxes`) with editorial serif italic contrast (`<EditorialHeadline>`).

### Phase D — Apply Hybrid Velocity Blur & Tactile Finishing FX

| Tier | Component | When to Use | Render Cost |
| :--- | :--- | :--- | :--- |
| **Tier 1 (Default)** | `<VelocityBlur>` (auto in `<Stage3D>`) | Continuous pans, tilts, optical zoom punches, kinetic type | **1×** (zero filter at rest) |
| **Tier 2 (Hero Whips)** | `<ShutterMotionBlur active={inWhipWindow} samples={4}>` | Peak whip transitions & fast multi-axis rotations | **4×** on active window only |
| **Tier 3 (Three.js)** | `<ThreeStage enableVelocityShader>` | `@remotion/three` commercial scenes & chromatic smear | **1× GPU/WebGL** |

Finish tastefully with `<FilmGrain opacity={0.03} frame={f} />`, `<SpecularSweep>`, `<StrikeSweep>`, and restrained `<DeepGlow>` / `<TurbulentReveal>`.

### Phase E — Render, Mux, QA & Optional README GIF
```bash
# 1. Render silent H.264 (--gl=angle on GPU, --gl=swangle on CPU-only Linux VMs)
npx remotion render src/index.ts MainComp out/raw.mp4 --concurrency=2 --codec=h264 --gl=swangle

# 2. Mux audio cleanly
python3 scripts/open_mograph_cli.py mux out/raw.mp4 public/audio.mp3 out/final.mp4

# 3. Strict anti-PowerPoint QA gate
python3 scripts/open_mograph_cli.py qa out/final.mp4 --fps 15 --center 0.5 --max-static-run 6 --strict

# 4. Inspect 2 fps visual contact sheet
python3 scripts/open_mograph_cli.py sheet out/final.mp4 out/sheet_2fps.png --fps 2

# 5. Optional: export crisp 2-pass README GIF (< 8 MB)
python3 scripts/open_mograph_cli.py gif out/final.mp4 out/preview.gif --width 800 --fps 24 --max-mb 8
```
