# Style Blueprint 05 — Data-Viz, Editorial Charts & Vox Maps

Authoritative Vox / NYT / Pudding–style data storytelling uniting editorial paper aesthetics, spring-driven bar/line/donut animations (`<KineticChart>`), tabular animated counters (`<AnimatedCounter>`), leader callouts, and camera-tracked SVG route maps (`<MorphPath>`).

---

## Visual DNA & Editorial Restraint

- **Palette.** Build a legible scale around the data and background. A single comparison may use one emphasis color. For categories or diverging data, preserve meaning with direct labels, shapes and an appropriate scale.
  - Separate context from the argument through luminance and weight. Verify the same comparison in grayscale. Use [creative direction](../creative-direction.md) for color roles.
- **Typography.** Use a face with real tabular figures and `fontVariantNumeric: "tabular-nums"` for moving numbers. Check units, decimal separators and the widest value with the labels visible.
- **Clear Hierarchy:** Animate one focal metric + comparative context series—never crowd 12 unstyled Excel columns onto screen simultaneously.

---

## Signature Engine Primitives & Choreography

Use `@open-mograph/engine/dataviz` alongside `CameraRig3D` so the camera subtly tracks the climbing metric or glides smoothly across annotated map stops:

```tsx
const cam = evalCameraRig3D(f, [
  {s: 0, e: 60, dx: 0, dy: -20, zoomFactor: 1.06, ez: AE_EASE.aeFlowTail},
  {s: 45, e: 140, dx: 110, dy: 20, zoomFactor: 1.12, ez: AE_EASE.aeFlowMid},
  {s: 120, e: 180, dx: -110, dy: 0, zoomFactor: 0.94, ez: AE_EASE.aeFlowSmooth},
]);

<Stage3D camera={cam} background="#F5F2EB">
  <Layer3D x={0} y={-210} z={0}>
    <AnimatedCounter f={f} startFrame={6} dur={42} value={93.3} decimals={1} suffix="%" fontSize={88} />
  </Layer3D>
  <Layer3D x={0} y={40} z={20}>
    <KineticChart
      f={f}
      type="horizontalBar"
      startFrame={18}
      stagger={9}
      width={860}
      height={320}
      unit="%"
      data={[
        {label: 'Programmatic Verifier', value: 93.3, highlight: true},
        {label: 'VLM Judge Average', value: 84.5},
        {label: 'Unverified Generation', value: 33.8},
      ]}
    />
  </Layer3D>
</Stage3D>
```

---

## Map Routes & Callout Leader Lines

1. **Animated Route & Highlight Drawing:** Animate SVG route `<path strokeDasharray={len} strokeDashoffset={len * (1 - prog)} />` paired with an off-center `evalLockedOpticalZoom` tracking the leading dot across waypoints so every stop holds crisp framing.
2. **Leader Annotation Pins:** Elevate key map callouts (`<Layer3D z={32}>`) with soft elliptical shadow, connecting dashed rule extending smoothly (`scaleX: 0 -> 1`), and `<AutoFitText>` stat chip.
3. **Morph Transitions Between Metrics:** Morph bar silhouettes into pie/trend contours or icon shapes smoothly using `<MorphPath fromPath={...} toPath={...} progress={...} />`.

---

## Procedural SFX & Anti-Patterns

- **SFX.** Give the key change one cue if it helps comprehension, especially on a silent chart. Under narration, omit effects unless requested. Avoid ticking through every data point.
- **Anti-Patterns:** Missing `tabular-nums` (causing twitching width), simultaneous flat `opacity: 0 -> 1` chart fades without geometric growth, unreadable tiny `< 13px` axis labels, or raw rainbow multi-hue bars lacking one focal highlight.

## Keep the unit visible

Study the unit grids in [Vox’s wealth inequality explainer](https://www.youtube.com/watch?v=6Xa9T2OMzmw). For a part-to-whole comparison, establish the value of one tile before multiplying it into a labelled grid. Move those same tiles into groups and retain the denominator. Reconcile the group totals with the source and disclose any rounding before highlighting the takeaway.
