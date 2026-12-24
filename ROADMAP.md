# Open Mograph — Designer capability roadmap

**First release test** — A designer changes a title without code, a developer repeats the change in three formats, and a colleague can reopen, revise and deliver the result on another machine.

Build an AI-assisted motion design toolkit for After Effects (AE), Remotion, Three.js and HTML Canvas. Keep the designer in control of the copy, motion, assets and approval. Use original implementations and original or licensed examples. This backlog sets release criteria. It makes no date or universal compatibility promise.

[Next work](#recommended-first-update) · [Title test](#one-editable-title-in-three-formats) · [After Effects](#after-effects-interchange) · [Delivery](#delivery-and-recovery) · [PR requirements](#definition-of-done-for-every-implementation-pr) · [History](#progress-log)

## Recommended first update

**Baseline on 24 December 2026** — [main at `1da8d4c`](https://github.com/Chrixtia/open-mograph/commit/1da8d4c5d3f27029950ee037018fa8379d272029) includes ANIM-04 via [#53](https://github.com/Chrixtia/open-mograph/pull/53). [Main CI](https://github.com/Chrixtia/open-mograph/actions/runs/51477633704) passed on Linux, Windows and macOS. [#54](https://github.com/Chrixtia/open-mograph/pull/54) proposes ANIM-05. At `f2f75ed` its [CI run](https://github.com/Chrixtia/open-mograph/actions/runs/51481382850) failed overall. Linux and Windows passed, macOS was cancelled. An earlier green run does not cover that head. Recheck the current head and merge state before updating this list.

**Animation work** — Resolve ANIM-05 review, reader compatibility and current-head CI. Keep its box open on main until verified. Then take ANIM-06 for nested timing. **Desktop work**, run FND-07 in parallel as soon as Windows or macOS is available and record the other platform separately.

The seven phases group related work. Start the FX-10 resume fix immediately while ANIM-05 is under review. These narrow changes use existing task IDs. Keep broader tasks open until their full scope passes.

| Order | Scope for one change | Evidence needed to move on |
| --- | --- | --- |
| P0 · FX-10 | Fix chunk reuse in [the render CLI](packages/cli/src/media.ts). Independent of the editor. | A changed draft cannot leak frames into a resumed final. Check all decoded frames against a clean run. |
| P0 · ANIM-05 / FND-05 | Check reader capabilities before writing new metadata. | Old project opens in the proposed reader. A legacy reader gets a compatible copy or a precise refusal before any write. |
| P0 · SKILL-13 | Make delivery follow the requested outputs. Independent of AE. | AEP-only, HTML-only, MP4-only and mixed requests pass the right checks. Missing required inputs fail early. |
| P0 · FND-04 / ANIM-04 | Bind the existing graph and hierarchy to one frame evaluator. | Canvas and Remotion draw the same simple parented move. Keep unsupported features visible in the report. |
| P0 · UI-01/02/04/07 | Add scrub, layer selection, a headline field, undo and reopen on that evaluator. | A designer can change a headline and undo it. A CLI edit produces the same saved values. |
| P0 · FND-07 | Test the smallest existing Orbit project on real desktops. | Reopen the edited copy, change it again and compare actual frames on each tested host. |
| P1 · ANIM-08/09, FX-02, DES-01/09, SKILL-11/12 | Add one path, Trim Paths, a matte, typography and batch variations as separate changes. | Complete the [title test](#one-editable-title-in-three-formats) and repeat it with a new recipient. |

## How to use this roadmap

Read [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md), the [designer workflow](skills/open-mograph/references/designer-workflow.md) and [capability matrix](skills/open-mograph/references/capability-matrix.md). Reuse the engine, CLI, MCP tools, browser runtime, [six skills](README.md#skills) and binary workflows already here. For an existing file, separate inspection, targeted editing and preset application from new creative work.

**MANDATORY — update ROADMAP.md before finishing every repository development task.** Follow the narrow automated dependency exception in [CONTRIBUTING.md](CONTRIBUTING.md). Keep each PR focused. Record the task ID, evidence, PR link when available, unresolved limits and next action in the log. A partial implementation stays unchecked. Verify the merge separately. Never change a completed milestone's original scope to hide an open integration issue.

- **P0** protects saved work and proves the first handoff. **P1** makes repeated designer and developer work practical. **P2** requires evidence of demand or a demonstrated technical need.
- Count the 69 parent tasks once. VFX-03a through VFX-03h are child checks. Checkboxes describe verified scope, not effort, total progress or release readiness.
- New creative work follows brief, storyboard, approved stills, full draft review and final QA. Maintenance and scoped file edits use the checks relevant to that change.

## One editable title in three formats

Use one original, licensed test project from the first preview through delivery. Use the following settings for the regression fixture only.

1. **Start with a visible move.** Keep the [pivot](skills/open-mograph/references/renderer-example.json) as a numeric control. Add a visible child logo under a null, a locked background and editable headline. Use 90 frames at 30 fps, an eased move and a legible hold. Add Trim Paths and an alpha matte as their implementations land. Leave the full test open until all are present.
2. **Make one edit.** Save, reopen, change only the headline in the inspector and scrub across the reveal. Undo and redo once. In a second revision, drag the pivot, reshape a path and adjust the speed curve. Pin feedback to a frame and revision. A later change invalidates affected approvals.
3. **Automate the same edit.** Start from the same saved revision. Run the headline change through CLI and MCP by stable ID. Compare the resulting values and untouched fields with the UI version. Generate 1920×1080, 1080×1920 and 1080×1080 layouts. Swap the logo and try a long translation. Reject missing glyphs or overflow before delivery. Preserve locks, approved breaks, colors, safe areas, timing and key handles.
4. **Hand off.** On a clean second machine, move one asset, relink by verified identity, switch from proxy to original, reopen and export only the requested outputs. A recipient must change the headline again in each output advertised as editable. Keep source alongside rendered outputs when requested.
5. **Check frames and people.** Use [frame QA](skills/open-mograph/references/frame-qa.md) at displayed frames 0, 22, 44, 66 and 89. Compare independent, same-size SDR references at 512×288, 288×512 or 384×384 for the corresponding layout. Agree per-target numeric, pixel and text bounds tolerances before the run. Save golden, actual and diff for each frame. Inspect full-resolution type, alpha over light and dark backgrounds, key neighbors, the complete motion and any sound separately. Record unaided time to first edit, handoff failures and steps that required code.

**Pass per target.** All required properties meet the requested editability, all samples meet their recorded limits, the revision survives reopening and the recipient completes the edit. Any unexplained change to locked or unrelated content fails the run. Publish failures by renderer and version. A pass on one backend grants no status to another.

### One edit path for people and tools

- Map storyboard scene IDs to composition, layer, property and graph IDs in a versioned binding record. Store source revision, generated defaults and manual overrides separately. Regenerating one shot must preserve unrelated overrides and flag conflicts on the same field.
- Use one typed change plan for UI, CLI and MCP. Include base revision, request ID, target IDs, expected values and replacements. Preview the diff, check locks, commit atomically and retain an inverse. Replaying the request returns the prior result. Reject stale or ambiguous changes with the affected path and a recovery action.
- Extend the [graph](packages/engine/src/keyframe-graph.ts), [hierarchy](packages/engine/src/transform-hierarchy.ts) and [mapping diagnostics](packages/engine/src/renderer-contract.ts). Resolve instance paths and source time once per frame. Feed the same evaluated values to preview and export. Keep the inspector read-only. Add actual renderer tests separately.
- For every target, report each property as **editable**, **baked**, **approximated** or **unsupported**. Record the source ID, target path, reason, tested version and evidence. Mark untouched opaque data as preserved separately. A strict request blocks on loss of required editability. Offer a preview or baked copy only when the user accepts that change.

## Phase 0 — Inventory, architecture and quality gates (P0)

Dependencies: none. Establish a common vocabulary and avoid duplicate work.

- [x] **FND-01 Capability audit:** [capability matrix](skills/open-mograph/references/capability-matrix.md), [designer workflow](skills/open-mograph/references/designer-workflow.md), [contribution workflow](CONTRIBUTING.md). Baseline scope and evidence recorded in [PR #33](https://github.com/Chrixtia/open-mograph/pull/33), merged; keep the matrix current as capabilities land.
- [x] **FND-02 Unified composition schema:** [v1 contract, validation and example](skills/open-mograph/references/composition-schema.md). Separate from existing storyboard and renderer paths; validates structure, types, identities, references, key ordering and dependency cycles. CLI/MCP exposed; merged in [PR #34](https://github.com/Chrixtia/open-mograph/pull/34); renderer integration and any future cross-version migration remain separate.
- [x] **FND-03 Time and coordinate contract:** [v1 time, space and color contract](skills/open-mograph/references/time-coordinate-contract.md); rational clocks, pixel aspect, source timing, explicit rounding, normalized/sample coordinates, anchor transforms, centered 3D basis and straight/linear-associated SDR conversion. No renderer integration.
- [x] **FND-04 Renderer contract:** [numeric mapping contract, capability declarations, diagnostic report and original example](skills/open-mograph/references/renderer-contract.md). AE/AEP, Remotion, Three.js and Canvas map a bounded 2D transform/clock subset, preserve authored data, and explicitly report unsupported properties. CLI/MCP exposed; not actual renderer/host integration.
- [x] **FND-05 Versioning and migrations:** [version policy, validated canonical copies and designer example](skills/open-mograph/references/composition-versioning.md). Explicit v1 dispatch, stable IDs/references, read-back and deterministic serialization; unknown versions rejected. No cross-version step exists until a successor schema is published.
- [x] **FND-06 QA harness:** [shared frame QA contract and original licensed fixture](skills/open-mograph/references/frame-qa.md). Implemented deterministic sampling, explicit numeric and RGB perceptual-proxy tolerances, golden/actual/diff artifacts; CPU fixture and artifacts verified across Linux/Windows/macOS; no actual renderer parity claim.
- [ ] **FND-07 Desktop interoperability:** Run the [desktop protocol](#after-effects-interchange) for Windows and macOS, record host and plug-in manifests, attach reference renders and import/export reports, and expand the AEP/FFX corpus. Leave untested combinations open.

The shared foundations can support other work now. Close Phase 0 when the baseline matrix, validated fixture, unsupported behavior and repeatable QA include the required FND-07 desktop results.

## After Effects interchange

**FND-07, DES-07 and SKILL-13** — Aim to identify every input, preserve the original and explain the available operations. Track inspect, import, edit, export, reopen and render separately for each file family and host version. Never advertise a universal converter. A project may contain external media, plug-in data and expressions that only the right host can interpret.

| Input or request | Starting point | Next export and verification test |
| --- | --- | --- |
| Existing `.aep` | [Native binary tools](skills/open-mograph/references/native-aep.md) and [transactions](skills/open-mograph/references/aep-transactions.md) for supported edits. Require byte-identical no-op before native write. | Compare the source hash and selected values, patch a copy, reopen, inspect untouched scopes and verify exact undo. If unsupported, use a fresh [AE snapshot and JSX edit](skills/open-mograph/references/export-ae.md) within its supported range or stop with the missing capability. |
| New `.aep` | Existing explicit `aeLayers` creation and JSX routes support different subsets. | Generate the [Orbit demo](skills/open-mograph/references/ae-demo.json) through both routes. Compare stack order, text, key times and frames on a real host. Add composition-to-layer mapping one property at a time. |
| `.aepx` and `.aet` | Proposed host tests. XML contains encoded binary data. A template should create a new project. | Open each in AE, save a new AEP and re-inspect it. Test Save a Copy as XML and template creation separately. Verify original files stay unchanged. Never infer full XML round-trip fidelity. |
| `.ffx` | [Preset inspector](skills/open-mograph/references/aep-presets.md) and verified effect-only application. Check version, timebase, descriptors and external dependencies. | Save the edited AEP. Test application time and layer selection on a trusted host for mixed or legacy presets. Treat exporting a new preset as separate work requiring save and reapply evidence. |
| AE-authored `.mogrt` | P2 experiment. Open as a project in AE and extract to a new directory. | Re-export through Essential Graphics. Replace text and media in Premiere, render, reopen and record both builds. Promise only the exposed controls. Test Premiere-authored templates separately. |
| Footage, data, fonts, scripts and plug-ins | Inventory references, missing resources and required versions. Treat code as inert input. | Collect permitted dependencies, relink and verify on a second machine. Never install or run supplied scripts or plug-ins during import. A stored effect is no evidence that its executable ran. |

### Faster path for recurring work

1. **Keep the source project.** Inventory a trusted master once per content digest. Bind editable fields to composition and layer IDs, match-name/index paths, expected types and original values. Recheck source and locks for every copy. Rebuild bindings after import into another project because [AE assigns new layer IDs](https://developer.adobe.com/after-effects/uxp/after-effects-api/layer). Refuse ambiguous targets.
2. **Change only the data.** Benchmark independent native transactions against one trusted AE template using [JSON or CSV footage](https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/data-driven-animation/data-driven-animations.html). Give each variant isolated data and output paths. Include the data layer for collection. Exercise short and long text, locale, logo swaps and a missing font. Reject unapproved substitutions and reopen each packaged copy after moving the source data.
3. **Try a small host panel.** Keep the existing JSX route. Prototype [Adobe UXP](https://developer.adobe.com/after-effects/uxp/) behind the same snapshot and change-plan interface on supported builds. Start with read-only inventory, then one text change and Save As. Check [project methods](https://developer.adobe.com/after-effects/uxp/after-effects-api/project) and host support at runtime. Adopt only if it reduces manual steps while matching read-back and render evidence. Treat beta APIs as optional.
4. **Test desktop results.** On Windows and macOS record AE build, OS, renderer, fonts, footage, color settings, plug-ins and fixture digest. Open, edit a visible control, save a copy, reopen, confirm the edit and render before/after with [aerender](https://helpx.adobe.com/after-effects/desktop/render-and-export/automate-rendering/automated-rendering-network-rendering.html) or the Render Queue. Align host frame numbering. Compare a changed frame and an unaffected region against approved references. Include a missing dependency and a cancelled save. Attach sanitized results per combination.

Keep the [AEP](skills/open-mograph/references/aep-corpus-results.json), [undo](skills/open-mograph/references/aep-project-results.json) and [FFX](skills/open-mograph/references/ffx-corpus-results.json) reports as structural baselines. Record tested and failed counts by operation, fixture and version. A generated script, a simulated host, a binary reopen and an AE-rendered frame are different evidence. FND-07 requires actual desktop runs. Keep projects, machine paths and undo journals private.

Reference the Adobe guides for [project formats](https://helpx.adobe.com/after-effects/desktop/work-with-projects/after-effects-projects/projects.html), [preset scope](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/effects-and-animation-presets/effects-animation-presets-overview.html) and [Motion Graphics templates](https://helpx.adobe.com/after-effects/desktop/motion-graphics/work-with-motion-graphics-templates/creating-motion-graphics-templates.html) when expanding this matrix.

## Delivery and recovery

### Protect older projects — FND-05 follow-up with ANIM-05

Keep validated v1 copies and strict readers. The [proposed layer fixture](https://github.com/Chrixtia/open-mograph/blob/f2f75edf1be0287bfe9bb711e6a0944a6fb281d7/skills/open-mograph/references/layer-management-example.json) and the [legacy example](skills/open-mograph/references/composition-example.json) both declare v1. The reader at `1da8d4c` rejects the new fields. Keep minimum reader and required feature IDs in a package manifest outside strict v1 JSON. Check them before opening or exporting. Use a new schema version for incompatible changes with an explicit migration, retained validators and a loss report.

Test legacy and proposed documents against both readers. Verify ID, order, links, values and key times after save and reopen. Test unknown features, malformed data and unsupported downgrade with zero destination writes. Never discard markers, group membership, solo or shy flags to force compatibility.

### Resume only matching work — FX-10 / SKILL-11

**Reproduced on `1da8d4c`.** Seed the render directory with a valid first chunk from an earlier title. Change the entry, keep the same composition ID, directory and settings, then use `--resume` for two chunks. In a 20-frame H.264 probe, decoded frames 0–9 matched the old title and 10–19 matched a clean render of the new one. Until fixed, use a fresh directory and a clean render for changed inputs.

The current [chunk loop](packages/cli/src/media.ts) uses a composition directory, chunk number and size above 8,192 bytes. Replace that test with a job manifest and completed-chunk records.

- Fingerprint entry and transitive source, dependency versions, input props, media and font content, renderer and browser builds, GL backend, composition, dimensions, fps, scale, color, codec, exact frame range and relevant settings. Give the manifest its own version. Track final audio and mux inputs separately. Disable reuse when an input cannot be identified reliably.
- Write a temporary chunk, verify decode, frame count and checksum, then publish atomically. Reuse only a complete match. Isolate concurrent jobs. Reject truncated chunks, missing manifests, overlaps and gaps before concatenation.
- Interrupt a two-chunk job after frames 0–9. Resume once unchanged, then repeat with changed source, media, range, settings or draft scale. Compare decoded frames 0–19, timestamps and applicable audio against a clean run. Require zero stale frames. Include cancellation, corrupt data and out-of-order retries.
- After correctness, benchmark [one Remotion bundle per unchanged build](https://www.remotion.dev/docs/bundle) with distinct input props. Recompute composition metadata per variant. Measure cold and warm time, peak memory and output equality on the same machine. Use separate keys for the code bundle and rendered pixels. Keep a clean-render fallback.

### Validate the requested output — SKILL-13 / UI-06

The MP4 requirement applies to the optional [production v1 validator](packages/engine/src/storyboard.ts). Independent routes already exist. Keep old boards working. Introduce explicit delivery profiles for new requests and preserve the existing default when omitted. Update the [schema](packages/engine/src/storyboard.schema.json), [tests](packages/engine/tests/engine-v2.test.ts), [production guide](skills/open-mograph/references/production-team.md), CLI, MCP and generated adapters together. Preserve ordered human review, relative project paths and silence rules.

| Requested profile | Required evidence |
| --- | --- |
| Editable only | Reopen AEP or supported source in the named target and change the required fields. Report plug-ins, fonts, controls and any losses. No mandatory movie. |
| Web only | Open the HTML package on a clean target. Verify dependencies, layout, interaction, captions where requested and reduced motion. Test offline if promised. |
| Video or image sequence | Decode and check size, frame count, rational fps, color, alpha, ordered frames and the requested sound or silence. Include only the requested masters. |
| Mixed | Require every requested artifact. Validate each independently against the same approved revision. Fail missing, duplicate or conflicting outputs. |

Before rendering, resolve media, sequences, fonts, rights, plug-ins and linked data separately from schema validation. Record relative paths, digests, proxy/original pairs, allowed redistribution and relink instructions. Block on missing required originals or unapproved substitutions. After delivery, verify the package offline where promised. Keep private assets and absolute paths out of shared diagnostics.

## Phase 1 — Animation and composition foundations (P0/P1)

Dependencies: Phase 0 schema and renderer contracts. Extend existing primitives without breaking current projects.

- [x] **ANIM-01 Keyframe graph model:** [versioned graph contract and original analytical fixture](skills/open-mograph/references/keyframe-graph.md), linear/hold, named ease-in/out, auto/continuous shared tangents, independent temporal Bézier velocity/influence, 2D/3D spatial Bézier and signed component velocity/speed samples; local numeric and packaged-browser regression verified; merged in [PR #50](https://github.com/Chrixtia/open-mograph/pull/50) at `2a8b186` after owner-authorized macOS CI exception. No visual editor, native Adobe equivalence, composition-track migration or arc-length speed claim.
- [x] **ANIM-02 Advanced motion paths:** [arc-length motion paths and independent analytical reference](skills/open-mograph/references/motion-path.md); linear/spatial Bézier 2D/3D paths, distance/frame sampling and easing, tangent/2D heading, 3D forward vector, distance-following and constrained integer-frame roving. Local numerical/bundle evidence including asymmetric cusp regression; [PR #51](https://github.com/Chrixtia/open-mograph/pull/51) merged at `e388de9` after fresh Linux/Windows CI, CodeQL and dependency review; owner authorized pending macOS exception. Native AE and 3D roll/up transport are not established.
- [x] **ANIM-03 Editing operations:** [atomic graph editing guide and independent fixture](skills/open-mograph/references/keyframe-edit.md); add/duplicate/delete with explicit affected segments, selected move/offset/snap, exact rational stretch, reverse and multi-graph stagger. Preserve unaffected authored values/handles, reject invalid adjacency/collisions and discontinuous-hold reversal. Numeric and packaged-bundle regressions verified locally and all three platform CI jobs passed; [PR #52](https://github.com/Chrixtia/open-mograph/pull/52) merged at `36da92b`. No native AEP editing or timeline UI.
- [x] **ANIM-04 Transform hierarchy:** [Numeric hierarchy and instance constraints](skills/open-mograph/references/transform-hierarchy.md) cover anchor, position, scale, rotation, opacity, parents, nulls, local/world matrices, explicit 2D precomp paths and source clocks. [PR #53](https://github.com/Chrixtia/open-mograph/pull/53) merged at `1da8d4c`. Automatic renderer mapping and native Adobe operations remain open.
- [ ] **ANIM-05 Composition/layer management:** Track [PR #54](https://github.com/Chrixtia/open-mograph/pull/54) for precomps, solids, footage, text, shapes, adjustment and editorial groups, stacking, in/out points, markers, solo, shy and visibility metadata. Verify locks, rollback, old readers and the distinction between timeline visibility and rendered pixels.
- [ ] **ANIM-06 Timeline and time:** Map nested clocks, remapping, freeze, reverse, looping, repeat, ping-pong and variable speed. Test first frame, last displayed frame, excluded out-point, non-integer source rates and two instances of the same precomp at different offsets.
- [ ] **ANIM-07 Motion quality:** combine existing curves and blur with shutter angle/phase, sub-frame sampling, overshoot, anticipation, follow-through and continuity checks.
- [ ] **ANIM-08 Shape fundamentals:** editable vector paths, fill/stroke, gradients, shape groups, winding rules, transforms and keyframed vertices.
- [ ] **ANIM-09 Shape operators I:** Trim Paths, Repeater, Offset Paths and round corners; test direction, closed paths and multiple subpaths.
- [ ] **ANIM-10 Shape operators II:** Merge Paths, Wiggle Paths, animated strokes and dashes; document behavior for self-intersections and unsupported topology.

Exit when the [title](#one-editable-title-in-three-formats) retains editable paths, parenting, shape operators and repeatable timing across the supported backends, including after a save and reopen.

## Phase 2 — Native effects and compositing (P1)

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
- [ ] **FX-10 GPU and performance:** Start with [safe resume](#delivery-and-recovery). Then benchmark graph scheduling, bundle reuse, cache invalidation, GPU acceleration and CPU fallbacks. Publish peak memory, time to first frame and total time at fixed quality.

Exit gate: original effects can be combined into an editable, keyframed stack with deterministic examples and explicit compatibility.

## Phase 3 — Professional designer tools (P1)

Start the headline field and layout checks with the composition and curve APIs. Add effect-related controls when FX-01 supports them. The early Phase 5 editor is required for the no-code acceptance test.

- [ ] **DES-01 Text layout:** multiline text, alignment, kerning, tracking, line height, text boxes, font fallback, Unicode graphemes and shaping; right-to-left where tested.
- [ ] **DES-02 Text animators:** per-character/word/line/group transforms, fill/stroke/opacity/tracking, range selectors, smoothness, order and stagger.
- [ ] **DES-03 Kinetic typography:** editable typewriter, reveal, lyric/caption timing, word-level emphasis and original headline examples with readability tests.
- [ ] **DES-04 Safe expressions:** declarative or sandboxed deterministic evaluation; time, property links, scalar/vector math, wiggle(), loopOut(), linear(), ease(); no arbitrary filesystem, shell or network access.
- [ ] **DES-05 Expression graph/controllers:** slider, checkbox, angle, point and color controls; dependency ordering, cycle detection, bounded evaluation and actionable errors. Unsupported imported expressions remain preserved but unevaluated.
- [ ] **DES-06 Reusable presets:** portable typed presets, versioned parameters, thumbnails/previews, editable timing and composition-independent controls; supported FFX mappings.
- [ ] **DES-07 FFX interoperability:** Broaden [FFX coverage](#after-effects-interchange) with verified repeated definitions, legacy, transforms, text, masks, mixed presets and timing. Verify native and desktop routes independently and record missing plug-ins.
- [ ] **DES-08 Character rigging:** articulated hierarchies, bones, nulls, constraints, 2D inverse kinematics, pose controls and reusable rigs.
- [ ] **DES-09 Designer ergonomics:** align/distribute, guides, snapping, anchor management, safe areas, responsive layout, color tokens, swappable assets and accessible typography.
- [ ] **DES-10 Template authoring:** Ship an editable title first. Test linked controls, batch text variants and licensed logo replacement across three layouts. Then extend to lower thirds, logo reveals, social graphics, transitions, product shots and character rigs.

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

Exit with a real, licensed plate and one editable product round trip. Inspect isolated matte and light passes, motion stability, reference frames, material losses and measured performance. Track skeletal skinning and learned generation separately from procedural products.

## Phase 5 — Visual design editor (P0 essentials, P1/P2 expansion)

Deliver the smallest usable editor alongside Phase 1 using the shared schema and edit operations. Start with UI-01, UI-02, UI-04 and UI-07. Add advanced effect inspection after FX-01. Defer the node view until the first workflow is proven.

- [ ] **UI-01 Composition preview:** Start with frame-accurate playback, scrubbing, zoom, guides, time and renderer status. Add direct selection and dragging of anchors and path vertices. Transform back into local coordinates and verify the saved result.
- [ ] **UI-02 Timeline:** layer tree, keyframes, markers, selection, trimming, snapping, nested comps and multi-select edits.
- [ ] **UI-03 Curve editor:** value/speed curves, handles, presets, numeric controls and interpolation diagnostics.
- [ ] **UI-04 Property inspector:** Start with headline and transform fields, locks, per-property compatibility and a visible change preview. Expand to parameters, stacks, expressions, controllers, masks and shapes.
- [ ] **UI-05 Node/graph view:** layer dependencies, effect flow, masks, linked properties and cycle/error visualization.
- [ ] **UI-06 Asset/preset browser:** Browse media, licensed presets, previews, fonts and color tokens. Add search, proxy switching, collect, relink and the [output preflight](#delivery-and-recovery).
- [ ] **UI-07 Non-destructive edits:** Use one undoable transaction per change, redo, separate exports and revision comparison. Test autosave and crash recovery during a nested edit with an intact last good revision.
- [ ] **UI-08 Usability:** Test keyboard focus, accessible labels, touch where practical, readable contrast and reduced motion. Run the title task unaided with designers and developers. Record failures and set supported scene-size limits from measurements.

Exit when a designer can author, revise, preview, recover and reopen the title without code. Repeat on a realistic nested scene. Publish hardware, layer count, nesting depth, asset sizes, p95 scrub latency, peak memory, export time and recovery time.

## Phase 6 — Designer-facing skills and AI production workflow (P1/P2)

Dependencies: each companion guide must be grounded in maintained functionality. Deliver guides/examples gradually rather than shipping empty skill shells.

- [ ] **SKILL-01 Workflow router:** core skill determines composition goals, asset constraints, renderer, effects, compatibility, editable delivery and review gates.
- [ ] **SKILL-02 Animation:** open-mograph-animation — curves, keyframes, motion paths, parenting, physics and editing recipes.
- [ ] **SKILL-03 Effects:** open-mograph-effects — stacks, color, masks, matte/compositing and original stylization.
- [ ] **SKILL-04 Typography:** open-mograph-typography — kinetic type, text animators, font fidelity, language fallback and readability. Check timed captions against a transcript and test long translations.
- [ ] **SKILL-05 Expressions:** open-mograph-expressions — safe procedural controls, links and supported functions.
- [ ] **SKILL-06 Character:** open-mograph-character — rigging, poses, constraints, lipsync/gesture workflows where supported.
- [ ] **SKILL-07 3D:** open-mograph-3d — prompt/reference-to-model specifications, procedural modeling, geometry/material QA, interoperable assets, cameras, lighting, object/product motion and renderer limits; depends on demonstrated VFX-03 milestones.
- [ ] **SKILL-08 VFX:** open-mograph-vfx — tracking, keying, particles, plate matching and compositing; extend existing guide.
- [ ] **SKILL-09 Presets:** open-mograph-presets — reusable originals, FFX inspection, native/desktop routing, dependency reporting and exact undo.
- [ ] **SKILL-10 QA:** open-mograph-qa — frame comparisons, motion verification, accessibility, artifact checks, compatibility reports and human approval gates.
- [ ] **SKILL-11 Unified CLI/MCP:** Expose the shared edit operations for compositions, layers, keys, effects and preview. Provide schemas, stable error codes, change previews, undo and synced adapters. Each batch job needs an ID, progress, cancellation, bounded retries and independent results.
- [ ] **SKILL-12 AI production loop:** Carry brief, authorized references, storyboard and creative controls through still approval, preview, revision, full-watch QA and export. Bind feedback and approvals to revision, frame and output. Test stale edits, repeated requests and locked layers.
- [ ] **SKILL-13 Cross-renderer delivery:** Use [output-specific checks](#delivery-and-recovery) for supported editable AEP, Remotion source, Three.js scene, HTML Canvas, MP4 and image sequences. Preserve assets, disclose mapping losses and verify the delivered artifact.
- [ ] **SKILL-14 Designer onboarding:** tutorials, example projects, before/after previews, troubleshooting, recipe index and feedback loop.

### Release checks for integrations

- **Public API (FX-01, SKILL-11/14).** Document supported entry points, schema and package versions, error recovery, deprecation windows and migration examples. Have an external developer build one effect or exporter using public APIs only. Run its compatibility tests against the last supported and current releases.
- **Editorial delivery (DES-03, UI-02, SKILL-04/10/13).** Verify requested captions, transcript, mix and sync, including intentional silence. Scope waveform trimming, track mixing and stems separately where editors need them.
- **Product boundary (P2).** Keep local projects and local rendering usable independently. Use failed handoffs and demand to prioritize Premiere templates, interactive runtimes, advanced color or shared rendering. Any hosted offering needs project permissions, resource isolation, quotas, job history and retention controls.

Exit when a designer and a developer complete the same brief, revise it with human review and deliver outputs that a recipient can reopen and verify.

## Fast feedback during development

Build once, run the tests closest to the change and add a failing example for each new boundary. Share fixtures across the editor, CLI and MCP. These commands run from the built repository root and supplement full CI.

```sh
node --test research/mograph/workflow.test.mjs research/mograph/roadmap-check.test.mjs
node --import tsx --test packages/engine/tests/renderer-contract.test.ts packages/engine/tests/transform-hierarchy.test.ts
node --import tsx --test packages/cli/tests/ae-bridge.test.ts packages/cli/tests/ae.test.ts
```

Report test time, time to first preview and time to produce three variants separately. Compare against a clean run on the same machine. Keep an optimization only if the intended outputs, editability and rejection behavior survive.

## Definition of done for every implementation PR

- State the designer problem, scope, dependencies, files touched and tradeoffs.
- Add/edit typed APIs and schema validation as needed; no silent unsupported-feature fallback.
- Include positive/negative regression tests, deterministic/numeric checks and visual tests where appearance is involved.
- Test each claimed renderer and document differences.
- For AE/FFX, distinguish byte identity, structural read-back, native compatibility, generated desktop script and actual desktop rendering. Refuse malformed/unsafe inputs; never overwrite the original.
- Include a small original/licensed example, designer-facing guide, parameters and CLI/MCP usage when relevant.
- Pass build, typecheck, relevant suites, adapter sync and full CI before claiming completion. Update skill discovery and line-budget checks if adding skills.
- Record deferred validation, plugin/license requirements and compatibility/performance limits. Do not claim exact AE visual parity without evidence.
- Link the PR, update the capability matrix and record the exact scope verified. Leave any unverified work open.

## Progress log

- 2026-12-24 — [Roadmap revision in PR #55](https://github.com/Chrixtia/open-mograph/pull/55) based on [main at `1da8d4c`](https://github.com/Chrixtia/open-mograph/commit/1da8d4c5d3f27029950ee037018fa8379d272029). Verified [ANIM-04 merge](https://github.com/Chrixtia/open-mograph/pull/53) and [ANIM-05 review status](https://github.com/Chrixtia/open-mograph/pull/54). Added the title handoff, reader, resume, delivery and Adobe acceptance tests. No runtime changes or new completion marks. Next work is ANIM-05 review and current-head CI, FX-10 resume protection and FND-07 when actual hosts are available.

- 2026-12-24 — Local evidence for the plan. Build, showcase typecheck and adapter sync passed. All 292 tests passed (53 reference, 190 package, 25 showcase and 24 Python). The tsx launcher could not open its IPC socket, so package and showcase files ran with `node --import tsx --test`. Three CPU reference frames matched. Three Orbit headline copies passed native read-back and exact undo. The strict reader rejected the #54 fixture. AEP-only and HTML-only production requests failed the MP4 rule. A real two-chunk resume mixed revisions as described above. A separate 320×180, three-title Remotion still test measured medians of 17.23 s for three builds and 7.27 s for one shared build across three batches per method. All nine paired PNGs matched byte for byte. Recheck on production scenes. No Adobe desktop run or new platform CI for this documentation change.

<details>
<summary>Earlier entries through ANIM-04 implementation (22–24 December 2026)</summary>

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

</details>
