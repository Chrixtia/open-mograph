# Motion Physics, AE Speed Graphs & Continuous Keyframes

High-end After Effects edits feel fluid because **velocity never accidentally collapses to zero** between beats. Every motion segment either glides through C¹ spline tangents or hands momentum smoothly into an overlapping camera relay.

---

## 1. Why Sequential Keyframes Look Like PowerPoint

If you chain standard `interpolate(f, [0, 30, 60], [0, 300, 600], { easing })` or sequential `cubic-bezier(0.42, 0, 0.58, 1)` segments end-to-end:
- At frame `30`, velocity hits **V = 0** (dead stop).
- If direction changes from horizontal to vertical at frame `30`, the camera makes a **90° mechanical corner** instead of a physical inertia arc.

---

## 2. Dual-Mode AE Engine (`kit/curves.ts`)

### Mode A — Non-Stop C¹ Through-Velocity Splines (`evalTrack`)
Use `evalTrack` / `evalTrackWithVelocity` for layers, morphing cards, UI sliders, and continuous property curves.

```ts
import {evalTrack, evalTrackWithVelocity} from '@open-mograph/curves';

const cardX = evalTrackWithVelocity(f, [
  {frame: 0, value: -420, mode: 'stop'},         // starts from rest
  {frame: 28, value: 0},                          // default 'continuous': C1 velocity flows through!
  {frame: 56, value: 180},                        // still flowing smoothly
  {frame: 84, value: 0, mode: 'stop'},            // intentional landing
]);
// cardX.value, cardX.velocity (px/frame), cardX.acceleration
```

- **Interior `'continuous'` knots (default)** compute non-uniform Hermite tangents $m_i = (1 - \tau)\cdot \frac{1}{2}\left(\frac{\Delta y_+}{\Delta t_+} + \frac{\Delta y_-}{\Delta t_-}\right)$, guaranteeing left and right velocities match identically.
- Use `mode: 'stop'` **only** for intentional dramatic freezes on bass drops or critical small-text readability windows.
- Use `monotone: true` when you want zero overshoot on numbers, progress bars, or container dimensions.

### Mode B — AE Speed Graph Influence Solver (`aeSpeedBezier`)
In After Effects Graph Editor, designers set **Outgoing Velocity Influence %** and **Incoming Velocity Influence %** (e.g., `85% / 85%` whip, or `16% / 70%` snap):

```ts
const whip = aeSpeedBezier(85, 85);      // Easing.bezier(0.85, 0, 0.15, 1)
const snap = aeSpeedBezier(16, 70);      // Fast burst, silky decel
```

### Mode C — Additive Ping-Pong Null Camera Relay (`evalCameraRig3D`)
Derived from Alight Motion / AE nested null-layer rigs (`Shapes -> Null A -> Null B`):
- Start each new `CamMove3D` at **65%–84%** progress of the preceding move (`s_next = s_prev + 0.68 * dur_prev`).
- Because displacements add (`V_total = Σ V_i`), the decelerating tail of Move 1 blends into the accelerating ramp of Move 2, producing:
  1. Continuous non-zero speed across multi-target tours.
  2. Natural **curved inertia arcs** when changing direction.

```ts
const cam = evalCameraRig3D(f, [
  {s: 0,  e: 48, dx: 260, dy: -40, zoomFactor: 1.35, ez: AE_EASE.aeFlowTail},
  {s: 32, e: 82, dx: -180, dy: 120, dry: -12, zoomFactor: 1.25, ez: AE_EASE.aeFlowMid}, // starts at 66.7%!
], {focalLength: 1100}, {autoBank: {gain: 0.08, maxDeg: 5}});
```

---

## 3. Cross-Scene Velocity Handoffs (`handoffExit` / `handoffEnterToTarget`)

Hard cuts feel abrupt when Scene A finishes at rest and Scene B accelerates from rest. Instead, whip Scene A *into* the cut at velocity $v_{\text{out}}$ and launch Scene B *at* $v_{\text{out}}$:

```ts
const vOut = handoffExitVelocity(22, -960, 2.2); // px/frame at cut
// Scene A (last 22 frames): tx += handoffExit(f, dur, 22, -960, 2.2);
// Scene B (first 24 frames): const enter = handoffEnterToTarget(f, 0, 24, vOut, 960, 0);
```

---

## 4. When to Overlap vs Hold

| Pattern | Overlap / Flow | Intentional Hold / Slow Drift |
| :--- | :--- | :--- |
| **Camera tours & UI pans** | Always overlap 65%–84% | Brief beat freeze on heavy sub-drop (`<= 6` frames at 60 fps) |
| **Dynamic Island / card morphs** | Overlap scale + radius + content fade | Never stop container & text simultaneously |
| **Small body copy / HUD stats** | Gentle micro-drift (`0.1–0.25 px/f`) | Do not whip-blur unreadable dense paragraphs |
