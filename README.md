# `open-mograph`

**After Effects–grade kinetic motion graphics engine & Agent Skill for Remotion (+ optional Three.js).**

`open-mograph` upgrades raw programmatic video from robotic PowerPoint-style slides into fluid, commercial After Effects edits—featuring **hybrid 3-tier velocity-based motion blur**, **true 6-DOF 3D depth**, **exponential locked optical zoom**, **non-stop $C^1$ through-velocity keyframes**, **multi-style AE blueprints**, and an **anti-PowerPoint QA gate**.

<p align="center">
  <img src="./assets/open-mograph-preview.gif" alt="open-mograph 15s commercial preview" width="800" />
</p>

---

## Install as an Agent Skill

Install `skills/open-mograph` directly into Antigravity, Claude Code, Cursor, Codex, OpenCode, or any [`agentskills.io`](https://agentskills.io)–compatible coding agent:

```bash
npx skills add Chrixtia/open-mograph
```

Installing via `npx skills add` copies only [`skills/open-mograph/`](./skills/open-mograph/SKILL.md) (`SKILL.md`, `references/`, `scripts/`), keeping your workspace clean without pulling the demo project.

---

## What Makes `open-mograph` Different

| Feature | Flat Slide / Basic Kit | `open-mograph` Engine |
| :--- | :--- | :--- |
| **Motion Blur** | Static CSS blur on fades | **3-Tier Velocity Blur**: angle-aligned directional SVG + radial zoom streaks from velocity derivatives (`1×` cost), gated `@remotion/motion-blur` shutter sampling for hero whips, and a Three.js GLSL velocity shader |
| **Optical Zoom** | Linear `scale += ds` (anchor drift) | **Exponential Locked Optical Zoom**: log-space accumulation `exp(Σ dLogZoom)` + reciprocal-scale focal locking (`< 0.01 px` drift) |
| **3D Depth & DoF** | Flat 2D CSS transforms | **Unified 6-DOF `CameraRig3D` + Shallow-DOF Rack Focus**: drives both CSS 3D (`Stage3D`, elevated `Layer3D` foreground heroes over CPU-safe blurred peripheral chrome) and Three.js (`ThreeStage`) with 1:1 frustum parity |
| **Keyframe Flow** | Zero-slope endpoints (`V = 0` stops) | **Dual-Mode AE Engine**: $C^1$ non-uniform Hermite spline tracks (`evalTrack`) + AE Speed Graph influence solver + overlapping ping-pong camera relays + cross-scene velocity handoffs |
| **Style Range** | Single flat card look | **4 First-Class AE Style Blueprints** + **1-of-1 non-repeatable scene craft**, tall `9:19.5` macro mobile traversal, persistent lyric/headline viewport lock, and composable AE FX (`DeepGlow`, `OpticsCompensation`, `TurbulentReveal`, `ChromaticSplit`, `GlossyFloor`, `SpecularSweep`, `CrtCollapse`) |
| **Audio & QA CLI** | Basic RMS & frame diff | **Beat-Sync + Strict QA CLI** (`open_mograph_cli.py`): 3-band bass/mid/high FFT energy, onset/BPM detection, dual-timestamp (early + late frame) pre-flight verification, 50% center-crop dead-stop detection, black-flash & edge-bleed checks |

---

## Style Blueprints Included

1. **[OS / Bento / Glass UI Kinetic](./skills/open-mograph/references/styles/01-os-bento-ui.md)** — Tall `9:19.5` edge-bleed macro phone traversal, Dynamic Island elastic morphs, cross-app visual metaphors, elevated `Layer3D` rack-focus isolation, glossy studio floor reflections, and optical zoom dives.
2. **[Kinetic Typography & Curved Lyric Flow](./skills/open-mograph/references/styles/02-kinetic-type-lyric.md)** — Variable-weight type pops, wide-lens `OpticsCompensation` curved 3D lyric walls, multi-pass `DeepGlow` keyword highlights, and beat-locked auto-banking whips.
3. **[3D Commercial & Studio Product Launch](./skills/open-mograph/references/styles/03-3d-commercial-product.md)** — Deterministic `@remotion/three` PBR studio renders, dual colored rim lighting, orbital locked dollies, and GLSL velocity/chromatic shader passes.
4. **[Swiss / Neo-Brutalist Graphic Grid](./skills/open-mograph/references/styles/04-swiss-brutalist-grid.md)** — Continuous kinetic grid subdivisions, razor-sharp hard-mask typography reveals, and geometric shape choreography.

---

## Quickstart: Use the Motion Kit in Any Remotion Project

Copy [`skills/open-mograph/scripts/kit/`](./skills/open-mograph/scripts/kit) into your Remotion app (omit `kit/three/` if not using Three.js):

```tsx
import {
  AE_EASE,
  DeepGlow,
  Stage3D,
  Layer3D,
  evalCameraRig3D,
  evalTrack,
} from './kit';

// 1. Overlapping 6-DOF camera with exponential zoom & auto banking
const cam = evalCameraRig3D(
  frame,
  [
    {s: 0, e: 48, dx: 240, zoomFactor: 1.35, ez: AE_EASE.aeFlowTail},
    {s: 32, e: 88, dx: -160, dy: 90, dry: -12, zoomFactor: 1.4, ez: AE_EASE.aeFlowMid},
  ],
  {focalLength: 1100},
  {autoBank: {gain: 0.08, maxDeg: 5}}
);

// 2. Non-stop C1 flowing layer track (zero V=0 dead stops between interior knots)
const cardY = evalTrack(frame, [
  {frame: 0, value: 260, mode: 'stop'},
  {frame: 30, value: 0},
  {frame: 60, value: -80},
]);

// 3. Stage3D automatically applies velocity-vector directional + radial zoom blur
<Stage3D camera={cam} velocityBlur shutterAngle={180}>
  <Layer3D x={0} y={cardY} z={0} dofAperture={0.015}>
    <DeepGlow color="#38BDF8" intensity={0.9} radius={8}>
      <h1>OPEN MOGRAPH</h1>
    </DeepGlow>
  </Layer3D>
</Stage3D>;
```

---

## Audio Beat-Sync & Anti-PowerPoint QA CLI

Requires only Python 3, `ffmpeg`, and `numpy`:

```bash
# Dissect a reference video (ffprobe spec + 2fps sheet + 60fps 3-band beat JSON + baseline QA)
python3 skills/open-mograph/scripts/open_mograph_cli.py dissect ref.mp4 ./dissect_out --fps 60

# Extract 3-band energy (bass/mid/high), onsetFrames, and BPM from an audio track
python3 skills/open-mograph/scripts/open_mograph_cli.py audio track.mp3 public/audio.mp3 src/beat-sync.json --fps 60

# Audit rendered video for center-crop dead stops, black flashes, and edge bleeds
python3 skills/open-mograph/scripts/open_mograph_cli.py qa out/final.mp4 --fps 15 --center 0.5 --max-static-run 6 --strict

# Export an infinite-loop README/social GIF (< 8 MB via 2-pass palettegen/paletteuse)
python3 skills/open-mograph/scripts/open_mograph_cli.py gif out/final.mp4 preview.gif --width 800 --fps 24 --max-mb 8
```

---

## Run & Verify the Showcase Demo

The [`showcase/`](./showcase) workspace renders the 60 fps `15.0s` `16:9` (`1280×720`) **CommercialAd** launch preview (bundled `@fontsource-variable/*` typography, `RoomEnvironment` PMREM studio glass/titanium Three.js rig, physical match-cut transitions, and seamless infinite loop) and includes the mathematical unit tests:

```bash
cd showcase
npm install

# Run motion math, locked optical zoom, frustum parity, and variable-font axis tests
npm test

# Generate the 128 BPM beat track & beat-sync JSON
python3 scripts/gen_demo_beat.py

# Render & mux the 60 fps 16:9 CommercialAd (use --gl=angle with a GPU, or --gl=swangle on CPU-only Linux VMs)
npx remotion render src/index.ts CommercialAd out/commercial-ad-raw.mp4 --concurrency=2 --gl=swangle --codec=h264
python3 ../skills/open-mograph/scripts/open_mograph_cli.py mux out/commercial-ad-raw.mp4 public/demo-beat.mp3 out/commercial-ad.mp4

# Run strict anti-PowerPoint QA, generate 2 fps contact sheet, and export infinite-loop README GIF
python3 ../skills/open-mograph/scripts/open_mograph_cli.py qa out/commercial-ad.mp4 --fps 15 --center 0.5 --max-static-run 6 --strict
python3 ../skills/open-mograph/scripts/open_mograph_cli.py sheet out/commercial-ad.mp4 out/commercial-sheet-2fps.png --fps 2
python3 ../skills/open-mograph/scripts/open_mograph_cli.py gif out/commercial-ad.mp4 ../assets/open-mograph-preview.gif --width 800 --fps 24 --max-mb 8
```

---

## License

[MIT](./LICENSE) © 2026 Christian V
