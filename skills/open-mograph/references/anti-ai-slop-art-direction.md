# Anti-AI-Slop Art Direction & Studio Polish Standards

Why do many LLM-generated Remotion videos look "AI-generated" even when their easing curves are smooth? Because motion physics alone cannot fix **fallback system fonts, debug telemetry copy, flat unreflected 3D primitives, and disconnected transitions.**

Hold every commercial render to these five studio rules:

---

## 1. Never Rely on Uninstalled System Fonts (`useWaitForFonts`)

Headless Linux VMs and CI containers lack `Inter`, `SF Pro`, or `Helvetica`—silently falling back to `Liberation Sans` and ignoring CSS `fontVariationSettings`.
- **Mandatory:** Bundle `@fontsource-variable/*` (or `@remotion/google-fonts`) directly in the Remotion project (`@fontsource-variable/roboto-flex/full.css`, `@fontsource-variable/inter`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`), import the CSS in `src/index.ts`, and call `useWaitForFonts()` in the root composition.

---

## 2. Dynamic Editorial Typography (No Monotonous All-Caps Sans)

Flat uniform sans-serif fade-ups scream template. Studio AE edits create typographic tension through **contrast and live axis motion**:
- **Contrast Pairings:** Collide tight neo-grotesques (`Roboto Flex Variable`, tracking `-0.035em`) with expressive **Editorial Serif Italic** (`Instrument Serif` italic) emphasis words via `<EditorialHeadline>`, anchored by restrained `JetBrains Mono` micro-labels only where authentic.
- **Velocity-Coupled Axes:** Drive `wght` (`100..1000`), `wdth` (`25..151`), and `slnt` (`-10..0`) directly from whip velocity (`computeVelocityFontAxes` / `<VariableKineticText>`) so headlines physically widen and lean into rapid swings.
- **Scale-Back Slams & Typing:** Mix exponential `<ScaleSlamText>` (`4.4× → 1.0×` with tracking compression), `<CursorTypewriter>` selection sweeps, and `<StrikeSweep>` redactions—never repeat the exact same reveal across consecutive scenes.

---

## 3. Ban "AI Tech-Demo" Clichés

Never put developer debug readouts or generic Tailwind dashboards on screen as ad copy unless the user explicitly asked for a telemetry overlay:
- **Banned Copy:** `STYLE 01 //`, `DRIFT < 0.000 px`, `3D FRUSTUM PARITY`, `C1 HERMITE SPLINE`, `60 FPS LIVE` pill badges, fake audio equalizer bars.
- **Banned Palettes:** Generic dark-navy `#0F172A` backgrounds saturated with simultaneous electric cyan `#38BDF8` + neon orange `#F97316` gradients.
- **Studio Standard:** Anchor every edit on a restrained 3–4 value editorial palette—e.g., **Obsidian `#0A0A0C` + Warm Paper `#F5F2EB` + Pure White `#FFFFFF` + ONE Signal Accent (`#FF3B1D` Vermilion or `#2563EB` Cobalt)**—finished with subtle `<FilmGrain opacity={0.03} />`.

---

## 4. Real Studio Reflections in Three.js (`<StudioEnvironment>`)

Bare `meshPhysicalMaterial` dark metals look dead black without an environment map.
- **Mandatory:** Mount `<StudioEnvironment intensity={1.2} />` (`THREE.PMREMGenerator` + `RoomEnvironment`) inside `<ThreeStage>` so metallic bevels and frosted glass slabs catch natural softbox reflections.
- Replace raw primitives (`octahedronGeometry` + wireframe) with precision beveled geometry (`RoundedBoxGeometry` multi-slab assemblies, chamfered rings, frosted glass layers).

---

## 5. Physical Match-Cut Bridges & Beat Pacing

- **No disconnected crossfades:** Bridge every scene boundary physically (a centered pill wrapping a headline and tilting into a 3D card; locked optical zoom diving into an inner dark viewport; 3D camera squaring up `ry → 0°` so 3D slabs flatten into a 2D Swiss grid).
- **No idle holds `> 0.6s`:** Keep zooms, cursor drags, Bézier handle interactions, or optical push-ins advancing briskly on beat.
- **Seamless README Loops:** For looping showcase/README ads, match Frame `0` and the final frame to the exact same hero dot/pill geometry on the identical background color.
