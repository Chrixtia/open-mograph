---
name: canvas
description: Implement a Single-HTML Canvas animation from an approved board.
license: MIT
---

# Canvas

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Produce rich, deterministic 60 fps After Effects motion graphics inside a **single self-contained `.html` file**—zero Node.js, npm, Remotion, or headless Chromium setup required. Ideal for ChatGPT Canvas, Claude Artifacts, Gemini Canvas, Grok Web, and Meta Muse chat environments.

## Composite decoded frames

For VFX, follow the [shot and plate guide](../reference/references/vfx-cgi.md). Let the reference set the look. Apply UI palette and typography defaults only to UI work. The current runtime exposes `keyScreen`, `trackMatte`, `depthFog`, `overLinear`, `decodeRgba` and `encodeRgba`. Use matching dimensions and origin-clean sRGB pixel data. For example, with `om = window.OpenMograph` and an actual three-byte screen sample, `om.encodeRgba(om.overLinear(om.keyScreen(source.data, {screen: sample}), om.decodeRgba(back.data)))` returns straight RGBA bytes. Inspect the matte before the composite. Profile at delivery size and cache static passes.

## Core Single-HTML Laws
1. **Use Real AE Math (Zero Linear CSS Slides):** Import the compact `open-mograph-html.min.js` (`https://cdn.jsdelivr.net/gh/Chrixtia/open-mograph@main/dist/open-mograph-html.min.js`), or inline `AE_EASE` / `evalTrack` / `evalSpringTrack` / `evalCameraRig3D` directly when completely offline.
2. **Draw from the frame number.** Use `createMotionStage({ canvas, width, height, fps, durationInFrames, sfxCues, renderFrame })`. Avoid incremental physics in `requestAnimationFrame`. Browser WebM capture follows a real-time clock and can drop frames on slow devices. For an exact master, step through every frame offline and mux the cue sheet at the same fps.
3. **Sound.** Spot only justified actions. Set `sfxCues: []` for silence and protect any voice or music. The current runtime supports seeded paper, wood and water contacts with `frame` (start), `gain`, `pitchHz` and `durationSec`. Wire a mute toggle and `stage.exportWebM()`. Unmute by user gesture to include the effects in the capture. Verify the exported streams.
4. **Art direction.** Follow [motion direction](../reference/references/motion-direction.md). Preserve the requested aesthetic and choose the type, palette and depth for the subject.
5. **Choose the change.** Keep comparison frames still. For a continuous transformation use `om.evalMorphBox`. For contact or travel use `om.evalTrackWithVelocity` with signed speeds.
6. **Reference fidelity.** Verify real app layouts, icons and colors. Use `om.evalFollowCamera2D` for a detail that needs tracking. Respect reduced motion.
   **Type and color.** Choose a licensed face for the real words and script, or use no type. Await `document.fonts.load` and `document.fonts.ready`, measure with `ctx.measureText` and inspect glyphs. Derive ink, field and emphasis from the project, check text contrast in motion and pair color with another cue. Embed the licensed font and runtime in offline deliveries.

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

## Handoff

Pass the HTML and its playback settings to [draft](../draft/SKILL.md). Embed the runtime before claiming offline playback. Follow the [handoff rules](../reference/references/handoff.md).
