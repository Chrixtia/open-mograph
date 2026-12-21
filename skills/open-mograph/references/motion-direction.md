# Direct motion from the brief

“After Effects quality” calls for control over timing, framing, compositing and finish. It leaves the animation style open. Use these decisions before choosing a starter. Sources below were consulted on 2026-12-21. The examples are original applications of those sources.

## 1. Write a testable beat

Complete this sentence for each shot in the board notes. “The viewer follows ___ from ___ to ___, recognizes ___ at frame ___ and can read ___ until frame ___.” Mark the part that should stay still. If a shot has two answers, stage them in sequence or remove one.

- **Lock the constraints.** Start with the exact copy, audience, output, exclusions and reference rights. Keep requested motion separate from choices you propose. A platform sets a safe area. It cannot tell you whether the camera should move.
- **Try two treatments in thumbnails.** Include one that leaves the camera fixed. Compare where the eye lands, whether the change is understandable on mute and how much readable time remains. Use the simpler treatment when both work equally well. For a reduced-motion request, preserve the information in a stable view. Avoid unnecessary translation, parallax, zoom and flashes.
- **Design the endpoints and the hardest in-between.** Check silhouette, value separation, foreground occlusion, line length and safe edges at delivery size. Give one element priority. Secondary motion should explain the result or the material, then get out of the way.

