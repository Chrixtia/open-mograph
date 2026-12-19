# Style Blueprint 08 — Editorial Collage, Paper Cutouts & 35mm Halation

Tactile analog-meets-digital motion craft blending crisp cutout photography, torn archival paper mats, subtle `12 fps` quantized collage jitter floating inside buttery `60 fps` `CameraRig3D` dollies, warm Kodak `<FilmHalation />`, and lossless cinema grain.

---

## Visual DNA & Mixed-Frame-Rate Tension

- **Palette (`COLOR_GRADES.kodakWarm` or `COLOR_GRADES.editorialPaper`):**
  - Warm Cream Paper / Kodak Obsidian (`#F5F2EB` / `#110E0B`), warm espresso ink (`#1E1813`), burnt ember accent (`#FF3B1D` / `#F59E0B`), off-white cardstock bevel (`#FAF8F3`), contact drop shadow (`0 18px 46px rgba(0,0,0,0.28)`).
- **12 fps Cutouts Over 60 fps Camera (Mixed Cadence Secret):**
  Quantize decorative stamps, cutouts, highlighter strokes, and tape peels to `12 fps` (`const f12 = Math.floor(f / 5) * 5;` at `60 fps`) while keeping the main `<Stage3D>` camera gliding continuously at **`60 fps`**. That contrast creates authentic handmade mixed-media energy while passing `60 fps` motion smoothness audits effortlessly!
- **Analog Finishing Layer:** Stack `<FilmHalation intensity={0.34} tint="255, 72, 36">` + `<FilmGrain opacity={0.04} frame={f12} />` + subtle CSS `getColorGradeStyle('kodakWarm')`.

---

## Cutout Collage & Halation Recipe

```tsx
const f12 = Math.floor(f / 5) * 5; // 12 fps tactile cutout clock at 60 fps master
const cam = evalCameraRig3D(f, [
  {s: 0, e: 120, dx: 130, dy: -40, dry: -6, zoomFactor: 1.12, ez: AE_EASE.aeFlowTail},
  {s: 90, e: 210, dx: -160, dy: 55, dry: 8, zoomFactor: 1.15, ez: AE_EASE.aeFlowMid},
], {focalLength: 1050}, {autoBank: true});

const cardTilt = evalSpringTrack(f12, [
  {frame: 8, value: -6},
  {frame: 38, value: 2.5},
], {stiffness: 170, damping: 14, fps: 60}).value;

<FilmHalation intensity={0.32}>
  <Stage3D camera={cam} background="#110E0B">
    {/* Defocused archival paper backdrop (z=0) */}
    <Layer3D x={0} y={0} z={-40} style={{filter: 'blur(3.5px) brightness(0.82)'}}>
      <PaperTextureGrid frame={f12} />
    </Layer3D>

    {/* Crisp foreground cutout card (z=50) moving on tactile 12fps posterized steps */}
    <Layer3D x={0} y={-20} z={50} rz={cardTilt}>
      <PolaroidCutoutCard borderPx={18} shadow />
    </Layer3D>
  </Stage3D>
  <FilmGrain opacity={0.042} frame={f12} />
</FilmHalation>
```

---

## Signature Motion Touches & Sound Design

1. **SVG Highlight Brush Marker:** Sweep an irregular organic marker band (`clipPath` / `scaleX`) behind serif italic keywords on a `12 fps` quantized step curve (`f12`).
2. **Depth-Parallax Cutouts:** Place 2–3 layered paper notes, tape strips, and monochrome portrait stamps across `z: -30`, `z: +15`, and `z: +56` so gentle `CameraRig3D` pans unlock natural parallax without heavy WebGL geometry.
3. **SFX Pairing:** Mechanical film/camera `shutter` snaps (`timeSec: sceneStart`, every major `12 fps` cutout stamp reveal), warm soft `whoosh` on long 60 fps camera drifts, and gentle `riser -> impact` on dramatic redactions.
- **Anti-Patterns:** Stepping the *entire* composition to `12 fps` (can trigger choppy frame-diff variance penalties—always keep the 60 fps camera moving continuously!), flat sharp digital vectors lacking borders/shadows, or neon cyberpunk gradients that clash with warm archival collage aesthetics.

## Register the cutout to the paper

In Jeff MB’s collage exercise, a counting hand changes poses against creased paper. Try pinning a cutout at the wrist, swapping the finger poses on stepped frames and carrying the same torn edge and contact shadow through each swap. Inspect the wrist at full resolution. Accidental shifts there make a deliberate pose change look like a registration error.
