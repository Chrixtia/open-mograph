# Velocity Motion Blur, Locked Optical Zoom & AE Finishing FX

## 1. Hybrid 3-Tier Velocity-Based Motion Blur (`kit/motion-blur.tsx`)

### Tier 1 — `<VelocityBlur>` (Default, 1× Render Cost)
Uses instantaneous camera or track velocity `(vx, vy, vLogZoom)`:
- Computes speed magnitude $s = \sqrt{v_x^2 + v_y^2}\cdot\frac{\text{shutterAngle}}{360}$ and motion direction $\theta = \text{atan2}(v_y, v_x)$.
- Applies a counter-rotated SVG `<feGaussianBlur stdDeviation="${blurPx} 0" />` strictly along $\theta$ so streaks match the exact direction of travel in 360°.
- When `|vLogZoom|` spikes during an optical punch, layers subtle concentric scaled echoes (`radialEchoes`) toward the optical center.
- Completely bypasses DOM filters whenever blur `< 0.35 px`, keeping still/settle frames razor sharp.

### Tier 2 — `<ShutterMotionBlur>` (Hero Whips & Multi-Axis Rotations)
Wraps Remotion's physical subframe blender (`@remotion/motion-blur` `<CameraMotionBlur>`) with an `active` window gate so you pay the `6×–8×` subframe render cost **only** on peak whip frames (`10–18` frames around a cut) instead of the entire video.

> [!IMPORTANT]
> Inside `<ShutterMotionBlur>`, any component animating by frame **MUST** call `useCurrentFrame()` inside a child component of `<ShutterMotionBlur>`. Reading `frame` outside and passing it as a prop breaks subframe sampling.

### Tier 3 — `<VelocityPostEffect>` (`kit/three/`)
Full-screen GLSL fragment pass on `@remotion/three` rendering directional smear + radial zoom blur + subtle velocity-coupled RGB chromatic dispersion.

---

## 2. Locked Optical Zoom & Zero Anchor Drift (`kit/camera3d.ts`)

### Why Naive Zooms Feel Amateur
1. **Linear Scale Artifact:** `scale = lerp(1, 8, t)` races through `1× → 2×` in 14% of the duration and crawls through `4× → 8×` in 57% of the duration. **Fix:** interpolate exponentially in log space: `zoom = s0 * (s1 / s0)^u`.
2. **Off-Center Anchor Drift:** Simultaneously interpolating `x` and `zoom` linearly causes an off-center target to curve in a banana arc or drift away from screen center. **Fix:** `evalLockedOpticalZoom` uses reciprocal-scale weighting:
   $$w = \frac{1/s_0 - 1/s(u)}{1/s_0 - 1/s_1}, \quad \text{focus}(u) = \text{lerp}(A, B, w)$$
   When `fromFocus === toFocus`, the world target remains locked to the optical center with `< 0.01 px` error at any magnification.

---

## 3. Z-Depth & Optical Rack Focus (`kit/layout3d.tsx`)

Place cards, typography, particles, and backgrounds at distinct `z` coordinates inside `<Stage3D>`:
- Background atmosphere/grids: `z = -380` to `-180`
- Hero subject / active UI card: `z = 0`
- Foreground accent badges / cursor / particles: `z = +120` to `+240`

Animate `focusZ` inside `CamMove3D` (`dFocusZ`) with `dofAperture={0.015}` on `<Layer3D>` to pull focus cleanly from foreground cursor to hero card.

---

## 4. Composable AE Finishing FX (`kit/ae-fx.tsx`)

| Effect | AE Equivalent | Best Used For |
| :--- | :--- | :--- |
| `<DeepGlow>` | Deep Glow plugin | Highlighted lyric keywords, neon HUD accents, logo resolves |
| `<OpticsCompensation>` | Optics Compensation + Vignette | Wide-angle curved lyric spaces, UI macro immersion |
| `<TurbulentReveal>` | Turbulent Displace + Glow | Liquid energy brand/title reveals that snap sharp |
| `<ChromaticSplit>` | Quick Chromatic Aberration | Peak impact frames, HUD glitches, high-velocity camera whips |
| `<GlossyFloor>` | Mirror Floor + Contact Shadow | Floating 3D OS windows, Bento cards, product slates |
| `<SpecularSweep>` | CC Light Sweep | Glass UI highlights, premium metallic sheen |
| `<CrtCollapse>` | Anamorphic Power-Off Flare | Crisp commercial / edit outro closure |