[IBM Carbon motion](https://carbondesignsystem.com/elements/motion/overview/) distinguishes routine feedback from expressive emphasis. Its durations concern interfaces. [W3C guidance on interaction-triggered animation](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) motivates the reduced-motion option for interactive work. Applying the principle to video here is an editorial choice.

| What the viewer needs | Candidate motion | What to check |
| --- | --- | --- |
| Recognize a change in the same control | Change state in place, or transform a retained contour | The selected edge and pointer continue to agree. |
| Follow an object across a space | Track it or let it cross a locked frame | Separate subject travel from camera speed. Check near and far layers for consistent parallax. |
| Compare quantities | Keep scale, unit, position and denominator stable. Change emphasis separately. | Freeze the middle. No interpolated mark should suggest a false value. |
| Feel a physical contact | Approach under load, change velocity at contact, let the material recover | Ground and shadow touch at the same frame. Mechanical parts respect their travel limits. |
| Read a line or a mark | Reveal by word or shape, then give it a clean read | Count dwell from the last essential glyph becoming legible. A still finish can be the strongest choice. |
| Understand a change of time or place | Cut on a gesture or use an occluding edge | Compare the last two outgoing and first two incoming frames. Match direction or motivate the reversal. |

Heer and Robertson's [animated transitions study](https://idl.uw.edu/papers/animated-transitions) compares direct and staged chart changes. Use staging where it makes correspondence easier to see. No one technique wins every brief.

## 2. Set the path, then the speed

Adobe separates [spatial and temporal interpolation](https://helpx.adobe.com/after-effects/using/keyframe-interpolation.html). Sketch the path with equal-time dots. A gap that suddenly closes suggests an unintended stop. A corner without a force suggests a path problem. Correct the path before polishing the speed graph.

In the [Graph Editor](https://helpx.adobe.com/after-effects/using/speed.html), velocity and influence are separate. Easy Ease gives zero speed and 33.33% influence on each side. Use that when both ends should rest. A train passing a landmark needs through-speed. A landing can need different speeds before and after impact.

```ts
// A 360 px/s pass at 60 fps, then a stop. Sample at fractional frames too.
const x = evalTrackWithVelocity(frame, [
  {frame: 0, value: 0, outInfluence: 32},
  {frame: 30, value: 120, inInfluence: 38, velocity: 360 / 60, outInfluence: 30},
  {frame: 60, value: 240, inInfluence: 48},
]);
```

- For the engine's scalar tracks, `velocity` is signed property units per frame. Divide units per second by the locked fps. Use `inVelocity` and `outVelocity` for separate handles. Equal values can still describe an excursion. A zero-length handle cannot impose a speed.
- `inInfluence` and `outInfluence` are percentages of the adjacent segment's time. The engine constructs each value handle as speed times handle duration, then solves the time coordinate of the cubic as in [CSS Easing](https://www.w3.org/TR/css-easing-1/#cubic-bezier-easing-functions). This is a scalar model. It does not import an AEP or reconstruct a multidimensional AE spatial path.
- A side-specific speed or influence selects Bézier interpolation on that segment. Unspecified Bézier speeds are zero. Without Bézier controls, `evalTrack` uses its usual Hermite spline. Outgoing `hold` takes priority, then custom `easing`. At an exact interior key the reported derivative is the incoming one. Check just after it for outgoing speed.
- Inspect frames before, on and after the contact. For an uninterrupted pass compare signed velocity on both sides. For a change in direction check the cause. Use a monotone spline for data and clamp bounded channels. Explicit speed handles can overshoot.

## 3. Composite with a purpose

- **Reveal.** Adobe's [traveling mattes](https://helpx.adobe.com/after-effects/using/track-mattes-and-traveling-mattes.html) separate the moving boundary from the fill. Use an SVG clip path for a hard edge, a mask for partial coverage or a canvas clip. Keep the layer underneath opaque until covered. Examine the halfway frame for a gap or doubled edge.
- **Type.** Adobe's [range selectors](https://helpx.adobe.com/after-effects/using/animating-text.html) can target a line, word or character. Choose the unit that carries meaning. Keep complex scripts shaped and measure the final font. Stagger within the available arrival time. Protect at least `max(0.8, words / 3.5)` seconds of actual reading time under this skill's policy. Record `"readableFrames": [30, 150]` for a two-second read on frames 30 through 149 at 60 fps. Use absolute frame numbers and exclude entry and exit. Validation checks the declared interval. Confirm it against the render.
- **Exposure.** [Shutter angle and phase](https://helpx.adobe.com/after-effects/using/assorted-animation-tools.html) govern exposure length and offset. For a centered 180° shutter sample from frame −0.25 to +0.25. At 20 px/frame that spans about 10 px. Check thin strokes and fast rotations. Use [Remotion subframes](https://www.remotion.dev/docs/motion-blur/camera-motion-blur) selectively and read time inside the sampled child. Protect stationary type. A deliberate stepped drawing may need no blur.
- **Sound.** Check the edit muted first. For audible work, place attacks on the visible contact and let tails decay across the edit. Keep supplied speech clear. Compare actual decoded audio with picture before making sync claims.

## 4. Check for bias

Run the same brief with the same source assets and delivery settings. Keep all cases chosen in advance. Compare one decision at a time. For timing, hold art, keys, frame rate and edit points fixed. Randomize which side viewers see, play in sync with sound muted, allow ties, and collect their answers before revealing versions. Record any defects with timestamps. Report the sample and limitations.

Inspect the real focal region even when it sits outside the center. The full-frame audit can flag freezes, but background motion can hide a stuck subject. Review the entire film, plus every handoff at reduced speed. A technical score, a contact sheet or the author's own preference cannot certify artistic quality.

### Optional offline timing review

For the specific speed test above, export two short drafts per film. Keep all influence handles. Set only the explicit Bézier speeds to zero for the control. Verify those design constraints in the source. Use a neutral question in `pairs.json` and keep the file paths relative to it.

```json
[
  {
    "id": "Crossing",
    "question": "Can you follow the rider through the intersection?",
    "authored": "draft/crossing.mp4",
    "control": "control/crossing.mp4"
  }
]
```

Run `node scripts/compare.mjs pairs.json review.html` from the skill with FFmpeg (libx264) and ffprobe on PATH. Use a fresh output path outside `scripts/`. The tool checks upright, even, square-pixel inputs, matching dimensions, constant frame times from zero and equal frame counts within each pair. It joins each pair into one silent video so both sides share the same clock. It cannot verify artistic equivalence.

Open the resulting HTML in an H.264-capable browser. It embeds both drafts, so keep the resolution modest and share it only with authorized viewers. The page shuffles sides independently on load. Watch once at full speed. Use the 0.5× button for slow replay or the slider for frame steps. The last choice unlocks a local JSON download. There is no telemetry. The key is hidden in the interface, readable in the source. An author who knows the treatments cannot serve as an independent reviewer.
