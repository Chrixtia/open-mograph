# Open Mograph capability matrix

Baseline audit for roadmap FND-01, December 2026. This is a snapshot of the repository's implemented surfaces, not an assertion of Adobe visual parity. Revisit relevant rows when adding a capability, and pair changes with reproducible evidence.

**S** = supported for the documented scope; **P** = partial or different semantics; **H** = Adobe-hosted script/operation (actual host execution unverified here); **N** = not exposed through this path; **R** = roadmap, not implemented as a common Open Mograph feature. A feature absent from one route might still work when a designer manually uses AE or writes original renderer code. Do not conflate those possibilities with skill support.

| Capability | Native AEP | AE desktop bridge | Remotion | Three.js | HTML Canvas | Evidence / limits |
| --- | --- | --- | --- | --- | --- | --- |
| Create editable project / scene | S | H | S | P | S | [Native](native-aep.md), [aeLayers exporter](export-ae.md), [storyboard](../scripts/kit/storyboard.ts); supported explicit layer subsets, Three.js stage not a full project format |
| Read existing project / exact no-op | S | H | N | N | N | [AEP gate and corpus](native-aep.md); no arbitrary AEP-to-renderer migration |
| Targeted static and existing key edits | S | H | P | P | P | [AEP paths](native-aep.md), [engine math](../scripts/kit/math.ts); renderer code tracks, not a shared AE property editor |
| Curve/velocity evaluation | P | H | S | S | S | [Motion curves](motion-physics-and-curves.md), [keyframe graph v1](keyframe-graph.md), [arc-length motion paths](motion-path.md), [evalTrack](../scripts/kit/math.ts); standalone typed scalar/vector graph and sampled value/speed; native metadata preservation is not AE speed graph evaluation |
| Key insertion, deletion, interpolation | S | N | P | P | P | [Transactions](aep-transactions.md); defined numeric subset, code-authored renderer tracks |
| Parenting, precomps, layer structure | P | N | P | P | P | [Transactions](aep-transactions.md), [3D layout](../scripts/kit/layout3d.tsx); no universal composition graph |
| Shape paths/geometry, fills and gradients | P | H | P | P | P | [Native](native-aep.md), [transactions](aep-transactions.md), [AE exporter](export-ae.md); supported path edits, no universal shape operator stack |
| Trim/Repeater/Merge/Wiggle/Offset path operators | R | N | R | R | R | Planned common operator model; not a claim about custom code or manual AE |
| Text, kinetic type, source text | P | H | S | P | P | [Text helpers](../scripts/kit/typography.tsx), [transactions](aep-transactions.md); uniform style target, no shared AE range selector model |
| Character/word/line range animators | R | N | P | R | P | [Kinetic type](styles/02-kinetic-type-lyric.md), [lyric grammar](reference-ae-edit-grammar.md); existing recipes, no general AE text animator |
| Expressions and controllers | P | N | R | R | R | [Transactions](aep-transactions.md): store expression/enabled flag, never execute; common safe evaluator planned |
| Effects, preset stacking / schema | P | H | P | P | P | [FFX](aep-presets.md), [effect components](../scripts/kit/ae-fx.tsx), [VFX](../scripts/kit/vfx.ts); no uniform effect registry |
| FFX inspect/roundtrip, native import | P | H | N | N | N | [FFX guide and corpus](aep-presets.md); strict effect-only matching version/timebase, explicit external opt-in; other trusted FFX route to AE |
| Plugin effect parameters | P | H | N | N | N | [FFX](aep-presets.md): verified numeric subset and opaque preservation; commercial plugin execution not established |
| Camera, lights, perspective | P | N | S | S | P | [Camera rig](../scripts/kit/camera3d.ts), [Three stage](../scripts/kit/three/ThreeStage.tsx), [transactions](aep-transactions.md); Canvas 2D camera projection, not general 3D |
| Motion blur and depth of field | P | N | P | P | P | [Velocity/optics](velocity-blur-and-optics.md), [motion blur](../scripts/kit/motion-blur.tsx); renderer-specific approximations, no visual parity claim |
| Masks, mattes, compositing, chroma key | P | N | P | P | S | [VFX/CGI](vfx-cgi.md), [linear compositing](../scripts/kit/vfx.ts), [transactions](aep-transactions.md); documented key/matte helpers, broader modes and tracking remain planned |
| Procedural particles, IK, optical flow | R | N | R | R | R | Roadmap specialist capabilities, not verified common features |
| Time remapping / timeline editing | N | N | P | P | P | [Motion curves](motion-physics-and-curves.md); code-defined time, no general editable time-remap/timeline model |
| Audio, sound design, sync | N | N | S | P | P | [SFX](../scripts/kit/sfx.ts), [core skill](../SKILL.md); synthesis/analysis and browser Web Audio, no AE audio export promise |
| Undo and source preservation | S | H | N | N | N | [Transactions](aep-transactions.md): exact undo, bounded journal, new path; desktop copy or undo group, not byte-exact desktop undo |
| Render / visual QA | N | H | S | P | P | [QA](remotion-pitfalls-and-qa.md), [VFX](vfx-cgi.md), companion web-canvas skill; structural AEP check alone cannot establish visual quality |
| Original visual editor / curve UI | R | N | R | R | R | Roadmap Phase 5; existing review helpers are not a full editor |

