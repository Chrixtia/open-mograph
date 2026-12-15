# Style Blueprint 02 — Kinetic Typography & Curved Lyric Flow

Inspired by flagship After Effects editorial title sequences and beat-locked lyric edits—uniting extreme font-family contrast, exponential scale-back slams, velocity-coupled variable axes, and curved wide-lens 3D type walls.

---

## Visual DNA & Restrained Contrast

- **Approved Editorial Palettes (`COLOR_GRADES`):**
  - *Dark Wall:* `COLOR_GRADES.obsidianVermilion` (`#0A0A0C` canvas, `#FFFFFF` primary ink, `#A1A1AA` muted line, `#FF3B1D` Signal Vermilion accent).
  - *Light Print:* `COLOR_GRADES.editorialPaper` (`#F5F2EB` paper, `#0A0A0C` primary ink, `#FF3B1D` strike/highlight bar).
- **Mandatory Font Stack Contrast:** Never render monotonous all-caps sans lines. Collide tight **`Roboto Flex Variable`** (`wght: 350–920`, `wdth: 96–151`, tracking `-0.035em`) with expressive **`Instrument Serif` Italic** (`scale: 1.18–1.25`) inside `<EditorialHeadline>`, guarded against overflow by `<AutoFitText>`.
- **Surface Texture:** Layer `<FilmGrain opacity={0.03} frame={f} />` (lossless PNG grain) + optional subtle `<FilmHalation intensity={0.22} />` on warm hero cuts.

---

## Camera Choreography & Velocity Coupling

Drive the camera with overlapping `CamMove3D` impulses and inertial Z-roll banking so headlines lean physically into horizontal whips:

```tsx
const cam = evalCameraRig3D(
  f,
  [
    {s: 0, e: 44, dx: -110, dy: -24, dry: -8, zoomFactor: 1.08, ez: AE_EASE.aeFlowTail},
    {s: 32, e: 96, dx: 220, dy: 48, dry: 14, zoomFactor: 1.14, ez: AE_EASE.aeFlowMid},
    {s: 78, e: 142, dx: -95, dy: -16, dry: -4, zoomFactor: 1.06, ez: AE_EASE.aeFlowSmooth},
    {s: 132, e: 170, dy: -620, drx: -24, zoomFactor: 0.72, ez: AE_EASE.expoIn},
  ],
  {focalLength: 1050},
  {autoBank: {gain: 0.09, maxDeg: 5.5}}
);
```

Couple camera velocity straight to live typography axes and chromatic dispersion:
- `const chroma = clamp((cam.velocity.speed2D / 28) * 3.8, 0, 4.5);` -> `<ChromaticSplit amount={chroma} angleDeg={cam.velocity.angleDeg}>`
- `<VariableKineticText velocitySpeed={cam.velocity.speed2D * 1.4} baseAxes={{wght: 780, wdth: 106, slnt: 0}} />`

---

## Signature Motion Mechanics

1. **Exponential Scale-Back Slam (`<ScaleSlamText>`):** Pull hero openers back from `4.4× → 1.0×` over `24–28` frames (`AE_EASE.expoSnap`) while compressing letter-spacing (`+0.14em → -0.04em`) and contracting `wdth` (`146 → 104`) + clearing optical blur (`14px → 0px`).
2. **Curved Wide-Lens Wall (`<OpticsCompensation>`):** Wrap multi-line lyric rigs inside `<OpticsCompensation curvature={0.62} vignette={0.58} edgeBlur={0}>` and tilt inactive lines along a cylindrical arc (`translateZ(-abs(dist) * 40px) rotateX(dist * 7.5deg)` + shallow-DOF blur `blur(2.5–3.5px)`).
3. **Editorial Redaction & Highlight Pill:** Sweep `<StrikeSweep color="#FF3B1D" progress={...} />` across struck words or trigger `<CursorTypewriter highlightWord="..." highlightProgress={...} />` over dark cards.
4. **Tier 2 Gated Subframe Whip:** Wrap peak exit/entry whip windows (`isWhipWindow = f >= exitStart`) in `<ShutterMotionBlur active={isWhipWindow} samples={4} shutterAngle={210}>` (`4×` cost strictly bounded to ~20 frames).

---

## Viewport Bounds, Sound Design & Anti-Patterns

- **Lyric Lock Check:** Run `verifySceneTimeline` on active line bounding boxes (`safeMarginPx: 48`) so fast `dry` tilts never clip first/last letters. Use `computeAutoFitFontSize` on dynamic phrases `> 18` chars.
- **Procedural SFX Pairing:**
  - Opening `<ScaleSlamText>` landing -> `impact` (`timeSec: startSec`, `gain: 0.78`)
  - `<StrikeSweep>` / whip-pan impulse -> `whoosh` (`durationSec: 0.34`, `pan: clamp(-vx/28, -0.7, 0.7)`)
  - Hero accent word pop -> `ui_tap` or bright `chime`
- **Avoid:** Unloaded system fonts (`"Inter"`, `"Helvetica"`), lighting up every word with `DeepGlow`, dead `V = 0` holds between consecutive lines, or `backdropFilter` inside CSS 3D walls.
