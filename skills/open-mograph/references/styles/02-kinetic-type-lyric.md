# Style Blueprint 02 — Kinetic Typography & Curved Lyric Flow

Use the structure of the words and the vocal rhythm to decide scale, spacing and emphasis. A change of weight, an empty line or a moving baseline may tell the story. The [lyric-video starter](../finished-video-starters.md#lyric-timing-and-type) demonstrates an editable cue sheet, masked typography and a fixed-camera treatment using original silent rehearsal lines.

---

## Visual DNA & Restrained Contrast

- **Example editorial grades.** Use the [chosen palette](../creative-direction.md) in the real project.
  - *Dark Wall:* `COLOR_GRADES.obsidianVermilion` (`#0A0A0C` canvas, `#FFFFFF` primary ink, `#A1A1AA` muted line, `#FF3B1D` Signal Vermilion accent).
  - *Light Print:* `COLOR_GRADES.editorialPaper` (`#F5F2EB` paper, `#0A0A0C` primary ink, `#FF3B1D` strike/highlight bar).
- **Type.** Select for the actual language and phrase. One face with a strong weight change may be enough. Use a contrast family only when it distinguishes a second voice. Verify glyphs and the widest state with `<AutoFitText>`. Keep the keyword legible on a declared cropped lyric plane.
- **Surface Texture (clean finish default):** **grain OFF, halation OFF**; opt in per register (`<FilmGrain opacity={0.03} />` / `<FilmHalation intensity={0.22} />`) only when the brief asks for filmic texture. Glow keyword/credit-only — never every word.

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
- **SFX (music-as-master, anchored accents only):** no procedural layer over vocal tracks unless requested; ≤1 cut SFX per 4–5s, −6…−10dB under lead, ducked, anchor frame = hit frame.
  - Distinguish an emphatic landing from a quiet read. Give only the former an impact if the soundtrack allows.
  - A visible moving edge may justify a travel sound. Place the peak on the action.
  - Hero accent word pop -> `ui_tap`/`chime` only if it earns its anchor
- **Avoid:** Unloaded system fonts (`"Inter"`, `"Helvetica"`), lighting up every word with `DeepGlow`, undeclared dead `V = 0` holds (declared reading holds legal), elastic bounce (house tokens, ≈4% overshoot — [motion-physics](../motion-physics-and-curves.md)), grain/halation on by default, or `backdropFilter` inside CSS 3D walls.

## Make a noun do the transition

In [McKenna Capener’s Espresso](https://www.youtube.com/watch?v=nZ_nkOKEWk4), illustrated objects alternate with words on flat colour fields. Pick one concrete noun in the lyric. Turn its round letter into the rim of an object, let the rim fill the frame and open the next line inside it. Check that the word reads before its counter changes shape.
