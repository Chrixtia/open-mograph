---
name: open-mograph-dataviz
description: >-
  Use when animating charts, CSV or JSON comparisons, geographic routes, editorial maps or tabular counters with open-mograph and Remotion.
license: MIT
compatibility: Remotion 4+, Node.js 22+, open-mograph
---

# `open-mograph-dataviz` — Editorial Data-Viz & Vox Maps

Before scaffolding, [refine the brief and choose a direction](../open-mograph/references/creative-direction.md). Keep exact copy, brand and exclusions. Resolve blockers, then give the working prompt and assumptions. Compare different concepts where open. Justify type, color, movement and sound from the subject.

Transform raw JSON/CSV datasets into legible, evidence-led explainers uniting `@open-mograph/engine/dataviz` (`<AnimatedCounter>`, `<KineticChart>`, `<MorphPath>`) with smooth 6-DOF `CameraRig3D` focus tracking.

## Core Data Storytelling Rules
Follow [Blueprint 05 — Data-Viz & Vox Maps](../open-mograph/references/styles/05-data-viz-vox-maps.md):
1. **Exact Source Numbers:** Trace every bar value, percentage, unit, and date directly to the user's supplied CSV/JSON data. Never fabricate or extrapolate unverified statistics.
2. **Visual hierarchy.** Keep the figure, unit and comparison together. Select type for distinguishable numbers, color for the data relationship and a second cue such as a label or shape. Test the comparison in grayscale.
3. **Tabular Precision & Spring Growth:** Always use `<AnimatedCounter>` (`fontVariantNumeric: 'tabular-nums'`) and `<KineticChart>` (`bar`, `horizontalBar`, `line`, `donut`) driven by `evalSpringTrack`—never flat simultaneous opacity fades.

## Production Workflow
1. **Scaffold & Author Storyboard:**
   ```bash
   npx open-mograph init ./dataviz-video --template dataviz
   # Replace demo content and record direction before validating the new board.
   npx open-mograph validate-storyboard ./dataviz-video/storyboard.json --require-direction
   ```
2. **Animate & Verify Visibility:**
   - Lead with a verified claim and an `<AnimatedCounter>` using a face with tabular figures.
   - Reveal comparative `<KineticChart stagger={8}>` bars, cue only a meaningful change if the sound plan permits, then glide `<Stage3D>` camera (`evalLockedOpticalZoom`) across leader annotations (`<Layer3D z={32}>`) or `<MorphPath>` route reveals (`strokeDashoffset` + moving dot).
   - Check bounds with `verifySceneTimeline` so rotated axis labels never clip left/right margins.
3. **Render, Mix SFX & Benchmark:**
   ```bash
   npx open-mograph preflight src/index.ts MainComp storyboard.json
   # Include audio and SFX paths only for requested tracks.
   npx open-mograph render src/index.ts MainComp out/dataviz.mp4 --gl=auto --chunks=auto --sfx src/sfx-cues.json
   npx open-mograph benchmark out/dataviz.mp4 --strict
   ```
