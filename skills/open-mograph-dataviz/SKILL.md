---
name: open-mograph-dataviz
description: >-
  Turn CSV, JSON, statistics, or geographic routes into Vox-style editorial
  animated charts, tabular counters, and camera-tracked map explainers using
  open-mograph (@open-mograph/engine/dataviz) and procedural sound effects.
license: MIT
compatibility: Remotion 4+, Node.js 22+, open-mograph
---

# `open-mograph-dataviz` — Editorial Data-Viz & Vox Maps

Transform raw JSON/CSV datasets into crisp editorial paper-and-ink explainers uniting `@open-mograph/engine/dataviz` (`<AnimatedCounter>`, `<KineticChart>`, `<MorphPath>`) with smooth 6-DOF `CameraRig3D` focus tracking.

## Core Data Storytelling Rules
Follow [Blueprint 05 — Data-Viz & Vox Maps](../open-mograph/references/styles/05-data-viz-vox-maps.md):
1. **Exact Source Numbers:** Trace every bar value, percentage, unit, and date directly to the user's supplied CSV/JSON data. Never fabricate or extrapolate unverified statistics.
2. **Visual Hierarchy Over Clutter:** Render on warm paper (`#F5F2EB`) or dark studio ink (`#0A0A0C`) with muted neutral baselines and **ONE** `#FF3B1D` Signal Vermilion highlight bar/series pointing straight to the story's thesis.
3. **Tabular Precision & Spring Growth:** Always use `<AnimatedCounter>` (`fontVariantNumeric: 'tabular-nums'`) and `<KineticChart>` (`bar`, `horizontalBar`, `line`, `donut`) driven by `evalSpringTrack`—never flat simultaneous opacity fades.

## Production Workflow
1. **Scaffold & Author Storyboard:**
   ```bash
   npx open-mograph init ./dataviz-video --template dataviz
   npx open-mograph validate-storyboard ./dataviz-video/storyboard.json
   ```
2. **Animate & Verify Visibility:**
   - Lead with an `<EditorialHeadline>` thesis + `<AnimatedCounter>` hero figure.
   - Reveal comparative `<KineticChart stagger={8}>` bars synced to `ui_tap` ticks, then glide `<Stage3D>` camera (`evalLockedOpticalZoom`) across leader annotations (`<Layer3D z={32}>`) or `<MorphPath>` route reveals (`strokeDashoffset` + moving dot).
   - Check bounds with `verifySceneTimeline` so rotated axis labels never clip left/right margins.
3. **Render, Mix SFX & Benchmark:**
   ```bash
   npx open-mograph preflight src/index.ts MainComp storyboard.json
   npx open-mograph render src/index.ts MainComp out/dataviz.mp4 --gl=auto --chunks=auto --sfx src/sfx-cues.json
   npx open-mograph benchmark out/dataviz.mp4 --strict
   ```
