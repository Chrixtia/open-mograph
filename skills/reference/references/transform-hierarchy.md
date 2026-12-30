# Transform hierarchy (ANIM-04)

Use the [composition v1](composition-schema.md) document for read-only numeric hierarchy evaluation. The engine subpath `@open-mograph/engine/transform-hierarchy` and portable `scripts/kit/transform-hierarchy.ts` expose `compileTransformHierarchy` and `mapHierarchyPoint`. Compilation validates and detaches authored JSON; it does not mutate, reparent, bake, or export a project.

## Contract

- `sample(compositionId, layerId, frame)` returns local (layer to parent) and world (layer to containing composition) row-major 3×4 affine matrices acting on column points [x,y,z,1]. For 2D, use z=0. Local = T(position) × Rz × Ry × Rx × S(scale/100) × T(−anchor). World = parent world × local. See [time and coordinate contract](time-coordinate-contract.md).
- Missing anchor/position/rotation are zero; scale is 100%; opacity is 100%. Explicit vector3 slots or vector3 rotation define 3D; otherwise layer defaults to 2D. All authored spatial slots and parent-chain dimensions must agree. No silent 2D/3D promotion. A 3D null with no other transform should explicitly author e.g. 3D position [0,0,0].
- Transform keys use containing-composition frames (including fractional frames); static value when no keys, first/last key clamps, outgoing hold and component-wise linear interpolation. Keep authored multi-turn rotation degrees, no shortest-arc interpolation. An enabled transform expression or Bézier without handles is rejected when that property is needed. The separate keyframe graph is not automatically linked.
- Rotation is clockwise for positive 2D Z; 3D fixed parent axes X then Y then Z, x right/y down/z away. Forward mapping supports negative and zero scale. No inverse, camera projection, orientation/quaternion, skew, perspective, or renderer-dependent pivot correction. Matrices are sample-grid coordinates, not physical display coordinates. Non-finite numeric results fail.
- Null parents contribute geometry regardless of enabled flag, in/out, or opacity. Parent opacity is not inherited. Returned opacity is the layer's own sampled [0,100] percentage; invalid sampled opacity is rejected, not clamped. `active` is only the layer and composition half-open timing/enabled test, not an occlusion/render prediction.
- `sampleInstance(path, layerId, rootFrame)` follows explicit precomp layer IDs from the document root. Each instance maps the containing frame to source frame by elapsed seconds from startFrame (default zero), not inFrame. Source coordinates and anchor are sample pixels; origin is source top-left. Repeated source instances have distinct placement and time. `world` maps into root composition coordinates; `local` remains layer-to-parent in the source. `instances` reports outer-to-inner opacity and clock metadata; do not multiply these as a substitute for compositing overlapping layers. The active flag also includes all instance/source composition intervals.
- Nested evaluation is restricted to 2D square-pixel comp instances and 2D target chains; no collapsed transformations, mixed-dimensional hierarchy, time stretch/remap, or camera crossing. Unknown IDs, invalid paths, malformed graphs and cycles fail. Unrelated unsupported layers do not prevent sampling valid chains.

## Reproducible example

The [original fixture](transform-hierarchy-example.json) is independently calculated and tested.

```ts
import {compileTransformHierarchy, mapHierarchyPoint} from '@open-mograph/engine/transform-hierarchy';
// Load transform-hierarchy-example.json as doc.
const hierarchy = compileTransformHierarchy(doc);
const title = hierarchy.sample('root', 'title', 5);
mapHierarchyPoint(title.local, [2, 3, 0]); // approximately [20, 10, 0]
mapHierarchyPoint(title.world, [2, 3, 0]); // approximately [90, 90, 0]
const a = hierarchy.sampleInstance(['instance-a'], 'child', 12);
const b = hierarchy.sampleInstance(['instance-b'], 'child', 12);
// a.frame = 4; b.frame = 6 (root fps 30, source fps 15).
mapHierarchyPoint(a.world, [0, 0, 0]); // [108, 20, 0]
mapHierarchyPoint(b.world, [0, 0, 0]); // [212, 30, 0]
```

Regression suite: `node --import tsx --test packages/engine/tests/transform-hierarchy.test.ts`. Engine and portable kit only; not bundled in the standalone HTML runtime, nor wired into automatic renderer mapping. The [renderer contract](renderer-contract.md) still withholds unsupported parented mappings. Native AEP operations, Adobe desktop rendering, visual parity, and a timeline UI are not established here.
