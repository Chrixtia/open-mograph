# Anti-AI-Slop Art Direction & Studio Polish Standards

Why do many LLM-generated Remotion videos look "AI-generated" even when their easing curves are smooth? Because motion physics alone cannot fix **fallback system fonts, debug telemetry copy, flat unreflected 3D primitives, plain lonely cards on empty solid backgrounds, repeated scene templates, and disconnected transitions.**

Hold every commercial render to these ten studio rules:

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

## 5. Continuous Shared-Element Transform Morphs (Hard Ban on Slide/Carousel Cuts)

- **Strictly Ban Slide/Carousel Deck Cuts:** NEVER transition between scenes by sliding Scene A off left/right/up/down while sliding Scene B on, swapping disjoint `<Sequence>` blocks with hard cuts, or fading unrelated full-screen cards over each other. `validateStoryboard()` automatically rejects `slide-in`, `slide-out`, `slide-left`, `slide-right`, `carousel`, `push-transition`, `wipe-cut`, and `hard-cut` bridges.
- **Transform Existing Physical Surfaces Scene → Scene:** Keep shared containers alive across a **single continuous canvas** (`<Stage2D>` for Pure 2D, or `<Stage3D>` when tilted 3D is requested) using `evalMorphBox()` + `<MorphBox2D>`:
  - **Expand / Compress:** Dynamic Island pill (`210×54, r=27`) stretches & recolors directly into a Notification Card (`760×204, r=36`) → iMessage Window (`790×530, r=40`).
  - **Detach & Retarget:** An active child element (e.g., an outgoing blue speech bubble) detaches and morphs position/width/radius/color (`#007AFF → #FFFFFF`) into the next act's Spotlight Search pill while its parent container compresses into a Smart Stack widget.
  - **Split (`1 → N`) & Merge (`N → 1`):** Split one card cleanly from its exact bounding rectangle into `N` modular Control Center tiles on beat, then physically converge `N → 1` back into the closing brand card and Frame `0` loop pill:
  ```tsx
  const heroBox = evalMorphBox(frame, [
    {frame: 0, x: 0, y: 0, width: 210, height: 54, radius: 27, bg: '#0A0A0D', mode: 'stop'},
    {frame: 58, x: 0, y: 92, width: 760, height: 204, radius: 36, bg: '#FFFFFF'},
    {frame: 170, x: 0, y: 12, width: 790, height: 530, radius: 40, bg: '#FFFFFF'},
  ]);
  return <Stage2D><MorphBox2D box={heroBox}>...</MorphBox2D></Stage2D>;
  ```
- **No idle holds `> 0.6s` & Seamless Loops:** Match Frame `0` and the final frame to the identical pill/dot geometry on the identical background color.

---

## 6. Zero Repeatable Hero Components (1-of-1 Scene Rule)

Nothing marks a motion edit as "automated template output" faster than seeing the exact same player card, photo frame, or layout shell appear multiple times in one video with only the photo or text swapped.

- **Hard Ban on Re-Mounting Hero Components:** Every act/scene in a video MUST introduce a **unique hero UI surface, visual motif, and compositional architecture**. Never reuse `<MusicCard>`, `<PhotoFrame>`, or `<MessageCard>` across two scenes of the same edit.
- **What MAY Be Shared vs. What MUST Be Unique:**
  - **Shared (Engine & Tiny System Atoms Only):** Low-level motion/typography utilities (`<Stage3D>`, `<Layer3D>`, `<FilmGrain>`, `<EditorialHeadline>`, `<OpticsCompensation>`) and tiny OS system chrome (`StatusBar`, `HomeIndicator`, cursor arrow, small vector icons).
  - **Strictly 1-of-1 Per Scene:** The primary focal container, spatial layout, UI surface, and core interaction mechanic (`Act1`: Lock Screen, `Act2`: Photos Editor, `Act3`: iMessage Thread, `Act4`: System Alert → Fullscreen Live Lyrics, `Act5`: Home Screen Smart Stack Grid + Dock, `Act6`: NameDrop Contact Poster).
- **Pre-Build Scene Uniqueness Matrix (Mandatory Before Writing JSX):** Draft a scene table verifying that no two scenes share the same:
  1. Hero Component / File
  2. OS Surface or Visual Motif
  3. Lighting / Light-vs-Dark Mode Balance
  4. Hero Interaction Mechanic

---

## 7. Authentic Full-Bleed App UIs, Google References & Macro Follow Camera

Floating a shrunk `1:1` rounded container card inside empty solid/pastel margins looks like an unpolished wireframe mockup rather than a real AE UI edit.

