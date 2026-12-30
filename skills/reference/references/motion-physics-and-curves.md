# Motion Physics, AE Speed Graphs & Continuous Keyframes

For serializable scalar/vector graphs, sampled speed/value curves and spatial Bézier paths, use [keyframe graph v1](keyframe-graph.md); the original evalTrack API remains available. For constant-distance travel, path following, tangent orientation and roving times see [advanced motion paths](motion-path.md).

Decide where momentum should continue and where the viewer needs a stop. See [motion direction](./motion-direction.md) for signed Bézier handles, exposure, references and review.

---

## 1. Why Sequential Keyframes Look Like PowerPoint

If you chain zero-end-speed curves like `cubic-bezier(0.42, 0, 0.58, 1)` end-to-end:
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
- Use `mode: 'stop'` for intentional freezes: bass drops, readability windows, and declared/budgeted holds (dead-air ≤20% runtime). Undeclared stillness still fails QA. Anticipation (pull-back dip ~4% / pre-flash wash 200–300ms before the hit) is authored explicitly — C¹ splines alone erase it.
- Use `monotone: true` when you want zero overshoot on numbers, progress bars, or container dimensions.

### Mode B — Bézier speed and influence
Use `evalTrackWithVelocity` for independent `inVelocity` and `outVelocity` in signed units per frame, or `velocity` to link them. Use influence percentages to change how long the handles act. The simpler `aeSpeedBezier` helper assumes zero speeds.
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
| **Camera tours & UI pans** | Try overlapping the moves for uninterrupted travel | Hold the frame for reading or comparison |
| **Dynamic Island / card morphs** | Overlap scale, radius and content reveal | Land together when the control is ready to read |
| **Small body copy / stats** | Let a separate marker move | Keep critical text sharp and stable |

---

## 5. House Motion Tokens for UI

Use these as starting points for controls. A symmetric ease suits a balanced start and stop. Try asymmetric influence for a quicker response or a longer landing. Frame counts scale with the locked fps.

| Token | cubic-bezier | Duration | Use |
| :--- | :--- | :--- | :--- |
| `snap` | `(0.16, 1, 0.3, 1)` | 200–400ms | UI state change, container morph landing |
| `whip` | `(0.87, 0, 0.13, 1)` | 200–300ms (6–10f) | Whip-pan, ≤1 per 4–5s, hides flip/swap |
| `pop` | `(0.22, 1.2, 0.36, 1)` | 220–350ms | Spatial pop, overshoot capped (below) |
| `exit` | `(0.55, 0.055, 0.675, 0.19)` | 150–250ms | Exits accelerate away, no linger |
| `emphasizedDecel` | `(0.05, 0.7, 0.1, 1)` | 400ms | Large/emphasized entrances |
| `emphasizedAccel` | `(0.3, 0, 0.8, 0.15)` | 200ms | Emphasized exits |
| `standard` | `(0.2, 0, 0, 1)` | 300ms | Default small UI move |
| `standardDecel` | `(0, 0, 0, 1)` | 250ms | Standard entrance |
| `standardAccel` | `(0.3, 0, 1, 1)` | 200ms | Standard exit |

**Overshoot ≈4% UI default** (pill/note settle 1.04→1.0); 10–15% only as a
deliberate pop (pin-drop); **never overshoot opacity/colour** (effects springs
are critically damped). **No elastic default anywhere.**

### Spring presets by intent (`evalSpringTrack`)

| Preset | Damping ζ | Overshoot | Use |
| :--- | :--- | :--- | :--- |
| `settle` (default) | ≈0.71 | ≈4% | UI container/pill/banner landing |
| `pop` (deliberate) | 0.52–0.60 | 10–15% | Single hero pop per act max |
| `effects` | ≥1.0 | 0% | Opacity, colour, blur — never bounce |

(ζ≈0.52 ⇒ ~15% overshoot is the old generic-bounce default; it is now `pop`-only.)

### Anticipation, stagger, follow-through

- **Anticipation 2–3f** before a hit: pull-back dip ~4% before push-in climax;
  accent/pre-flash wash ramps in 200–300ms *before* the state change, exits as wipe.
- **Stagger 40–60ms** per item (word 40–80ms, char 15–35ms), total capped ~400ms;
  derive from the beat grid, one reveal family per piece.
- **Follow-through:** secondary elements lag 50–100ms at 30–50% amplitude.
- **Micro-events are instant cuts** inside morphing pieces (avatar swap on eighth
  notes, typing 1 char/100ms, keypress on onset) — do not ease them.
- **Camera:** one rig + one focal length (50mm default); slow push 1.00→1.06–1.12
  per lyric line; settle before lyric reads; depth-plane parallax 0.3/1.0/1.15/1.6.
