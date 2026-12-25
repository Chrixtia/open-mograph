# Phase 4 — VFX, particles and 2.5D/3D (P1/P2)

[Product roadmap](../ROADMAP.md) · [AE execution briefs](README.md)

Dependencies: compositing, camera/coordinate model, effect registry and GPU capability checks.

- [ ] **VFX-01 2.5D layers:** 3D transforms, cameras, parallax, camera rigs and orbit/track controls; preserve locked-optics rules.
- [ ] **VFX-02 Lighting and depth:** lights, shadows, reflections, depth of field and motion blur; documented renderer limits.
- [ ] **VFX-03 3D assets:** original procedural model generation and product/object animation, supported model formats, materials, environments, textures, licensing and scene export; see VFX-03a–03h below.
- [ ] **VFX-04 Particles:** deterministic emitters, lifetime, velocity, gravity, turbulence and color/size over lifetime; smoke, sparks, dust, rain and confetti.
- [ ] **VFX-05 Particle formations:** image/mesh/grid-driven particles, fields, attractors, morphing and camera-aware depth; repeatability.
- [ ] **VFX-06 Optical effects:** original procedural lens flares, streaks, energy/glowing paths, light rays and bloom with meaningful controls.
- [ ] **VFX-07 Tracking/stabilization:** point/planar tracking, confidence and failure reporting, stabilization and tracked overlays.
- [ ] **VFX-08 Keying/mattes:** chroma key, despill, edge refinement, animated masks and rotoscoping-assisted workflows; benchmark against original plates and isolated passes.
- [ ] **VFX-09 Motion interpolation:** optical-flow-assisted slow motion, retiming, occlusion/artifact warnings and comparison against frame blending.
- [ ] **VFX-10 Compositing QA:** alpha, edge fringes, tracking drift, temporal flicker, light match, render cost and reference shots.

### VFX-03 expansion — AI-assisted procedural 3D modeling (P1/P2)

**Existing evidence (source audit, 2026-12-23):** [Twist](../showcase/src/gallery/Twist.tsx) builds lathed, instanced geometry and deforms vertices; [Flagship](../showcase/src/flagship/OneShapeEveryStudio.tsx) extrudes beveled paths with holes; [Iris](../showcase/vfx/iris.py) builds a multi-part camera using Blender Python, custom faces, modifiers, materials and keyed assemblies, and exports BLEND/GLB. [Relight](../showcase/vfx/relight.tsx) imports the animated GLB into Three.js. [ThreeStage](../packages/engine/src/three/ThreeStage.tsx) supplies a reusable rendering stage, not a model generator; [the 3D guide](../skills/open-mograph/references/threejs-3d-pipeline.md) describes frame-driven animation. CSS 3D layers are a separate 2.5D technique. The examples are project-specific; this audit did not rerun renders. Do not infer general text/image-to-3D, topology repair, rigging or universal format fidelity from them.

Route original model creation through an AI-authored, versioned model specification and a deterministic modeling backend. Evaluate a dedicated `@open-mograph/modeling` package instead of duplicating existing engine utilities. Keep the proposed `open-mograph-3d` skill (SKILL-07) grounded in released functionality. Follow FND-04/FND-05 for adapter and versioning contracts; begin with a small procedural slice after those foundations, rather than requiring a new neural model or external service.

