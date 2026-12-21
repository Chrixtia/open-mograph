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

Use the [motion direction guide](../open-mograph/references/motion-direction.md) to choose a comparison. Preserve units, denominators and scale. Start with a fixed view when position carries meaning.

## Core Data Storytelling Rules
Follow [Blueprint 05 — Data-Viz & Vox Maps](../open-mograph/references/styles/05-data-viz-vox-maps.md):
1. **Exact Source Numbers:** Trace every bar value, percentage, unit, and date directly to the user's supplied CSV/JSON data. Never fabricate or extrapolate unverified statistics.
2. **Visual hierarchy.** Keep units beside the values. Use one focal contrast with a second cue such as a distinct outline or direct label. Choose colours from the brief.
3. **Precision.** Use tabular digits for counters and a monotone track for data. Stage grouping before emphasis. Keep marks countable. Avoid spring overshoot on reported quantities.

## Production Workflow
1. **Scaffold & Author Storyboard:**
   ```bash
   npx open-mograph init ./dataviz-video --template dataviz
   npx open-mograph validate-storyboard ./dataviz-video/storyboard.json
   ```
2. **Animate & Verify Visibility:**
   - Pick a headline, unit grid, chart or route that directly answers the question.
   - Consider `<KineticChart>`, `<AnimatedCounter>` or `<MorphPath>` when appropriate. Track only a journey that needs it.
   - Check bounds with `verifySceneTimeline` so rotated axis labels never clip left/right margins.
3. **Render, Mix SFX & Benchmark:**
   ```bash
   npx open-mograph preflight src/index.ts MainComp storyboard.json
   npx open-mograph render src/index.ts MainComp out/dataviz.mp4 --gl=auto --chunks=auto --sfx src/sfx-cues.json
   npx open-mograph benchmark out/dataviz.mp4 --strict
   ```
