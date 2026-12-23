# Composition renderer mapping contract (FND-04)

This is a **read-only numeric preflight**, not an exporter, renderer, layer factory, expression evaluator or AEP/FFX editor. The [composition schema](composition-schema.md) and its [time/coordinate contract](time-coordinate-contract.md) define authoring data; existing storyboard export and native/desktop AEP edit routes remain independent.

## Inspect an editable composition

From a built repository or the extracted skill, respectively:

    node packages/cli/dist/cli.js inspect-renderer skills/open-mograph/references/renderer-example.json three
    node scripts/open-mograph.mjs inspect-renderer references/renderer-example.json canvas

This command is Node-based (not available in the Python-only fallback). The engine exports `inspectRenderer(document, renderer)`, `rendererCapability(renderer)` and `RENDERER_IDS` from `@open-mograph/engine/renderer-contract`. MCP exposes `inspect_renderer` (composition, renderer, optional strict), this guide and the [original example](renderer-example.json).

A valid result contains contractVersion 1, renderer, rendered: false, capability declaration, a detached full **source** document, mapped layer timing and transform tracks, and diagnostics. Original IDs, ordering, authored base values, keys, interpolation, expressions, assets and metadata are retained in source. Mapping tracks are separate candidate values, not a substitute editable project. Paths are JSON pointers into source. Invalid documents return validation errors and no mapping. CLI returns 1 for invalid input or an unknown target; add --strict to return 1 if any diagnostic is present (MCP strict behaves equivalently). A zero-diagnostic result means no reported unsupported feature in this narrow mapping scope, **not** runtime compatibility.

## Declared numeric subset

Only explicit 2D transform slots on unparented solid, shape, text, image, video and null layers are eligible. All other layer kinds, parent links, matte links, effects, masks, controllers, generic property slots and visible layer construction/content are diagnosed and retained in source. No missing transform default is invented; no URI is opened, no effect/program is run. Layer interval maps half-open in/out and explicit start offset; enabled/locked state is retained as source metadata, not applied to a host. No clipping or time stretch is applied.

Base values and authored hold/linear keys map independently; keys keep interpolation labels and explicit fractional/negative times. No sampling or interpolation execution occurs. A Bezier track without handle semantics is withheld rather than linearized. An enabled expression blocks its track; a disabled expression is retained and diagnosed while its underlying data can map. Mixed 2D/3D transforms are withheld together. Opacity outside 0–100 is rejected, not clamped. Canvas/Three radian conversion with a sine/cosine phase discrepancy above 1e-9 is diagnosed and the track withheld; authored multi-turn degrees stay intact in source. Non-square sample pixels retain numeric AE/AEP fields; web/Three transform mappings are withheld pending explicit resampling. Numeric host range, source/layer identity and actual property availability still require verification.

| Target ID | Clock | Transform value destinations |
| --- | --- | --- |
| ae / aep | seconds | ADBE Transform Group / ADBE Anchor Point, Position, Scale, Rotate Z, Opacity; sample pixels, percent, clockwise degrees |
| remotion | frames | translate (px), rotate (clockwise degrees), scale (ratio), translateLocal (-anchor px), opacity (ratio) |
| canvas | seconds | ctx.translate (px), ctx.rotate (clockwise radians), ctx.scale (ratio), ctx.translateLocal (-anchor px), ctx.globalAlpha (ratio) |
| three | seconds | pivot.position (centered world units), pivot.rotation.z (counterclockwise radians), pivot.scale (ratio, z=1), content.position (-anchorX,+anchorY,0)/100; opacity is diagnosed, since group opacity requires material policy |

AE and AEP share match-name **candidates**, not a host path validation promise. Native edits need inspected IDs, match-name/index paths, snapshot validation, read-back and undo from the established [AEP transactions](aep-transactions.md) workflow. Desktop operations still require an actual Adobe host. Neither route automatically consumes this mapping report.

For Remotion and Canvas, apply the mapped transform in this order: position translation, rotation, scale, negative local anchor translation. The Remotion names are an ordered transform-plan vocabulary, not React props; use a top-left transform origin in the DOM. Canvas translateLocal describes a second ctx.translate, inside a saved/restored state. For Three, use an unparented pivot with child content; convert local point (x,y) to (x/100,-y/100,0) and place the pivot in the centered coordinate basis. A camera, projection, geometry and material must be chosen separately. Do not apply the plan to an already-parented layer.

## Example and evidence

The original 720×480 pivot example has position [460,140], anchor [10,20], scale [125,-50] and rotation 90°. Remotion maps to [460,140], [-10,-20], [1.25,-0.5], 90°. Three maps to [1,1,0], [-0.1,0.2,0], [1.25,-0.5,1], -π/2. A composition key at 0.5 frames at 30 fps remains 0.5 in Remotion or 1/60 seconds in the other plans. The plan preserves both authoring keys.

Tests verify numeric mappings for all five targets, actual Three object transform math (not a render), reference 2D transform math, source isolation, diagnostic paths, invalid data, unsupported features, time overflow, CLI/MCP parity and portable discovery. The richer [composition example](composition-example.json) intentionally produces diagnostics. No Adobe, browser, Canvas or Remotion render was verified by this milestone; FND-06/07 address visual/host evidence. FND-05 covers migration and version negotiation.
