# Style Blueprint 01 — OS / Bento / Glass UI Kinetic

Inspired by Apple Dynamic Island product films, Linear/Raycast composer interactions, and macOS tilted 3D UI edits.

## Visual DNA
- **Surfaces:** Warm tactile studio paper (`#F5F2EB → #E7E3D8`) paired with brushed obsidian UI (`#0E0F13` with crisp `1px solid rgba(255,255,255,0.14)` bevel borders) and ONE razor-sharp signal accent (`#FF3B1D` or `#2563EB`).
- **Typography:** Bundled `Inter Variable` + `Roboto Flex Variable` paired with `Instrument Serif` Italic for editorial emphasis (`<CursorTypewriter highlightWord="flows." />`).
- **Depth:** Tilt hero UI windows `rx: 8–14°`, `ry: -14–18°`, ground them over `<GlossyFloor>`, and sweep light across glass bezels with `<SpecularSweep>`.

## Signature Motion & Curve Recipe
1. **Elastic Pill-to-Window Morph (`MorphContainer`):** Start from a tight optical dot/pill (`56×56` → `280×56`) → unfold smoothly into a full composer frame using `evalTrack` continuous splines.
2. **Authentic Micro-Interactions (No Fake Bar Charts):** Animate real `<CursorTypewriter>` typing + highlight sweeps, or a crisp pointer cursor physically dragging an interactive **AE Speed Graph Bézier handle** from linear corner to 88% curve spike.
3. **Locked Optical Zoom Dive:** Orbit around the window, then dive straight into the dark preview viewport via `evalLockedOpticalZoom` until it fills `100%` of the frame as a physical match cut to the next scene.

## FX Stack & Anti-Patterns
- **FX Stack:** `<Stage3D velocityBlur>`, `<GlossyFloor>`, `<SpecularSweep>`, `<CursorTypewriter>`, `<FilmGrain opacity={0.03} />`.
- **Avoid:** Debug labels (`STYLE 01 //`, `60 FPS LIVE`), fake pulsing audio equalizers, Tailwind navy/cyan/orange cards, or dead `> 0.6s` pauses after zooming in.
