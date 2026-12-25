# Phase 2 — Native effects and compositing (P1)

[Product roadmap](../ROADMAP.md) · [AE execution briefs](README.md)

Start the title matte and safe resume early. Remaining effects depend on the renderer contract and their animation properties. Each original effect needs a stable ID, typed parameters/units/defaults, ranges, keyframe support, CPU/GPU compatibility, preview, tests and a guide. Reuse existing effects and distinguish equivalent behavior from artistic analogues.

- [ ] **FX-01 Effect registry:** parameter schemas, stack order, enables, blend/intensity controls, reusable controls and discoverable effect catalog through CLI/MCP/skill.
- [ ] **FX-02 Compositing core:** straight/premultiplied alpha, color management, add/subtract/intersect/invert masks, feathering, alpha/luma track mattes, blend modes, adjustment passes and caching.
- [ ] **FX-03 Blur:** Gaussian, directional, radial and lens/defocus blur; preserve edges and transparency.
- [ ] **FX-04 Color:** curves, levels, exposure, tint, saturation, hue and color balance; define color space and bounds.
- [ ] **FX-05 Stylization:** glow/bloom, film grain, halftone and pixelation; deterministic seeds and motion-stable sampling.
- [ ] **FX-06 Distortion:** displacement maps, turbulent distortion, ripple and vector warps; defined border behavior and temporal stability.
- [ ] **FX-07 Generators:** fractal noise, gradients, grids and light rays; animated parameters and seeded randomness.
- [ ] **FX-08 Time effects:** echo/trails, temporal accumulation and retiming; documented quality and cost.
- [ ] **FX-09 Transitions:** luma wipes, dissolves, displacement transitions and shape morphs; preserve visual continuity guidance.
- [ ] **FX-10 GPU and performance:** Start with [safe resume](../ROADMAP.md#delivery-and-recovery). Then benchmark graph scheduling, bundle reuse, cache invalidation, GPU acceleration and CPU fallbacks. Publish peak memory, time to first frame and total time at fixed quality.

Exit gate: original effects can be combined into an editable, keyframed stack with deterministic examples and explicit compatibility.