- [ ] **VFX-03a Model specification and routing (P1):** define typed parameters, stable part IDs, unit/axis conventions, pivots, transforms, hierarchy, geometry/material references, optional seed and provenance. Translate a prompt or authorized reference into an editable specification; distinguish observed details from assumptions. Validate malformed inputs, cycles and unsupported operations; report limitations rather than silently substituting.
- [ ] **VFX-03b Procedural geometry (P1):** reusable primitives, rounded profiles, vector extrusion with holes, lathe/revolve, sweep/loft, mesh construction, instancing, deterministic vertex deformation and morphs. Test dimensions, normals, winding, holes, topology and parameter-driven regeneration.
- [ ] **VFX-03c Modeling operators and assemblies (P1):** nondestructive bevel/chamfer, subdivision, mirror, arrays, Boolean/CSG and custom parametric assemblies with named parts, pivots and constraints; define failure cases and preserve editable construction parameters. Reuse Iris techniques rather than rewriting the entire Blender model.
- [ ] **VFX-03d Surface and topology workflow (P1/P2):** UV generation/unwrapping, texture assignment and PBR materials (metal/roughness/normal/transmission), mesh integrity checks, optional repair, remeshing/retopology and LODs. Report open boundaries, degenerate faces, non-manifold topology and texture/UV limitations; permit intentional open surfaces. Benchmark topology and render quality rather than promising automatic perfection.
- [ ] **VFX-03e Backend adapters and exports (P1):** map the supported spec to Three.js and Blender Python, preserve part identity and transforms, support verified GLB/glTF import/export and editable BLEND source; evaluate OBJ/FBX and AE Advanced 3D import separately. Roundtrip fixtures must measure bounds, hierarchy, mesh/UV/material data and animation where applicable; disclose lost or baked properties and renderer-specific differences. Keep original source and licenses alongside exports.
- [ ] **VFX-03f Model animation and motion integration (P1):** frame-addressed transforms, morph targets, mechanical articulation, exploded views and deterministic camera/light staging. Reuse the 6-DOF camera, ThreeStage and existing lighting helpers. Evaluate skeletal skinning/rigging as a later specialist capability, coordinated with DES-08. Test repeat-frame and out-of-order rendering.
- [ ] **VFX-03g Model QA and designer workflow (P1):** expose typed CLI/MCP create, validate, inspect, preview and export operations (SKILL-11); provide neutral turntables, clay/wireframe/material views and reference comparisons, plus bounds, topology, render-time and memory reports. Integrate approved models into a multi-shot motion project; retain editable source and machine-readable capability reports.
- [ ] **VFX-03h Optional learned generation (P2):** evaluate text-to-3D and image-to-3D backends separately from procedural modeling. Check reproducibility, licensing, privacy, hardware/cost, mesh and texture quality, editability and reconstruction limits; use authorized inputs and explicit opt-in for external generation. Do not claim accurate hidden geometry or universal reconstruction.

Acceptance gate for the initial vertical slice (VFX-03a–03c): one original parametrically editable multi-part hard-surface product with bevels, a revolved component and an extruded profile; regenerate from changed dimensions without rewriting the model code. Include the spec, source, validation report and repeatable neutral renders. For later export/animation milestones, add a GLB reimport and editable BLEND fixture plus a deterministic motion shot. Compare expected and actual dimensions, part identities, topology and supported material/animation data; render comparisons must use matching cameras and lighting and documented tolerances. Keep VFX-03 unchecked until the agreed asset scope is independently verified; track individual milestones incrementally.

### Plugin-inspired capability map

These are original capability categories, not proprietary code, assets, visual copies or compatibility promises. Commercial plugins may still require licensed installations on the AE host.

| Inspiration | Planned original capability | Backlog |
| --- | --- | --- |
| Trapcode Particular | Procedural emitters and particle motion | VFX-04 |
| Trapcode Form | Image/grid/mesh-driven particle formations | VFX-05 |
| Sapphire | Composable cinematic visual effects | FX-03–FX-09 |
| Optical Flares | Procedural lens flares and streaks | VFX-06 |
| Twixtor | Motion-interpolated retiming | VFX-09 |
| Saber | Animated glowing paths and energy effects | VFX-06 |
| Deep Glow | Artist-controlled high-quality bloom | FX-05 |
| Motion 4 | Motion controls, curves and editing utilities | ANIM-01–ANIM-03, DES-05 |
| Duik | Character rigging and inverse kinematics | DES-08 |
| Element 3D | 3D product and object animation | VFX-03 |

Exit with a real, licensed plate and one editable product round trip. Inspect isolated matte and light passes, motion stability, reference frames, material losses and measured performance. Track skeletal skinning and learned generation separately from procedural products.
