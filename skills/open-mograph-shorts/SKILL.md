---
name: open-mograph-shorts
description: >-
  Create retention-engineered 9:16 (1080x1920) vertical YouTube Shorts,
  Instagram Reels, and TikTok edits using open-mograph AE physics, strict
  platform UI safe zones, kinetic captions, and procedural sound design.
license: MIT
compatibility: Remotion 4+, Node.js 22+, open-mograph
---

# `open-mograph-shorts` — `9:16` Vertical Shorts & Reels

Author `1080×1920` (`60 fps`) vertical motion graphics and lyric/OS edits engineered for mobile retention and zero UI obstruction.

Use [premium morph direction](../open-mograph/references/premium-morph.md) by default. Base every handoff on the previous object's geometry. Adapt the example to the actual product. Compile frame-anchored tactile cues after retiming. Select accents for music and off for narration unless effects are requested.

## Safe Zones & Pacing Laws
1. **Strict `1080×1920` Safe Clearance:** Follow [Blueprint 07 — Vertical Shorts & Reels](../open-mograph/references/styles/07-vertical-shorts-reels.md):
   - Keep **top `220 px`** (`y < 220`), **bottom `340 px`** (`y > 1580`), and **right `160 px`** (`x > 920`) clear of focal captions and UI buttons so TikTok/Shorts overlays never block key content.
   - Center primary captions & heroes inside `x: 64..920 px`, `y: 260..1440 px` and enforce `<AutoFitText maxWidth={820} />` + `verifyViewportVisibility`.
2. **1.0s Visual Hook + 2.5s Reset Cadence:** Open on a distinctive moving silhouette and land a meaningful transformation inside the first second, then switch `heroSurface` cleanly every `120–210` frames (`1-of-1` unique surfaces per beat).
3. **Chunked Kinetic Captions (`1–4` Words):** Emphasize a keyword with weight, scale or a brand accent. Never cram multi-line paragraphs near bottom frame edges.

## Workflow
1. **Scaffold & Map Audio Beats:**
   ```bash
   npx open-mograph init ./shorts-edit --template shorts
   cd shorts-edit
   npx open-mograph audio voiceover-or-track.mp3 public/audio.mp3 src/beat-sync.json --fps 60
   npx open-mograph validate-storyboard storyboard.json
   ```
2. **Synthesize Foley & Verify Early/Late Stills:**
   ```bash
   npx open-mograph design-sfx storyboard.json --out src/sfx-cues.json
   npx open-mograph sfx src/sfx-cues.json out/sfx.wav --mix-music public/audio.mp3 --out-mixed out/mix.m4a
   npx open-mograph preflight src/index.ts MainComp storyboard.json
   ```
   Inspect every early & late frame to confirm zero captions touch `y > 1480 px` or `x > 900 px`.
3. **Chunked Render & Strict Beat-Sync Benchmark:**
   ```bash
   npx open-mograph render src/index.ts MainComp out/shorts.mp4 --gl=auto --chunks=auto --audio public/audio.mp3 --sfx src/sfx-cues.json
   npx open-mograph benchmark out/shorts.mp4 --beat-sync src/beat-sync.json --strict
   ```
