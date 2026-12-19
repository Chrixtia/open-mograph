# Style Blueprint 04 — Swiss / Neo-Brutalist Graphic Grid

High-precision international typographic style built from kinetic `1.5px` architectural hairlines, restrained archival ink-on-paper contrast, hard `overflow: hidden` editorial text masks, and geometric portal match-cuts.

---

## Visual DNA & Spatial Proportions

- **Approved Palette (`COLOR_GRADES.editorialPaper`):**
  - Background Paper: `#F5F2EB` (never raw blinding `#FFFFFF` on full-canvas editorial mats)
  - Primary Ink Block & Type: `#0A0A0C`
  - Structural Hairlines: `rgba(10, 10, 12, 0.22)` (`1.5px`)
  - Single Signal Accent: `#FF3B1D` Vermilion (used strictly on one active glyph/bar/pill per beat)
- **Typography Contrast:** Oversized `Roboto Flex Variable` (`wght: 860–920`, `wdth: 100–116`, tracking `-0.045em`) locked cleanly beside `Instrument Serif` Italic emphasis words inside hard-masked containers (`<EditorialHeadline>` / `<AutoFitText>`).
- **Safe Column Ratio Bounds:** When animating vertical grid splits (`colSplit = evalTrack(...)`), keep any headline-bearing column constrained inside **`[0.48, 0.68]`** of viewport width so dynamic words never wrap or clip against sliding borders.

---

## Signature Grid & Mask Choreography

```tsx
const split = evalTrack(f, [
  {frame: 0, value: 0.62, mode: 'stop'},
  {frame: 44, value: 0.54},
  {frame: 96, value: 0.64, mode: 'stop'},
]);
const wipeIn = AE_EASE.expoSnap(clamp01(f / 22));
const portalProg = evalSpringTrack(f, [
  {frame: 108, value: 0},
  {frame: 146, value: 1},
], {stiffness: 185, damping: 17, fps: 60}).value;

// Masked editorial cell with guaranteed horizontal breathing room
<div style={{width: `${split * 100}%`, padding: '48px 56px', overflow: 'hidden'}}>
  <div style={{transform: `translateY(${((1 - wipeIn) * 118).toFixed(1)}%)`}}>
    <AutoFitText text="Precise Code Motion" maxWidth={width * split - 112} maxFontSize={76} color="#0A0A0C" />
  </div>
</div>
```

---

## Motion Recipes & Loop Architecture

1. **Squaring Into the Grid (Match Cut In):** Inherit the exact centered bounding rect from a preceding 3D bevel slab (`ry -> 0°`) or dark UI window directly into a sharp-cornered Swiss block, then extend architectural hairline rules (`scaleX: 0 -> 1` via `AE_EASE.expoSnap`) outward to full bleed.
2. **Hard-Mask Cascade:** Reveal headline lines upward (`translateY: 118% -> 0%`) staggered by `5–7` frames inside `overflow: hidden` strips so words slice cleanly across invisible baseline edges with zero sloppy opacity ghosts.
3. **Organic Tension Counterweight:** Pair rigid rectilinear rules with ONE animated geometric counterweight inside an adjacent `#0A0A0C` ink cell—e.g. a spring-driven morphing `<MorphPath>` pill/circle or a vermilion `#FF3B1D` pendulum beacon.
4. **Seamless Loop Portal Closure:** For README and showcase loops, expand the centered `#0A0A0C` geometric pill (`backdrop` -> fullscreen), resolve the brand mark via `<TurbulentReveal>`, then collapse back to the exact `Frame 0` seed pill/dot proportions (`58×58` + `#FF3B1D` core) on `#F5F2EB` paper!

---

## Procedural SFX & Anti-Patterns

- **SFX Cues:** Crisp mechanical `ui_tap` ticks staggered cleanly on hairline expansions, tactile `shutter` click on hard mask locks, and smooth `chime` + `impact` on final portal closure.
- **Anti-Patterns:** Narrowing text columns `< 45%` width (clips headlines), mixing 3+ saturated neon colors, putting placeholder telemetry labels (`GRID RATIO 0.58`), or fading lines passively in-place without masked kinetic travel.

## Use the grid as a transition

In [SOLACE Studio’s Bauhaus](https://www.youtube.com/watch?v=tZb0Cd7Ivuc), rules organise the field before repeated tiles take over. Start with one intersection, grow a disc from it and repeat that cell across the page. Zoom into one cell until its edge becomes the next column rule. Check the intersection stays registered when the pattern changes density.
