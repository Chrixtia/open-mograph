# Open Mograph — Designer capability roadmap

> Living backlog for future updates, not a release schedule or a claim that planned features already exist.

## Vision

Make Open Mograph an AI-native motion design toolkit that adopts professional After Effects (AE) workflows and delivers editable, reusable motion graphics across AE, Remotion, Three.js and HTML Canvas. Implement original algorithms, assets and interfaces inspired by motion-design principles. Keep creative control with designers.

Designer workflow: brief and references → composition and animation → controls and effects → editable preview → human review → final delivery.

## How to use this roadmap

Starting a new agent session? Read [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md), then select the next roadmap task whose dependencies are met.

**MANDATORY — update ROADMAP.md before finishing every repository development task.** This applies to AI agents and human contributors. A development PR is not done until this file is updated in the same change. Mark the corresponding checkbox complete only when implementation, regression tests, documentation and evidence meet acceptance criteria; otherwise leave it unchecked and record partial progress, blockers or deferred work. Record the task ID, evidence/results, PR link when available, and next task. For work without an existing task ID, add a dated progress-log entry; never invent completion. Do not report a branch as merged until verified.

- Work on one manageable checklist item (or a small related group) per PR. There is no deadline to complete a phase.
- P0 = foundation/correctness; P1 = high-value designer workflow; P2 = specialist or long-term expansion. Priorities are proposed and can change with designer feedback.
- Unchecked items represent proposed work, including audits/extensions of existing features. Mark an item complete only after implementation, tests, documentation and a designer-facing example. Link the PR.
- Preserve approved creative settings and assets. Document unsupported behavior instead of silently approximating it.

### Starting point (December 2026)

The repository already contains a motion engine, curves, camera/optics, typography, motion blur, effects, VFX and SFX utilities; a storyboard schema; Remotion/Three.js and HTML Canvas paths; CLI/MCP tooling; six agent skills; and verified binary AEP and FFX workflows. Audit and extend these foundations rather than building duplicates.

Native AEP/FFX verification is structural, not a guarantee of visual parity or universal plugin execution. Compatible FFX imports may be native; other trusted presets can route to Adobe's desktop loader. See [native AEP](skills/open-mograph/references/native-aep.md), [transactions](skills/open-mograph/references/aep-transactions.md), [FFX/presets](skills/open-mograph/references/aep-presets.md) and [existing skills](README.md#skills). Desktop Adobe rendering and commercial plugin validation remain separate.

## Phase 0 — Inventory, architecture and quality gates (P0)

Dependencies: none. Establish a common vocabulary and avoid duplicate work.

