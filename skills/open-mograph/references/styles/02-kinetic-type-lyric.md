# Style Blueprint 02 — Kinetic Typography & Curved Lyric Flow

Inspired by high-velocity AE editorial/lyric edits combining contrast font pairings, exponential scale-back slams, and velocity-coupled variable axes.

## Visual DNA
- **Canvas & Contrast:** Deep obsidian (`#0A0A0C`) or warm archival paper (`#F5F2EB`), finished with subtle `<FilmGrain opacity={0.03} />`.
- **Dynamic Typography System:** Never leave fonts static. Use bundled `Roboto Flex Variable` (`wght`, `wdth`, `slnt`) colliding with `Instrument Serif` Italic (`<EditorialHeadline>`) and exponential `<ScaleSlamText>` (`4.4× → 1.0×` with tracking compression).
- **Spatial Framing:** Wrap dark lyric walls in `<OpticsCompensation curvature={0.62} vignette={0.62}>` so lines wrap organically around the lens.

## Signature Motion & Curve Recipe
1. **Exponential Scale-Back Slam (`<ScaleSlamText>`):** Pull oversized titles back from `4.4× → 1.0×` while compressing letter-spacing (`0.14em → -0.04em`) and contracting `wdth` (`146 → 104`).
2. **Velocity-Coupled Variable Stretch (`<VariableKineticText>`):** Pass `velocitySpeed={cam.velocity.speed2D}` so text physically widens (`wdth: 100 → 136`) and leans (`slnt: 0 → -9°`) during peak camera whips.
3. **Mixed-Font Emphasis Swaps (`<EditorialHeadline>`):** Pair tight grotesque words with oversized `Instrument Serif` Italic highlight words (`<DeepGlow>`) and `<StrikeSweep>` editorial redactions.

## FX Stack & Anti-Patterns
- **FX Stack:** `<EditorialHeadline>`, `<VariableKineticText>`, `<ScaleSlamText>`, `<OpticsCompensation>`, restrained `<DeepGlow>`, `<ChromaticSplit>`, gated `<ShutterMotionBlur samples={4}>`.
- **Avoid:** Unloaded system `"Inter"` fallback, glowing every single word, monotonous all-caps sans-serif, or `V = 0` stops between lines.
