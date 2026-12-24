# Composition and layer management (ANIM-05)

Use the engine subpath `@open-mograph/engine/layer-management` or portable `scripts/kit/layer-management.ts`. These APIs operate on editable, validated [composition JSON v1](composition-schema.md), not native AEP, not a timeline UI, and not a renderer. They never access declared asset URIs.

## Structural operations

`editCompositionDocument(document, edits)` returns a detached, validated document, or throws and leaves both inputs untouched. It takes 1–1000 ordered data-only operations. Each intermediate document must validate: add sources before references, and remove or clear dependents before deleting their sources. No operation silently changes IDs, rewrites an expression, converts assets, cascades deletion, retimes keys or relinks a reference.

| Operation | Required fields besides op |
| --- | --- |
| add-composition / remove-composition | composition / compositionId |
| set-root | compositionId |
| set-composition | compositionId, patch (name, markers) |
| add-asset / remove-asset | asset / assetId |
| add-layer | compositionId, full layer, index |
| remove-layer | compositionId, layerId |
| move-layer | compositionId, layerId, index (final index) |
| set-layer | compositionId, layerId, patch (see below) |

- Layer kinds include precomp, solid, shape, text, image/video/audio/model footage, adjustment, null, camera, light and editorial group. Properties remain authored typed JSON. A precomp must refer to an existing composition, footage to a matching asset kind. Adding a precomp instance is not a destructive precompose operation (moving contents and rewriting dependencies is not implemented).
- The ordered array is front to back. Add index ranges from zero through current layer count; move index is in the final array from zero through count minus one. No implicit stacking based on type, group or source.
- The layer patch allows name, inFrame, outFrame, startFrame, enabled, locked, solo, shy, groupId, parentId, source, matte and markers. Explicit null removes an optional field only; absent fields remain unchanged. Timing uses the containing composition's frames, preserves negative/fractional offsets, and requires outFrame > inFrame. It never shifts keys or markers. Composition clock changes and remapping belong to ANIM-06.
- Locked layers cannot be directly edited, removed or moved unless first explicitly unlocked with a single-field `{locked:false}` patch. Removing a composition with locked layers fails. Other layers' insertions/moves may change a locked layer's numeric index; locking is not an entire-stack freeze.
- Markers on a composition or layer use containing-composition frames, unique IDs in that marker list, optional nonnegative durationInFrames, optional label. Fractional/outside-range markers and authored list ordering are preserved; marker intervals are not clamped.
- Groups are editorial placeholders (kind group). A groupId references a group in the same composition; nesting is allowed and cycles are rejected. Groups have no render properties or solo flag, cannot serve as transform parent/matte, and have no transform evaluation. Group membership does not change stacking, timing, opacity, parenting or visibility. It is not shape geometry, a precomp, a collapsed-transform group, or a layout group.

## Inspect timeline metadata

`inspectLayerStack(document, compositionId, frame, hideShy=false)` reports stable IDs, front-to-back indices, group IDs, lock/solo/shy flags, listed, active and previewCandidate. Active means enabled and inside both layer and composition half-open intervals. Any non-group solo flag selects only solo non-group layers in that composition, even if the solo layer is disabled or outside its interval. Shy affects listing only when hideShy is true. Groups are never preview candidates; no filtering propagates through group membership or across precomp sources. This is intentional metadata semantics, not an assertion about AE host behavior or final raster visibility (matte, content, opacity, effects and audio are not rendered).

## Reproducible example

Use the [original editable fixture](layer-management-example.json). Asset URIs are placeholders, not supplied media.

```ts
import {editCompositionDocument, inspectLayerStack} from '@open-mograph/engine/layer-management';
// Load layer-management-example.json as doc.
const updated = editCompositionDocument(doc, [
  {op:'move-layer', compositionId:'main', layerId:'background', index:0},
  {op:'set-layer', compositionId:'main', layerId:'title',
    patch:{solo:false, inFrame:2.5, outFrame:48.5}},
]);
const stack = inspectLayerStack(updated,'main',12,true);
// background is index 0; folder and shape are unlisted; shape remains a preview candidate.
```

Run `node --import tsx --test packages/engine/tests/layer-management.test.ts` from the repository. The additive v1 fields and group kind validate old v1 documents unchanged; older strict readers reject documents using new fields/kind. Keep originals and negotiate reader version; do not strip authored metadata to force compatibility. The renderer contract reports new metadata as retained/unmapped. No automatic native AEP transfer, shader/effect execution, layer visual parity, standalone HTML evaluator or timeline UI is established.