- [x] **FND-01 Capability audit:** [capability matrix](skills/open-mograph/references/capability-matrix.md), [designer workflow](skills/open-mograph/references/designer-workflow.md), [contribution workflow](CONTRIBUTING.md). Baseline scope and evidence recorded in [PR #33](https://github.com/Chrixtia/open-mograph/pull/33), merged; keep the matrix current as capabilities land.
- [x] **FND-02 Unified composition schema:** [v1 contract, validation and example](skills/open-mograph/references/composition-schema.md). Separate from existing storyboard and renderer paths; validates structure, types, identities, references, key ordering and dependency cycles. CLI/MCP exposed; merged in [PR #34](https://github.com/Chrixtia/open-mograph/pull/34); renderer and migration tasks remain open.
- [x] **FND-03 Time and coordinate contract:** [v1 time, space and color contract](skills/open-mograph/references/time-coordinate-contract.md); rational clocks, pixel aspect, source timing, explicit rounding, normalized/sample coordinates, anchor transforms, centered 3D basis and straight/linear-associated SDR conversion. No renderer integration.
- [x] **FND-04 Renderer contract:** [numeric mapping contract, capability declarations, diagnostic report and original example](skills/open-mograph/references/renderer-contract.md). AE/AEP, Remotion, Three.js and Canvas map a bounded 2D transform/clock subset, preserve authored data, and explicitly report unsupported properties. CLI/MCP exposed; not actual renderer/host integration.
- [x] **FND-05 Versioning and migrations:** [version policy, validated canonical copies and designer example](skills/open-mograph/references/composition-versioning.md). Explicit v1 dispatch, stable IDs/references, read-back and deterministic serialization; unknown versions rejected. No cross-version step exists until a successor schema is published.
- [x] **FND-06 QA harness:** [shared frame QA contract and original licensed fixture](skills/open-mograph/references/frame-qa.md). Implemented deterministic sampling, explicit numeric and RGB perceptual-proxy tolerances, golden/actual/diff artifacts; CPU fixture and artifacts verified across Linux/Windows/macOS; no actual renderer parity claim.
- [ ] **FND-07 Desktop interoperability:** Windows/macOS AE smoke tests, version/plugin manifests, reference renders, import/export reports and expanded AEP/FFX corpus.

Exit gate: documented baseline matrix, small validated schema fixture, explicit unsupported behavior and repeatable QA workflow.

## Phase 1 — Animation and composition foundations (P0/P1)

Dependencies: Phase 0 schema and renderer contracts. Extend existing primitives without breaking current projects.

- [x] **ANIM-01 Keyframe graph model:** [versioned graph contract and original analytical fixture](skills/open-mograph/references/keyframe-graph.md), linear/hold, named ease-in/out, auto/continuous shared tangents, independent temporal Bézier velocity/influence, 2D/3D spatial Bézier and signed component velocity/speed samples; local numeric and packaged-browser regression verified; merged in [PR #50](https://github.com/Chrixtia/open-mograph/pull/50) at `2a8b186` after owner-authorized macOS CI exception. No visual editor, native Adobe equivalence, composition-track migration or arc-length speed claim.
- [x] **ANIM-02 Advanced motion paths:** [arc-length motion paths and independent analytical reference](skills/open-mograph/references/motion-path.md); linear/spatial Bézier 2D/3D paths, distance/frame sampling and easing, tangent/2D heading, 3D forward vector, distance-following and constrained integer-frame roving. Local numerical/bundle evidence including asymmetric cusp regression; [PR #51](https://github.com/Chrixtia/open-mograph/pull/51) merged at `e388de9` after fresh Linux/Windows CI, CodeQL and dependency review; owner authorized pending macOS exception. Native AE and 3D roll/up transport are not established.
- [x] **ANIM-03 Editing operations:** [atomic graph editing guide and independent fixture](skills/open-mograph/references/keyframe-edit.md); add/duplicate/delete with explicit affected segments, selected move/offset/snap, exact rational stretch, reverse and multi-graph stagger. Preserve unaffected authored values/handles, reject invalid adjacency/collisions and discontinuous-hold reversal. Numeric and packaged-bundle regressions verified locally and all three platform CI jobs passed; [PR #52](https://github.com/Chrixtia/open-mograph/pull/52) merged at `36da92b`. No native AEP editing or timeline UI.
- [x] **ANIM-04 Transform hierarchy:** [numeric affine hierarchy and instance constraints](skills/open-mograph/references/transform-hierarchy.md); anchor point, position, scale, rotation, opacity, parenting, nulls, local/world matrices, explicit 2D precomp paths and source clocks. Eight numeric regressions and packaged guide checks verified locally; remote CI/merge pending. No automatic renderer mapping or native Adobe operation.
- [ ] **ANIM-05 Composition/layer management:** precomps, solids, footage, text, shapes, adjustment/group layers, stacking, in/out points, markers, solo/shy/visibility metadata.
- [ ] **ANIM-06 Timeline and time:** time remapping, freeze frames, reverse playback, looping, repeat/ping-pong, variable playback speed and nested time mapping.
- [ ] **ANIM-07 Motion quality:** combine existing curves and blur with shutter angle/phase, sub-frame sampling, overshoot, anticipation, follow-through and continuity checks.
- [ ] **ANIM-08 Shape fundamentals:** editable vector paths, fill/stroke, gradients, shape groups, winding rules, transforms and keyframed vertices.
- [ ] **ANIM-09 Shape operators I:** Trim Paths, Repeater, Offset Paths and round corners; test direction, closed paths and multiple subpaths.
- [ ] **ANIM-10 Shape operators II:** Merge Paths, Wiggle Paths, animated strokes and dashes; document behavior for self-intersections and unsupported topology.

Exit gate: designers can build and edit an original animated title/logo with hierarchy, motion paths, shape operators and repeatable timing in supported backends.

## Phase 2 — Native effects and compositing (P1)

Dependencies: Phase 0 renderer contract and Phase 1 animation/property foundations. Each original effect needs a stable ID, typed parameters/units/defaults, ranges, keyframe support, CPU/GPU compatibility, preview, tests and a guide. Reuse existing effects and distinguish equivalent behavior from artistic analogues.

- [ ] **FX-01 Effect registry:** parameter schemas, stack order, enables, blend/intensity controls, reusable controls and discoverable effect catalog through CLI/MCP/skill.
- [ ] **FX-02 Compositing core:** straight/premultiplied alpha, color management, add/subtract/intersect/invert masks, feathering, alpha/luma track mattes, blend modes, adjustment passes and caching.
- [ ] **FX-03 Blur:** Gaussian, directional, radial and lens/defocus blur; preserve edges and transparency.
- [ ] **FX-04 Color:** curves, levels, exposure, tint, saturation, hue and color balance; define color space and bounds.
- [ ] **FX-05 Stylization:** glow/bloom, film grain, halftone and pixelation; deterministic seeds and motion-stable sampling.
- [ ] **FX-06 Distortion:** displacement maps, turbulent distortion, ripple and vector warps; defined border behavior and temporal stability.
- [ ] **FX-07 Generators:** fractal noise, gradients, grids and light rays; animated parameters and seeded randomness.
- [ ] **FX-08 Time effects:** echo/trails, temporal accumulation and retiming; documented quality and cost.
- [ ] **FX-09 Transitions:** luma wipes, dissolves, displacement transitions and shape morphs; preserve visual continuity guidance.
- [ ] **FX-10 GPU and performance:** renderer acceleration, fallbacks, graph scheduling, render cache, memory limits and benchmarks.

Exit gate: original effects can be combined into an editable, keyframed stack with deterministic examples and explicit compatibility.

## Phase 3 — Professional designer tools (P1)

Dependencies: composition/property model, curve evaluation and effect registry.

- [ ] **DES-01 Text layout:** multiline text, alignment, kerning, tracking, line height, text boxes, font fallback, Unicode graphemes and shaping; right-to-left where tested.
- [ ] **DES-02 Text animators:** per-character/word/line/group transforms, fill/stroke/opacity/tracking, range selectors, smoothness, order and stagger.
- [ ] **DES-03 Kinetic typography:** editable typewriter, reveal, lyric/caption timing, word-level emphasis and original headline examples with readability tests.
- [ ] **DES-04 Safe expressions:** declarative or sandboxed deterministic evaluation; time, property links, scalar/vector math, wiggle(), loopOut(), linear(), ease(); no arbitrary filesystem, shell or network access.
- [ ] **DES-05 Expression graph/controllers:** slider, checkbox, angle, point and color controls; dependency ordering, cycle detection, bounded evaluation and actionable errors. Unsupported imported expressions remain preserved but unevaluated.
- [ ] **DES-06 Reusable presets:** portable typed presets, versioned parameters, thumbnails/previews, editable timing and composition-independent controls; supported FFX mappings.
- [ ] **DES-07 FFX interoperability:** broaden native coverage with verified samples; test repeated definitions, legacy, transforms, text, masks, mixed presets, timing and host fallback. No universal native/plugin claims without evidence.
- [ ] **DES-08 Character rigging:** articulated hierarchies, bones, nulls, constraints, 2D inverse kinematics, pose controls and reusable rigs.
- [ ] **DES-09 Designer ergonomics:** align/distribute, guides, snapping, anchor management, safe areas, responsive layout, color tokens, swappable assets and accessible typography.
- [ ] **DES-10 Template authoring:** customizable lower thirds, titles, logo reveals, social graphics, transitions, product shots and character rigs; original examples and licensed assets.

Exit gate: designers can reuse a parameterized title or rig, safely edit linked controls, animate text ranges and deliver editable projects without hand-editing source.

## Phase 4 — VFX, particles and 2.5D/3D (P1/P2)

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

**Existing evidence (source audit, 2026-12-23):** [Twist](showcase/src/gallery/Twist.tsx) builds lathed, instanced geometry and deforms vertices; [Flagship](showcase/src/flagship/OneShapeEveryStudio.tsx) extrudes beveled paths with holes; [Iris](showcase/vfx/iris.py) builds a multi-part camera using Blender Python, custom faces, modifiers, materials and keyed assemblies, and exports BLEND/GLB. [Relight](showcase/vfx/relight.tsx) imports the animated GLB into Three.js. [ThreeStage](packages/engine/src/three/ThreeStage.tsx) supplies a reusable rendering stage, not a model generator; [the 3D guide](skills/open-mograph/references/threejs-3d-pipeline.md) describes frame-driven animation. CSS 3D layers are a separate 2.5D technique. The examples are project-specific; this audit did not rerun renders. Do not infer general text/image-to-3D, topology repair, rigging or universal format fidelity from them.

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

Exit gate: original, editable VFX and 3D examples with reference frames, measured temporal quality and explicit performance limits.

## Phase 5 — Visual design editor (P2)

Dependencies: shared schema, editing operations, effect registry and stable adapters. Build an original interface for agent-assisted motion workflows.

- [ ] **UI-01 Composition preview:** real-time playback, scrubbing, zoom, guides, frame/time display and renderer status.
- [ ] **UI-02 Timeline:** layer tree, keyframes, markers, selection, trimming, snapping, nested comps and multi-select edits.
- [ ] **UI-03 Curve editor:** value/speed curves, handles, presets, numeric controls and interpolation diagnostics.
- [ ] **UI-04 Property inspector:** parameters, effect stacks, expression/controllers, masks, shapes and compatibility explanations.
- [ ] **UI-05 Node/graph view:** layer dependencies, effect flow, masks, linked properties and cycle/error visualization.
- [ ] **UI-06 Asset/preset browser:** media import, original preset previews, search/filter, licensed assets, typography and color tokens.
- [ ] **UI-07 Non-destructive edits:** undo/redo, autosave, version history, reversible transactions, comparison views and separate exports.
- [ ] **UI-08 Usability:** keyboard/touch where practical, accessible controls, coherent design system and designer usability testing.

Exit gate: a designer can create, adjust, preview, save and reopen a small project in the original UI without a code editor.

## Phase 6 — Designer-facing skills and AI production workflow (P1/P2)

Dependencies: each companion guide must be grounded in maintained functionality. Deliver guides/examples gradually rather than shipping empty skill shells.

- [ ] **SKILL-01 Workflow router:** core skill determines composition goals, asset constraints, renderer, effects, compatibility, editable delivery and review gates.
- [ ] **SKILL-02 Animation:** open-mograph-animation — curves, keyframes, motion paths, parenting, physics and editing recipes.
- [ ] **SKILL-03 Effects:** open-mograph-effects — stacks, color, masks, matte/compositing and original stylization.
- [ ] **SKILL-04 Typography:** open-mograph-typography — kinetic type, text animators, font fidelity, captions and readability.
- [ ] **SKILL-05 Expressions:** open-mograph-expressions — safe procedural controls, links and supported functions.
- [ ] **SKILL-06 Character:** open-mograph-character — rigging, poses, constraints, lipsync/gesture workflows where supported.
- [ ] **SKILL-07 3D:** open-mograph-3d — prompt/reference-to-model specifications, procedural modeling, geometry/material QA, interoperable assets, cameras, lighting, object/product motion and renderer limits; depends on demonstrated VFX-03 milestones.
- [ ] **SKILL-08 VFX:** open-mograph-vfx — tracking, keying, particles, plate matching and compositing; extend existing guide.
- [ ] **SKILL-09 Presets:** open-mograph-presets — reusable originals, FFX inspection, native/desktop routing, dependency reporting and exact undo.
- [ ] **SKILL-10 QA:** open-mograph-qa — frame comparisons, motion verification, accessibility, artifact checks, compatibility reports and human approval gates.
- [ ] **SKILL-11 Unified CLI/MCP:** composition, layers, keyframes, effects and preview tools with schemas, validation, predictable errors and undo-safe mutation; sync agent adapters.
- [ ] **SKILL-12 AI production loop:** brief interpretation, authorized reference analysis, storyboard, creative controls, still approval, preview, revision, full-watch QA and final export.
- [ ] **SKILL-13 Cross-renderer delivery:** editable AEP where supported, Remotion source, Three.js scene, HTML Canvas animation, MP4 and image sequences; preserve assets and report unsupported mappings.
- [ ] **SKILL-14 Designer onboarding:** tutorials, example projects, before/after previews, troubleshooting, recipe index and feedback loop.

Exit gate: a designer can use natural language and controls to make, revise and deliver a professional project with human review and reproducible outputs.

## Definition of done for every implementation PR

- State the designer problem, scope, dependencies, files touched and tradeoffs.
- Add/edit typed APIs and schema validation as needed; no silent unsupported-feature fallback.
- Include positive/negative regression tests, deterministic/numeric checks and visual tests where appearance is involved.
- Test each claimed renderer and document differences.
- For AE/FFX, distinguish byte identity, structural read-back, native compatibility, generated desktop script and actual desktop rendering. Refuse malformed/unsafe inputs; never overwrite the original.
- Include a small original/licensed example, designer-facing guide, parameters and CLI/MCP usage when relevant.
- Pass build, typecheck, relevant suites, adapter sync and full CI before claiming completion. Update skill discovery and line-budget checks if adding skills.
- Record deferred validation, plugin/license requirements and compatibility/performance limits. Do not claim exact AE visual parity without evidence.
- Link the PR in this roadmap, tick completed items and leave remaining items open.

## Recommended first update

FND-01 through FND-06 have verified merges. **FND-07: desktop interoperability** remains the priority when an actual Adobe After Effects host is available; Linux/headless structural tests do not satisfy that gate. In its absence, ANIM-01 has merged with local, Linux/Windows CI, CodeQL and dependency evidence. ANIM-02 is merged with local arc-length/roving regressions and fresh Linux/Windows CI, CodeQL and dependency review. ANIM-03 merged at `36da92b` after full platform and security CI. ANIM-04 is the next focused numeric task unless a genuine Adobe host is available for FND-07. An initial vertical slice can be an original logo/title composition with editable curves, a parented vector shape, Trim Paths and text animation, tested in the supported renderers.

This roadmap is deliberately not tied to dates or release numbers. Complete the next small item whenever development time is available.

## Progress log

- 2026-12-22 — FND-01 merged ([PR #33](https://github.com/Chrixtia/open-mograph/pull/33)); FND-02 implemented on [PR #34](https://github.com/Chrixtia/open-mograph/pull/34); local build, typecheck, adapter sync and full suite (212/212 tests) passed. GitHub CI and review pending. Mandatory roadmap-update check added to CI and agent instructions. Renderer/AE visual compatibility is unchanged. Next: FND-03.

- 2026-12-23 — FND-02 merged ([PR #34](https://github.com/Chrixtia/open-mograph/pull/34)); Linux verification and Windows/macOS native jobs passed. FND-03 implemented on [PR #35](https://github.com/Chrixtia/open-mograph/pull/35); local build, showcase typecheck, adapter sync and 221/221 tests passed (9 new regressions plus CLI/MCP assertions). GitHub CI and review pending. Added the master development handoff prompt. Renderer/AE visual compatibility unchanged. Next: FND-04.

- 2026-12-23 — FND-03 review of [PR #35](https://github.com/Chrixtia/open-mograph/pull/35): prior head passed [Linux/Windows/macOS CI](https://github.com/Chrixtia/open-mograph/actions/runs/51107257610), with no submitted reviews or inline comments. Fixed floor/ceil crossing a frame boundary when adjacent representable seconds multiply to an integer; one regression covers positive/negative times, exact boundaries and invalid rounding. Build, showcase typecheck, sync/check (zero drift), skill budgets, Python fallback compile and 222/222 local tests passed (51 reference, 122 package, 25 showcase, 24 Python AEP/FFX). The unmodified npm test command reached 51/51 reference tests then the Codex runner denied tsx's IPC socket (EPERM); the identical package/showcase test files passed using node --import tsx --test. No renderer or desktop parity claim. Corrected PR remains open; fresh CI and merge authorization required. FND-04 remains unchecked and next, dependent on merging FND-03.

- 2026-12-23 — FND-03 merged ([PR #35](https://github.com/Chrixtia/open-mograph/pull/35)) after [all three jobs passed](https://github.com/Chrixtia/open-mograph/actions/runs/51111189260) on the reviewed head. Main: 4bfac77. FND-04 read-only mapper implemented on [PR #36](https://github.com/Chrixtia/open-mograph/pull/36); build, typecheck, sync/check (zero drift), six-skill discovery, skill limits, Python fallback compile, Git diff checks and 231/231 local tests passed (51 reference, 131 package, 25 showcase, 24 Python). Nine new regression cases plus MCP assertions. Normal npm test completed the reference suite before the runner denied the tsx IPC socket; the same package/showcase test files passed via node --import tsx --test. Actual Three transform math was tested, not rendering. No actual renderer or Adobe host output generated. Remote CI and PR merge pending. Next: FND-05.

- 2026-12-23 — Repository security maintenance: configured weekly npm-workspace, pip and GitHub Actions Dependabot updates; pinned CI actions and limited token permissions; added dependency review, CodeQL and a private-reporting policy. Added a dependency-only Dependabot roadmap gate exception with regression coverage; all other roadmap and CI checks remain required. All four YAML files parsed, every workflow action reference is a full SHA, and both local roadmap gate tests passed; remote CI, repository security settings and vulnerability triage remain separate follow-ups. No renderer scope changed.

- 2026-12-23 — FND-04 follow-up ([PR #36](https://github.com/Chrixtia/open-mograph/pull/36)): integrated security-maintenance changes from main, resolved the roadmap log conflict without removing either entry, and withhold Canvas/Three rotation tracks whose converted trigonometric phase differs from the normalized degree reference by more than 1e-9. Preserve authored multi-turn values and add a regression for extreme and normal turns. Build, showcase typecheck, adapter sync (zero drift), 52 reference, 132 package and 25 showcase tests passed locally (Node 24; package/showcase suites run via node --import tsx --test because tsx's IPC socket is denied). Python backend unavailable locally (py-aep missing); remote native CI pending. No renderer or Adobe parity claim. Next: FND-05 after merge.

- 2026-12-23 — Dependency review [PR #43](https://github.com/Chrixtia/open-mograph/pull/43): retain the existing Node 22 ambient types and lockfile; avoid automatically proposing independently versioned major @types/node upgrades while CI and the documented minimum runtime target Node 22. Minor/patch updates remain eligible. This is a maintenance policy, not a runtime or renderer migration.

- 2026-12-23 — VFX-03 planning audit: inspected Three.js geometry/vertex morphing, Blender Iris mesh construction and GLB export, GLB reimport and the reusable rendering stage. Added VFX-03a–03h and expanded SKILL-07 with explicit acceptance gates. Documentation only ([PR #45](https://github.com/Chrixtia/open-mograph/pull/45)); no new functionality or renderer tests, and no milestones marked complete. Next: existing FND-04 priority, then the scoped VFX-03a specification after required foundations.

- 2026-12-23 — TypeScript 7 migration ([PR #44](https://github.com/Chrixtia/open-mograph/pull/44)): explicitly include Node ambient types for CLI/MCP/showcase and remove showcase's obsolete baseUrl (relative paths remain explicit). Local build, showcase typecheck, adapter sync (zero drift), 52 reference, 122 package and 25 showcase tests passed on Node 24; direct node --import tsx --test used for package/showcase suites due local IPC limits. Node 22 and cross-platform CI pending; no runtime or renderer migration. Keep existing Node 22 type support.

- 2026-12-23 — FND-04 ([PR #36](https://github.com/Chrixtia/open-mograph/pull/36)) verified merged remotely at c412d20; final head 1829a78 has all eight checks successful (Linux verify, Windows/macOS native, CodeQL JS/Python and aggregate, dependency review, Dependabot config). GitHub records merge at 04:07:18 UTC and macOS completion at 04:12:31 UTC; the repository owner merged independently before that job completed. No gate bypass was performed by this development task. FND-05 implemented on [PR #47](https://github.com/Chrixtia/open-mograph/pull/47) from verified main c412d20: explicit version dispatch, non-destructive canonical v1 copies, stable identities and ordered editable fields, strict duplicate-name/unsupported-version rejection, CLI exclusive output and read-back, MCP and skill integration. Local npm ci, build, showcase typecheck, sync/check (zero drift), six-skill discovery, skill budgets, Python fallback compile, diff checks and 240/240 tests passed (52 reference, 139 package, 25 showcase, 24 Python AEP/FFX; 7 new test cases plus MCP assertions). npm test ran the reference suite before the runner denied tsx IPC; the same package and showcase files passed via node --import tsx --test on Node 24. v1 is the first schema; no speculative migration, binary conversion or renderer/Adobe parity. PR #47 published; review, required CI and merge pending. Next: FND-06 after FND-05 merges.

- 2026-12-23 — FND-05 security review ([PR #47](https://github.com/Chrixtia/open-mograph/pull/47)): replaced the CodeQL-flagged unanchored JSON token regex with a forward-only string scanner after JSON syntax validation; preserves escaped member-name duplicate detection, nested scope and authored string content. Added regression coverage for long escaped strings, nested aliases and malformed text. Regenerated portable kit and skill checksum, integrated the verified setup-node update from PR #46. Local build, showcase typecheck, sync/check (zero drift), six-skill discovery, skill budgets, Python compile and 241/241 tests passed (52 reference, 140 package, 25 showcase, 24 native Python); direct node --import tsx --test for package/showcase suites because local tsx IPC is denied. Fresh cross-platform CI and CodeQL verification required before merge. No new rendering or Adobe-host capability.

- 2026-12-23 — FND-05 ([PR #47](https://github.com/Chrixtia/open-mograph/pull/47)) verified remotely merged at 31790ff after all seven checks passed on reviewed final head 86ffefb; [Linux/Windows/macOS](https://github.com/Chrixtia/open-mograph/actions/runs/51250835523), [CodeQL](https://github.com/Chrixtia/open-mograph/actions/runs/51250835497) and [dependency review](https://github.com/Chrixtia/open-mograph/actions/runs/51250835470). FND-06 implemented on [PR #48](https://github.com/Chrixtia/open-mograph/pull/48) from verified main 31790ff: deterministic displayed frame plan, aligned opaque SDR RGB and same-unit numeric sample comparison, explicit tolerances, strict shape/ID/byte/duplicate-name rejection, original MIT analytical golden with independent engine CPU candidate, visual artifacts (golden/actual/diff PPM, report and candidate JSON), new CLI/MCP surfaces and mirrored skill. The three local fixture frames 0, 2, 4 matched exactly (zero numeric failures, max channel delta, weighted RMSE and changed-pixel fraction); no Adobe, browser or GPU render. Linux, Windows and macOS jobs now run the shared fixture with pinned artifact upload without removing existing tests. Local build, typecheck, sync/check (zero drift), six-skill discovery, size limits, Python fallback compile, git diff and 249/249 tests passed (53 reference, 147 package, 25 showcase, 24 Python AEP/FFX; 8 new cases plus MCP assertions). Existing npm dependencies reused (lock unchanged); Python backend installed. npm test reached all 53 reference tests, then local tsx IPC denied; identical package/showcase test files passed via node --import tsx --test. PR #48 published; required CI, review and merge pending. Leave FND-06 unchecked until multi-OS CI evidence. Next: finish FND-06, then FND-07 with genuine desktop host evidence only.

- 2026-12-23 — FND-06 review and correction ([PR #48](https://github.com/Chrixtia/open-mograph/pull/48)): exact original head 05c0cfa passed all seven reported checks, and the [Linux/Windows/macOS CI logs and artifacts](https://github.com/Chrixtia/open-mograph/actions/runs/51257404509) verified identical CPU frames 0, 2, 4 with zero numeric failures or RGB differences (artifacts 17631291892, 17630497908, 17630149212). Mark FND-06 complete on this verified scope, contingent on fresh CI for the reviewed correction. Fix the false-pass defect for exported JavaScript input: reject hidden/symbol/extra/accessor fields, require dense data-only arrays, detach validated frame and tolerance values, and reject malformed data rather than reading it again. Two regression cases added; local 227/227 reference/package/showcase tests (53/149/25), build/typecheck, adapter sync/check, Python fallback compile and skill budgets passed. Local optional Python AEP tests and skill-discovery CLI could not rerun because py-aep and the skills npm cache were unavailable; unchanged native scope and fresh full CI required. No browser/GPU/Adobe desktop render claim, no sandbox guarantee for executable Proxy traps. Next FND-07 after verified merge.

- 2026-12-23 — Security maintenance: hardened musical-key parsing in the SFX engine without changing accepted key notation or audio frequencies. Regenerated the portable kit, browser runtime, screen-key tool, prompt pack metadata and skill checksum. Local build, showcase typecheck, adapter sync/check (zero drift), 53 reference, 151 package and 25 showcase tests passed, including two new parser regressions; 57,120 compatibility combinations matched the previous parser. Direct node --import tsx --test used for package/showcase suites because the local tsx IPC socket is denied. Remote CodeQL and full CI still required; no renderer or capability change. Next: verify security checks on the PR and default branch after merge.

- 2026-12-23 — FND-07 deferred at the owner’s instruction: available Linux environment has no After Effects or aerender executable; no desktop evidence or completion claim. ANIM-01 implemented in [focused branch](https://github.com/Chrixtia/open-mograph/tree/feat/anim-01-keyframe-graph) from main a242da8: original versioned JSON scalar/vector graph reusing existing spline and time-inverted Bézier math; typed linear, hold, ease, auto, explicit continuous, temporal and spatial modes, validated detached inputs, binary-search sampling, signed component velocities and magnitude speed; discontinuous hold jumps have null derivative. Original five-sample spatial fixture exactly matches analytical values/velocities/speeds; seven engine tests plus one HTML bundle parity regression, MCP guide/fixture resource assertions. Local build, showcase typecheck, adapter sync/check (zero drift), 53 reference, 159 package, 25 showcase and 24 native Python tests passed (261/261); package/showcase suites use node --import tsx --test because local tsx CLI IPC is denied. Python fallback compile and skill/prompt budgets passed. Browser bundle tested in a JS context, not a rendered browser or an Adobe host; unchanged composition schema and legacy evaluator. Mark ANIM-01 complete for the verified numeric scope on this branch, subject to PR CI/review. Next: FND-07 with actual host evidence, otherwise ANIM-02 after ANIM-01 merges.

- 2026-12-23 — FND-07 still deferred: Linux has no After Effects or aerender; no desktop smoke/render claim. ANIM-02 implemented on [focused stacked branch](https://github.com/Chrixtia/open-mograph/tree/feat/anim-02-motion-paths), based on ANIM-01 PR #50 (CodeQL and dependency review passed, full CI queued at branch creation; no merge bypass). Compile validated graph v1 linear/spatial cubic paths; bounded adaptive arc-length quadrature and inversion, distance easing, exact key endpoints/side tangents, tangent heading and 3D forward direction, distance followers, explicit cusp behavior and constrained integer roving with error reporting. Independent analytical arch: length 200 (floating error <1e-10), constant 20 units/frame; roving reference moves frame 5 to 3, with 10 units/frame on both sides; independent 3D polyline, cusp/reversal and browser-bundle checks. Eight engine regressions and one bundle parity regression; MCP guide resource checks. Local build, showcase typecheck, adapter sync/check (zero drift), 53 reference + 168 package + 25 showcase + 24 native Python = 270/270 tests passed; package/showcase via node --import tsx --test due local IPC limit. No new dependencies, visual editor, native AE interpolation/render or full 3D roll/up claim. Mark complete on reviewed numeric scope pending stacked PR CI/merge. Next: FND-07 when a real host is available; otherwise ANIM-03 after ANIM-01/02 merge.

- 2026-12-24 — ANIM-02 review ([PR #51](https://github.com/Chrixtia/open-mograph/pull/51)): corrected asymmetric stationary-point arc-length inversion by splitting quadrature at interior derivative zeros and resolving exact cusp distances before inversion. Added independent polynomial reversal regressions for the engine and shipped HTML bundle covering position, undefined tangent/velocity and neighboring direction. Regenerated the portable kit, runtime and prompt packs; local build, showcase typecheck, adapter sync/check (zero drift), frame-QA fixture, skill/prompt budgets, Python compile and all 272 tests passed (53 reference, 170 package, 25 showcase, 24 Python); used node --import tsx --test for package/showcase because CLI IPC is denied. Full remote CI required before merge. No desktop host or 3D orientation transport claim. Next: FND-07 with genuine Adobe evidence, otherwise ANIM-03 after both animation PRs merge.

- 2026-12-24 — ANIM-01 ([PR #50](https://github.com/Chrixtia/open-mograph/pull/50)) verified merged at `2a8b186` following independent 261/261 local tests, Linux/Windows CI, CodeQL and dependency review. macOS CI rerun remained queued; owner explicitly authorized proceeding despite pending macOS checks. ANIM-02 ([PR #51](https://github.com/Chrixtia/open-mograph/pull/51)) retargeted to main; correction `5678527` passed 272/272 local tests and Linux/Windows CI. Fresh main-target security and non-macOS CI required before merge; macOS exception applies only to pending checks. FND-07 remains deferred until genuine Adobe host evidence; next ANIM-03 after ANIM-02 merges.

- 2026-12-24 — ANIM-02 ([PR #51](https://github.com/Chrixtia/open-mograph/pull/51)) verified merged into main at `e388de9` after 272/272 local tests on the corrected code and fresh main-target [Linux/Windows CI](https://github.com/Chrixtia/open-mograph/actions/runs/51470804270), [CodeQL](https://github.com/Chrixtia/open-mograph/actions/runs/51470804347), and [dependency review](https://github.com/Chrixtia/open-mograph/actions/runs/51470804266) passed. macOS job was still queued and the owner explicitly approved that exception for both animation PRs; no other check was waived. No native Adobe parity or desktop rendering claim. FND-07 remains open; next ANIM-03, contingent on no available genuine Adobe host.

- 2026-12-24 — Documentation maintenance: removed the standalone development handoff document at the owner’s request and redirected agent onboarding to AGENTS.md, CONTRIBUTING.md and this roadmap. Reference suite passed 53/53; no runtime, capability or test contract changes. Next: ANIM-03 unless genuine Adobe host evidence is available for FND-07.

- 2026-12-24 — ANIM-03 implemented on [focused branch](https://github.com/Chrixtia/open-mograph/tree/feat/anim-03-keyframe-editing) from verified main `0f6c136`: atomic detached graph v1 edits with add/move/duplicate/delete/offset/snap/stretch/reverse and ordered graph staggering; strict data-only validation, explicit segment replacements, exact rational integer retiming and signed handle scaling. Independent editable 2D fixture frames [0,10,20] → [0,16,24,40], velocity samples independently matched; eleven new engine tests and one HTML bundle regression, MCP guide/fixture assertions. Local build, showcase typecheck, adapter sync/check (zero drift), golden-frame QA (all three frames exact), six-skill discovery, skill/prompt budgets, Python compile and 284/284 tests passed (53 reference, 182 package, 25 showcase, 24 Python AEP/FFX; package/showcase via node --import tsx --test because CLI IPC is denied). Intentional single-file HTML gzip budget grows from 15 to 16 KiB for the complete editor (14,762 → 15,955 bytes), with enforced cap retained. No dependencies or graph version changes; discontinuous start-holds cannot reverse exactly in v1 and are rejected. No native Adobe editing/render or timeline UI. Mark complete for verified numeric scope pending remote CI and merge. Next: ANIM-04 after merge, or FND-07 when a genuine Adobe host is available.

- 2026-12-24 — ANIM-03 ([PR #52](https://github.com/Chrixtia/open-mograph/pull/52)) verified merged into main at `36da92b` after Linux, Windows, macOS, CodeQL and dependency review all passed; no exception. ANIM-04 implemented from that verified base: detached composition v1 hierarchy sampling, authored-axis 2D/3D affine local/world transforms, null-parent geometry independent of visibility or opacity, hold/linear subframes, explicit repeated nested 2D square-pixel instance paths and clock conversion. Independent fixture maps anchor to [90,90,0] and two instances to [108,20,0] / [212,30,0] at source frames 4 / 6. Eight new engine regressions and packaged MCP guide/fixture checks. Build, showcase typecheck, adapter sync/check (zero drift), three exact golden frames, Python compile and all 292/292 tests passed (53 reference, 190 package, 25 showcase, 24 Python AEP/FFX; package/showcase via node --import tsx --test because CLI IPC is denied). No new dependencies, HTML bundle change, native AE export, automatic renderer mapping, mixed dimensions, nested 3D or Bézier/expressions evaluation. Mark complete for verified numeric scope pending remote CI/merge. Next: ANIM-05 after merge, or FND-07 with genuine Adobe host evidence.