## Discoverable implementation and test inventory

- Engine: packages/engine/src, with math/curves, camera3d, typography, ae-fx, vfx, motion-blur, layout3d, three, storyboard, verifier, sfx, dataviz and premium modules. The portable skill mirrors its public helpers under scripts/kit.
- HTML runtime: packages/html-runtime/src/runtime.ts, including shared track/camera/VFX helpers, createMotionStage and Web Audio; parity regression suite in packages/html-runtime/tests/parity.test.ts.
- CLI: packages/cli/src (storyboard, media/render, key, audio, AE bridge, QA, adapters); CLI tests in packages/cli/tests including ae.test.ts and ae-bridge.test.ts. JSX tests use simulated host objects.
- MCP: packages/mcp/src/tools.ts exposes guidance, storyboard validation, scaffolding, audio/render/QA and other tools; packages/mcp/tests/mcp.test.ts verifies discovery and calls.
- Python binary workflows: scripts/aep-native.py ([guide](native-aep.md)), scripts/aep-project.py ([guide](aep-transactions.md)), scripts/aep-presets.py ([guide](aep-presets.md)). Unit suites test_aep_native.py, test_aep_project.py, test_aep_presets.py; pinned corpus runners aep-corpus-test.py, aep-project-test.py, aep-presets-test.py.
- Examples and guides: 14 style blueprints in references/styles, storyboard/AE demo in [ae-demo.json](ae-demo.json), built-in research and showcase studies. Skill family: core, production team, shorts, repo launch, dataviz and web canvas.
- CI runs the JS/TS suites, optional Python backend, adapter checks and platform-native unit jobs. Link evidence specific to the claimed feature; an overall green suite is not proof of every matrix row.

## Verified baseline and next missing foundations

Recorded prior local testing: 177 JS/TS tests and 24 Python tests, 18 real AEP roundtrips/edits, 24 transaction projects with 80 transactions and byte-exact undos, eight FFX fixtures with seven compatible native imports and one desktop route. The [FFX report](ffx-corpus-results.json), [AEP report](aep-corpus-results.json) and [transactions report](aep-project-results.json) record structural evidence. Desktop Adobe rendering and actual plugin behavior remain unverified.

FND-02 adds the [unified composition schema v1](composition-schema.md) with data validation and a fixture, not renderer implementation. FND-03 adds the [shared time and coordinate contract](time-coordinate-contract.md) and tested pure conversion helpers, not changes to renderer clocks or host behavior. FND-04 adds a [read-only renderer contract](renderer-contract.md) for AE/AEP, Remotion, Three.js and Canvas: numeric 2D transform/timing mappings, source preservation and explicit unsupported-feature diagnostics. No automatic project creation, expression evaluation, render execution or visual/desktop compatibility is implied. FND-05 adds [composition versioning](composition-versioning.md): explicit v1 dispatch, validated canonical copies, preserved stable IDs and graph references, deterministic serialization and strict rejection of unknown versions. No actual cross-version conversion exists until a successor schema is published. FND-06 adds [frame QA](frame-qa.md), shared deterministic frame sampling, numeric and opaque RGB comparison with explicit tolerances and original analytical golden images; CPU fixture evidence only, not renderer or desktop output. Desktop interoperability (FND-07) remains open pending a genuine Adobe host. ANIM-01 adds [keyframe graph v1](keyframe-graph.md): original JSON scalar/2D/3D graph, linear/hold/ease/auto/continuous, independent temporal and spatial Bézier handles, signed derivatives and sampled speed; numeric fixture and bundle tests, not a visual editor, universal composition mapping or Adobe parity. ANIM-02 extends the linear/spatial graph subset with 2D/3D arc-length sampling, distance easing, tangent orientation, path following and integer-frame roving; 3D roll/up and native Adobe behavior remain separate.
