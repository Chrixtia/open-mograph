# Keyframe editing operations (ANIM-03)

Edit a detached [graph v1](keyframe-graph.md) without mutating the original. The same functions are exported from `@open-mograph/engine/keyframe-graph`, the engine root, the portable kit and `OpenMograph` in the HTML bundle. This is a standalone JSON graph editor, not a timeline UI, composition migration or native AEP edit. For actual Adobe files use the separate native transaction route.

```ts
import {editKeyframeGraph, staggerKeyframeGraphs, compileKeyframeGraph} from '@open-mograph/engine/keyframe-graph';
const graph = {version: 1, keys: [{frame: 0, value: [0]}, {frame: 10, value: [100]}], segments: [{mode: 'linear'}]};
const extended = editKeyframeGraph(graph, [
  {op:'add', key:{frame:5, value:[50]}, segments:[{mode:'linear'},{mode:'linear'}]},
  {op:'stretch', numerator:2, denominator:1, origin:0},
]);
const threeTracks = staggerKeyframeGraphs([extended, extended, extended], 3);
// Frames: [0,10,20], [3,13,23], [6,16,26]. Original graph unchanged.
const preview = compileKeyframeGraph(threeTracks[1]).sample(8); // value [25], velocity [5]
```

Use `editKeyframeGraph(input, operations)` with 0–256 operations in order, each applied to the result of the previous operation. `indices` are unique increasing zero-based indices in that current graph (not durable IDs). All intermediate graphs must satisfy the graph v1 contract; no implicit sorting, collision overwrite, key crossing or coercion. A rejected batch throws `RangeError` and returns no partial result; the original and operation objects remain untouched. Retain the original graph for undo; an undo journal, multi-layer transaction and persistent IDs are not provided. Outputs and duplicated keys have independent arrays. Same-realm JSON-only data: sparse, accessor, hidden, symbol and unexpected fields are rejected; executable Proxies are outside this contract.

| Operation | Parameters and semantics |
| --- | --- |
| `add` | `key`, `segments`; insert unique frame and explicit value/optional velocity. At an interior insertion supply two replacement segments in timeline order; at either endpoint supply one. |
| `duplicate` | `index`, `frame`, `segments`; copy value and explicit velocity to a new frame. Same replacement rule as add. |
| `delete` | `index`, `segments`; at an interior deletion supply one bridge segment, at an endpoint supply `[]`. Cannot delete the last key. |
| `move` | `indices`, `frames`; set selected key times in a single operation, preserving order. |
| `offset` | `indices`, signed integer `delta` in frames; translate selected times. |
| `snap` | `indices`, positive integer `step`, integer `origin`; nearest grid frame `origin+k*step`, ties choose later. Reject collisions and out-of-range frames. |
| `stretch` | positive integer `numerator`, `denominator`, integer `origin`; scale the **whole graph** by their ratio around origin. Exact integer output frames required; reject fractional frames instead of rounding. |
| `reverse` | no additional fields; reflect the whole graph within its first and last frames. |
| `staggerKeyframeGraphs` | separate function `(graphs, step)`; 1–256 graphs in supplied order, translate graph `i` by `i*step` frames. Negative steps supported; all graph frames must remain valid. |

The add/duplicate/delete replacement rule is deliberate: geometry, interpolation and handle choices in the affected intervals are explicit, not guessed. Unaffected segments and key values/velocities are retained. Invalid velocity adjacency (e.g. removing the last continuous neighbor of an explicit velocity) is rejected rather than silently dropping velocity metadata. Move/offset/snap preserve explicit handle numbers; speeds and auto tangents can change when timing changes, including adjacent auto segments. They do not promise shape preservation. A graph's dimension does not change. Frames and component bounds are the same as v1; indices, steps, origins and ratio parts are bounded integers.

Uniform stretch preserves normalized curve shape by scaling explicit temporal/key velocities by `denominator/numerator`; influences, spatial offsets and timing modes remain unchanged. The frame calculation uses exact integer arithmetic; floating point derivatives remain numeric approximations and unrepresentable scaled velocities are rejected. Reverse swaps ease-in/out, temporal incoming/outgoing influences and negated velocities, and spatial incoming/outgoing control offsets without sign-flipping them. At an interior key, compare the left derivative with the reversed right derivative (and vice versa). A nonconstant start-hold cannot be reversed exactly in v1 (it would require an end-hold), so reversal of that graph is explicitly rejected; constant holds are supported. All other modes, including auto/continuous and arc-length timing, retain the reversed curve. Uniform retiming does not change geometry.

## Independent proof

The original [editable fixture](keyframe-edit-example.json) applies move, add, offset, snap, 2× stretch and reverse to a three-key 2D graph. Frames `[0,10,20]` → `[0,12,20]` → `[0,6,12,20]` → `[0,7,12,20]` → `[0,8,12,20]` → `[0,16,24,40]`; reversal reflects within `[0,40]` and reverses values. The resulting linear segments independently predict:

| Frame | x | y | vx | vy |
| ---: | ---: | ---: | ---: | ---: |
| 8 | 30 | 20 | 0 | -2.5 |
| 20 | 22.5 | 0 | -1.875 | 0 |
| 32 | 7.5 | 0 | -0.9375 | 0 |

After installing dependencies and building:

```sh
node --import tsx --test packages/engine/tests/keyframe-edit.test.ts packages/html-runtime/tests/parity.test.ts
```

Tests also cover selection collisions, handle metadata, detached copies, malformed operations, exact frame arithmetic, reversed samples and derivative/time scaling against the pre-edit evaluator. The shipping bundle is tested in an isolated JS context, not an Adobe host, a rendered video or a native AEP operation.
