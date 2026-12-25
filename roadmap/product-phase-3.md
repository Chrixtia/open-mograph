# Phase 3 — Professional designer tools (P1)

[Product roadmap](../ROADMAP.md) · [AE execution briefs](README.md)

Start the headline field and layout checks with the composition and curve APIs. Add effect-related controls when FX-01 supports them. The early Phase 5 editor is required for the no-code acceptance test.

- [ ] **DES-01 Text layout:** multiline text, alignment, kerning, tracking, line height, text boxes, font fallback, Unicode graphemes and shaping; right-to-left where tested.
- [ ] **DES-02 Text animators:** per-character/word/line/group transforms, fill/stroke/opacity/tracking, range selectors, smoothness, order and stagger.
- [ ] **DES-03 Kinetic typography:** editable typewriter, reveal, lyric/caption timing, word-level emphasis and original headline examples with readability tests.
- [ ] **DES-04 Safe expressions:** declarative or sandboxed deterministic evaluation; time, property links, scalar/vector math, wiggle(), loopOut(), linear(), ease(); no arbitrary filesystem, shell or network access.
- [ ] **DES-05 Expression graph/controllers:** slider, checkbox, angle, point and color controls; dependency ordering, cycle detection, bounded evaluation and actionable errors. Unsupported imported expressions remain preserved but unevaluated.
- [ ] **DES-06 Reusable presets:** portable typed presets, versioned parameters, thumbnails/previews, editable timing and composition-independent controls; supported FFX mappings.
- [ ] **DES-07 FFX interoperability:** Broaden [FFX coverage](../ROADMAP.md#after-effects-interchange) with verified repeated definitions, legacy, transforms, text, masks, mixed presets and timing. Verify native and desktop routes independently and record missing plug-ins.
- [ ] **DES-08 Character rigging:** articulated hierarchies, bones, nulls, constraints, 2D inverse kinematics, pose controls and reusable rigs.
- [ ] **DES-09 Designer ergonomics:** align/distribute, guides, snapping, anchor management, safe areas, responsive layout, color tokens, swappable assets and accessible typography.
- [ ] **DES-10 Template authoring:** Ship an editable title first. Test linked controls, batch text variants and licensed logo replacement across three layouts. Then extend to lower thirds, logo reveals, social graphics, transitions, product shots and character rigs.

Exit gate: designers can reuse a parameterized title or rig, safely edit linked controls, animate text ranges and deliver editable projects without hand-editing source.
