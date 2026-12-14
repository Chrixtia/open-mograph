# Style Blueprint 04 — Swiss / Neo-Brutalist Graphic Grid

Inspired by international typographic style, kinetic editorial posters, and razor-sharp match-cut brand lockups.

## Visual DNA
- **Palette:** Warm archival paper (`#F5F2EB`), deep ink (`#0A0A0C`), and ONE crisp spot accent (`#FF3B1D` Signal Vermilion).
- **Grid Structure:** Crisp `1.5px–2px` hairline dividers animating across safe column bounds (`[0.48, 0.68]` when housing headlines) via continuous `evalTrack` splines so text never clips at narrow splits.
- **Typography & Masks:** Pair oversized `Roboto Flex Variable` (`wght: 900`, tight `-0.045em`) with `Instrument Serif` Italic accents revealed via hard `overflow: hidden` mask slides (`AE_EASE.expoSnap`).

## Signature Motion & Curve Recipe
1. **Geometric Match-Cut Entry:** Inherit the squared-up rectangle of a 3D slab or UI window directly into a Swiss grid cell so transitions feel physically continuous.
2. **Hard-Mask Editorial Stack:** Slide masked lines up (`118% → 0%`) staggered by `5–7` frames while a geometric pill/square morphs smoothly inside the adjacent ink block.
3. **Brand Portal Closure:** Expand the centered obsidian geometric pill across the canvas to transition into the final brand lockup (`<TurbulentReveal>` + `<EditorialHeadline>`), or contract back to the opening optical dot for seamless loops.

## FX Stack & Anti-Patterns
- **FX Stack:** Hard CSS `overflow: hidden` masks, `<EditorialHeadline>`, continuous hairline rules, `<MorphContainer blurBg={0}>`, `<FilmGrain>`.
- **Avoid:** Narrowing text cells tighter than the headline's pixel width (causes word clipping), muddy gradients, or debug labels (`GRID RATIO`, `C1 HERMITE SPLINE`).
