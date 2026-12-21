---
name: open-mograph-web-canvas
description: >-
  Create zero-install, single-file HTML5 Canvas motion graphics with true After
  Effects C1 splines, analytical springs, locked optical zoom, velocity blur,
  real-time WebAudio procedural SFX, and 1-click WebM export. Designed for
  chat-only AIs (ChatGPT Canvas, Claude Artifacts, Gemini, Grok Web, Meta Muse).
license: MIT
compatibility: Any modern browser (no Node.js, Remotion, or Python installation required)
---

# `open-mograph-web-canvas` — Zero-Install Single-HTML Motion Mode

Produce rich, deterministic 60 fps After Effects motion graphics inside a **single self-contained `.html` file**—zero Node.js, npm, Remotion, or headless Chromium setup required. Ideal for ChatGPT Canvas, Claude Artifacts, Gemini Canvas, Grok Web, and Meta Muse chat environments.

## Core Single-HTML Laws
1. **Use Real AE Math (Zero Linear CSS Slides):** Import the compact (`~5.7 KB` gzipped) [`open-mograph-html.min.js`](../../dist/open-mograph-html.min.js) (`https://cdn.jsdelivr.net/gh/Chrixtia/open-mograph@main/dist/open-mograph-html.min.js`), or inline `AE_EASE` / `evalTrack` / `evalSpringTrack` / `evalCameraRig3D` directly when completely offline.
2. **Deterministic Frame-Driven Canvas Draw:** Never mutate physics with `dt += elapsed` drift inside `requestAnimationFrame`. Drive every frame cleanly via `createMotionStage({ canvas, width: 1280, height: 720, fps: 60, durationInFrames, sfxCues, renderFrame })` so Play/Pause, timeline scrubbing, and WebM export stay frame-accurate.
3. **Built-In WebAudio Foley & WebM Export:** Wire `sfxCues` (`whoosh`, `ui_tap`, `chime`, `impact`) plus an interactive scrubber, Mute toggle, and `stage.exportWebM()` download button—see [`playground/index.html`](../../playground/index.html) for the complete reference implementation.
4. **Art direction.** Follow [motion direction](../open-mograph/references/motion-direction.md). Preserve the requested aesthetic and choose the type, palette and depth for the subject.
5. **Choose the change.** Keep comparison frames still. For a continuous transformation use `om.evalMorphBox`. For contact or travel use `om.evalTrackWithVelocity` with signed speeds.
6. **Reference fidelity.** Verify real app layouts, icons and colors. Use `om.evalFollowCamera2D` for a detail that needs tracking. Respect reduced motion.

## Minimal Self-Contained Artifact Template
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
      sfxCues: [{ frame: 1, type: 'impact' }, { frame: 75, type: 'whoosh' }],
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