- **Always Research Real App UIs First:** Look up current screenshots/design specs on Google for every app featured (exact headers, nav bars, icons, reaction trays, typography sizes, and hex codes) and render native vector chrome or clean PNG overlay assets rather than simplified placeholder boxes.
- **Ban Boxy Floating App Cards (Go Full-Bleed Edge-to-Edge):** Fill `100%` of the frame edge-to-edge with authentic OS/app interfaces (or true `1080×2340` inside a `1680×2940` bleed plane for opt-in 3D macro). Never enclose Instagram, Duolingo, Facebook, Discord, YouTube, or X inside floating rounded containers bordered by blank margins.
- **Mandatory Macro Zoom & Follow-Through Tracking (`evalFollowCamera2D`):** Never leave a UI parked statically at `1.0×`! Stay zoomed (`1.4×–2.6×`) directly on active UI actions—following words left-to-right, tracking snapped chips/reactions/chat lines, and zooming through portals into the next full-bleed app.
- **Authentic HIG Contrast & Zero 3D `backdropFilter`:** Support genuine Light/Dark hex contrast, diagonal sunlight glints (`<SpecularSweep>`), and 2D blurred wallpaper layers strictly **behind** `<Stage3D>` when using 3D. See [01-os-bento-ui.md](./styles/01-os-bento-ui.md).

---

## 8. Literal Lyric-to-App Metaphors & Cross-App Ecosystem

Top AE mograph editors don't force every beat through generic iOS system cards—they turn each spoken/sung phrase into a **literal interactive app pun** across the entire everyday software ecosystem:

- **Cross-App Surprise:** Combine native OS UI (Lock Screen, iMessage, Mail Swipe-to-Trash, Find My Radar, Home Screen, Slide-to-Power-Off) with recognizable real-world apps (**Adobe Lightroom Color Mix**, **Safari/Google Search & Clear History**, **Google Translate**, **Instagram Double-Tap Heart**, **Spotify Repeat-1**, **Duolingo**, **Discord/Game Disconnect Errors**, **Windows BSOD**, **macOS PIN Lock**).
- **Match Words to Native Mechanics:** *"fade to grey"* → Lightroom Orange Saturation slider `0 → -100`; *"forget you"* → Google Search + Safari `"Clear History"`; *"my dearest"* → Google Translate Korean-to-English + tapping QWERTY keys; *"throw it away"* → iOS Mail red swipe-to-Trash; *"right next to you"* → Find My 3D Precision Radar (`0.1 ft`); *"fall in love"* → Instagram double-tap heart burst; *"on repeat"* → Spotify `Repeat 1` glowing pulse.
- **Diegetic Creator Watermarks:** Hide creator handles naturally inside authentic UI fields (Instagram author handle, iMessage contact subtitle, lock-screen disclaimer, BSOD URL, or slide-to-power-off fine print) instead of tacky floating corner stamps.

---

## 9. Shallow-DOF Rack Focus Hierarchy (Zero Flat Uniform Sharpness)

Rendering an entire 16-icon Home Screen, QWERTY keyboard, Mail inbox, or street map at 100% uniform optical crispness scatters the viewer's eye so the edit feels like a flat UI recording with no focal center.

- **Separate Hero Planes (`Layer3D z > 0`) from Peripheral Chrome:** Lift the beat's focal banner, smart widget, notification, or photo card onto a raised foreground layer (`z: +40..+68` with deep contact shadow) above the base canvas (`z: 0`).
- **Apply CPU-Safe Peripheral Defocus (`filter: blur(2.5px–6px)` + brightness/opacity falloff):** Softly blur surrounding iOS app grids, inactive keyboards, modal backgrounds, neighbor inbox rows, and map street geometry behind the sharp hero subject—**never** `backdropFilter` inside CSS 3D `preserve-3d`.
- **Keep Auxiliary Controls Subordinate:** Soften secondary dials (`Luminance`/`Hue`) and inactive lyric lines (`opacity: 0.25–0.65`, slight blur) so the active hero word/control always reads in under `0.2s`.

---

## 10. Persistent Lyric & Headline Viewport Lock

An aggressive camera pan can accidentally leave a scene's sung lyric **off-screen at frame `0`** (e.g., search bar at `localY = 230` when camera starts at `y = -650`) or **scroll the hero lyric off the top edge mid-beat** while dwelling on a filler UI row.

- **Viewport Safety Bounds Formula:** For a tall canvas of height `H_phone` centered at `0` (`worldY = localY - H_phone / 2`), a camera centered at `camera.y` with zoom `Z` inside a viewport of height `H_view` shows:
  `localY ∈ [camera.y + (H_phone / 2) - (H_view / (2 * Z)) + margin, camera.y + (H_phone / 2) + (H_view / (2 * Z)) - margin]`.
  Verify mathematically that every scene's sung lyric / primary headline stays inside those bounds across **BOTH start and end frames** of its musical phrase!
- **No Unwanted Filler Telemetry/Badges:** Never invent cheesy synthetic overlay tags like `"DETECTED MEMORY · NAME"` or floating lyric badges when authentic OS UI elements (the message bubble, search query, notification banner, translation card, or Spotify Live Lyrics card) can present the copy cleanly in-world.

