---
name: open-mograph-web-canvas
description: >-
  Use when creating, refining or exporting zero-install HTML Canvas motion graphics, single-file browser animations, WebAudio effects or WebM in chat-only environments.
license: MIT
compatibility: Any modern browser (no Node.js, Remotion, or Python installation required)
---

# `open-mograph-web-canvas` — Zero-Install Single-HTML Motion Mode

Before scaffolding, [refine the brief and choose a direction](../open-mograph/references/creative-direction.md). Keep exact copy, brand and exclusions. Resolve blockers, then give the working prompt and assumptions. Compare different concepts where open. Justify type, color, movement and sound from the subject.

Produce rich, deterministic 60 fps After Effects motion graphics inside a **single self-contained `.html` file**—zero Node.js, npm, Remotion, or headless Chromium setup required. Ideal for ChatGPT Canvas, Claude Artifacts, Gemini Canvas, Grok Web, and Meta Muse chat environments.

## Core Single-HTML Laws
1. **Use Real AE Math (Zero Linear CSS Slides):** Import the compact [`open-mograph-html.min.js`](../../dist/open-mograph-html.min.js) (`https://cdn.jsdelivr.net/gh/Chrixtia/open-mograph@main/dist/open-mograph-html.min.js`), or inline `AE_EASE` / `evalTrack` / `evalSpringTrack` / `evalCameraRig3D` directly when completely offline.
2. **Draw from the frame number.** Use `createMotionStage({ canvas, width, height, fps, durationInFrames, sfxCues, renderFrame })`. Avoid incremental physics in `requestAnimationFrame`. Browser WebM capture follows a real-time clock and can drop frames on slow devices. For an exact master, step through every frame offline and mux the cue sheet at the same fps.
3. **Sound.** Spot only justified actions. Set `sfxCues: []` for silence and protect any voice or music. The current runtime supports seeded paper, wood and water contacts with `frame` (start), `gain`, `pitchHz` and `durationSec`. Wire a mute toggle and `stage.exportWebM()`. Unmute by user gesture to include the effects in the capture. Verify the exported streams.
4. **Type and color.** Choose a licensed face for the real words and script, or use no type. Await `document.fonts.load` and `document.fonts.ready`, measure with `ctx.measureText` and inspect glyphs. Derive ink, field and emphasis from the project, check text contrast in motion and pair color with another cue. Embed the licensed font and runtime in offline deliveries.
5. **Continuous Transform Morphs (Zero Slide Cuts):** Never slide unrelated screens off/on like a presentation deck. Use `om.evalMorphBox(f, knots)` + `om.lerpHexColor(...)` in Pure 2D Canvas so pills expand directly into notification/message cards, split cleanly `1 → N` into modular tiles, and merge back into Frame `0`.
6. **Google-Verified Full-Bleed UI & Macro Follow Camera:** Verify real app layouts, SVG icons, and hex colors before drawing UIs. Render apps **full-bleed** edge-to-edge (ban floating boxed mockup cards inside empty pastel margins), track active words/taps/reactions zoomed (`1.4×–2.6×`) via `om.evalFollowCamera2D`, and include crisp overlay assets when matching real apps.

## Minimal online example

Replace this example’s tokens with the selected direction. For an offline artifact, inline the runtime and assets.
```html
<!doctype html>
<html lang="en">
<body style="margin:0;background:#0a0a0c;display:grid;place-items:center;min-height:100vh">
  <canvas id="stage" style="width:min(96vw,1080px);aspect-ratio:16/9;border-radius:14px"></canvas>
  <script src="https://cdn.jsdelivr.net/gh/Chrixtia/open-mograph@main/dist/open-mograph-html.min.js"></script>
  <script>
    const om = window.OpenMograph;
    om.createMotionStage({
      canvas: document.getElementById('stage'),
      width: 1280, height: 720, fps: 60, durationInFrames: 300,
      sfxCues: [], // Add only the selected contacts.
      renderFrame: (ctx, f, { width, height }) => {
        const cam = om.evalCameraRig3D(f, [
          { s: 0, e: 80, dx: 90, dy: -20, zoomFactor: 1.08, ez: om.AE_EASE.aeFlowTail },
          { s: 58, e: 160, dx: -140, dy: 30, zoomFactor: 1.14, ez: om.AE_EASE.aeFlowMid },
        ], {}, { autoBank: true });
        ctx.fillStyle = '#F5F2EB'; ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.filter = om.computeCanvasBlurFilter(cam.velocity, cam.state);
        om.applyCameraCanvas2D(ctx, cam.state, width, height);
        const p = om.AE_EASE.expoSnap(om.clamp01(f / 26));
        ctx.scale(Math.pow(3.2, 1 - p), Math.pow(3.2, 1 - p));
        ctx.fillStyle = '#0A0A0C'; ctx.font = '800 84px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.fillText('Motion that flows.', 0, 0);
        ctx.restore();
      },
    });
  </script>
</body>
</html>
```
