# Unified composition schema v1 (FND-02)

The [JSON schema](../scripts/kit/composition.schema.json) represents editable project structure independently of a renderer. It complements the existing storyboard v2 creative plan, reusing width, height, fps, durationInFrames and frame-based timing; existing storyboards/AEP flows remain unchanged. A composition document is not an AEP file, a storyboard replacement, a renderer adapter or proof of visual parity.

## Validate an example

From a built repository root (the paths below are illustrative):

    node packages/cli/dist/cli.js validate-composition skills/open-mograph/references/composition-example.json --json

From an extracted skill use its portable CLI:

    node scripts/open-mograph.mjs validate-composition references/composition-example.json --json

[Example](composition-example.json) is a synthetic, original data fixture showing nested compositions, media references, shape/mask, matte, parent, animated text opacity, effect data, expression binding, controller, camera, light and audio. Placeholder asset URIs are not included files; validation never accesses them.

The engine exposes validateComposition(input) and CompositionDocument types via @open-mograph/engine/composition. MCP provides open-mograph://schema/composition, open-mograph://skill/composition-schema, open-mograph://skill/composition-example.json and validate_composition. Validation reports valid/errors without mutating input or executing expressions, opening files or fetching URIs.

## Structure and deliberate v1 decisions

- Root: format open-mograph-composition, version 1, title, rootCompositionId, assets and compositions. Other versions and unknown fields are rejected, rather than silently discarded.
- Assets: globally distinct asset IDs, kind, URI, optional name and SHA-256. References only; no filesystem/network calls.
- Compositions: globally distinct composition IDs, name, width, height, fps, optional rational timebase and pixelAspectRatio, durationInFrames, and ordered layers (front to back). Precomp sources refer to composition IDs; direct media/3D/audio layers refer to a compatible asset kind. Composition graphs cannot cycle. Unused compositions/assets are allowed.
- Layers: IDs unique within a composition; name, kind, inFrame/outFrame, optional startFrame/enabled/locked, parent/source, transform, typed properties, ordered effects, masks, matte and controllers. In/out points use the containing composition's frames; out must exceed in. Negative offsets, fractional key times and values outside the comp range are preserved (not clamped). See the [time and coordinate contract](time-coordinate-contract.md) for clock conversion, layer timing and units.
- Additive ANIM-05 metadata: composition/layer markers, layer solo/shy, editorial group kind and groupId. See [layer management](layer-management.md) for semantics and atomic edits. Older strict v1 readers reject new metadata; do not silently discard it.
- Properties: IDs unique across all property slots of a layer (including effects, masks, transform, controllers), optional display name/match name, valueType and authored base value. Types: number, vector2, vector3, normalized RGBA color, boolean, text, path. Optional keyframes must be strictly ordered by frame, match declared type and specify hold/linear/bezier. No evaluation or easing math is implied. Paths have equal vertex/in/out tangent counts per value; topology across keys is not interpreted here.
- Transform: optional named anchorPoint/position/scale/rotation/opacity slots. No defaults are inserted. Camera/light/audio, shape and text properties use the same typed property structure; specialized semantics and validation belong to future roadmap items.
- Effects: stable local effect ID, matchName, enabled, ordered parameter values. Masks: stable local ID, mode, optional inversion and properties, typed path. Matte and parent target a layer in the same comp; the combined dependency graph must be acyclic.
- Expressions: source, language, enabled, optional declared local-comp bindings to layer/property IDs. Data only, never evaluated; binding names unique, targets exist, enabled declared dependency graph acyclic. Undeclared AE expression dependencies are not discovered. Controllers are typed properties; no controller execution.
- Native AEP may contain opaque or unsupported data. Keep the original file and audit unrepresentable fields; do not reconstruct an arbitrary AEP from this schema or discard unknown native chunks.

Structural JSON Schema checks shape; the engine also validates identity, references, ordering, paths, dependency cycles and bounded JSON structure. The [time and coordinate contract](time-coordinate-contract.md) defines time, coordinate and color conversions independently of renderers. The [renderer contract](renderer-contract.md) maps a narrow numeric subset to plans and diagnoses unsupported features; it does not execute expressions or export files. Use the [versioning and migration contract](composition-versioning.md) to create canonical, validated v1 copies; no earlier or later published format is supported. See the [capability matrix](capability-matrix.md), [designer workflow](designer-workflow.md) and [native AEP guide](native-aep.md) for actual operations.

For a new designer request, only use the composition contract where the downstream implementation supports it. Do not replace an existing storyboard or verified edit path just to use the schema.
