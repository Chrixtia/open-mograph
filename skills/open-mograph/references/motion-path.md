# Advanced motion paths (ANIM-02)

The [keyframe graph v1](keyframe-graph.md) keeps spatial controls and key timing editable. The motion-path engine consumes its linear and spatial Bézier subset, reparameterizing geometry by physical arc length for uniform travel, distance easing, follower offsets and tangent-based orientation. The legacy graph still evaluates raw cubic parameter timing; choose this path evaluator explicitly.

```ts
import {compileMotionPath, roveMotionPath} from '@open-mograph/engine/motion-path';
// In an offline HTML template: OpenMograph.compileMotionPath(graph).
const graph = {
  version: 1,
  keys: [{frame: 0, value: [0,0]}, {frame: 10, value: [100,0]}],
  segments: [{mode:'spatial-bezier', outOffset:[0,100], inOffset:[0,100], timing:'linear'}],
};
const path = compileMotionPath(graph);
const leader = path.sampleFrame(5);
const follower = path.sampleDistance(leader.distance - 20);
// Set 2D position to leader.position and rotate to leader.angleDegrees.
// For 3D use leader.tangent as a forward vector with an authored up/roll.
```

- Spatial offsets are relative to the start and end positions, as in ANIM-01. Graphs must be 2D/3D and have 2–257 strictly ordered keys; linear and spatial Bézier only. Missing/invalid/zero-length segments and lengths below 1e-8 are rejected. Loops with coincident endpoints can still have nonzero length.
- Arc length uses adaptive 8-point Gaussian quadrature with a relative control-polygon tolerance of 1e-10, bounded work and explicit failure on nonconvergence; integration intervals split at interior stationary points; inversion uses a bracketed search and resolves stationary distances at floating-point roundoff scale. This is a numeric approximation, not an exact symbolic or Adobe native solver. Extreme numeric geometry can be rejected.
- `length`, `segmentLengths`, `sampleDistance(distance, side?)`, `sampleProgress(0..1, side?)` expose geometry independently of key time. Distance and progress clamp at endpoints; repeated and out-of-order calls are supported. These methods return distance, segment index, cubic parameter, position, unit tangent and 2D heading.
- `sampleFrame(frame, side?)` preserves key times and applies each segment's timing curve to **distance**, rather than the raw geometric parameter. It additionally returns speed in units/frame and signed velocity. Outside the key range the position clamps and velocity is zero. Multiply speed/velocity by fps for units/sec. Linear timing gives constant speed within each segment; easing varies that speed. Interior corner speeds/tangents can differ across sides; default to outgoing, use `'left'` for incoming.
- The heading uses atan2(dy,dx) in authored axes (positive clockwise for Y-down). In 3D angleDegrees is null, and the forward tangent is provided; roll, up selection, full 3D orientation transport and bank are separate authored choices. A collapsed endpoint uses the first nonzero one-sided control displacement. At an interior cusp or numerically degenerate tangent, tangent/heading are null and nonzero-speed velocity is null instead of inventing a direction. Zero-speed velocity is zero.
- `roveMotionPath(graph, [index1,index2,...])` returns a detached graph and the largest absolute frame rounding error. Selected interior key indices must be ordered and distinct. Unselected keys/endpoints remain fixed; selected frame times are allocated proportionally to lengths between fixed anchors, rounding to strictly increasing integer frames. Nonlinear distance timing inside a roving interval is rejected. Integer rounding can prevent perfectly continuous speed; the reported deviation is in frames, not a native AE compatibility guarantee. Path geometry is unchanged.

## Independent analytical reference and proof

The original [arch fixture](keyframe-graph-example.json) has cubic controls (0,0), (0,100), (100,100), (100,0). Its exact derivative magnitude is 300(2t²−2t+1), so the analytical arc length is 100(2t³−3t²+3t). Total length = 200 units; with 10 frames of linear distance timing, speed = 20 units/frame.

| Parameter t | Exact distance | Position | Frame at constant speed |
| ---: | ---: | --- | ---: |
| 0 | 0 | (0,0) | 0 |
| 0.25 | 59.375 | (15.625,56.25) | 2.96875 |
| 0.5 | 100 | (50,75) | 5 |
| 0.75 | 140.625 | (84.375,56.25) | 7.03125 |
| 1 | 200 | (100,0) | 10 |

A second reference uses three collinear positions 0,30,100 over frames 0,5,10. Roving the middle key moves it to frame 3; signed velocity is 10 units/frame on both sides. A 3D line (0,0,0)→(3,4,12) has length 13 and normalized forward direction (3,4,12)/13.

After building, reproduce:
```sh
node --import tsx --test packages/engine/tests/motion-path.test.ts packages/html-runtime/tests/parity.test.ts
```

The tests also compare an independent densely subdivided nonplanar cubic, reversal length, cusp handling, subframe derivatives, fixed anchors/rounding, detached data and the shipped browser bundle. This is numeric CPU and bundle evidence, not actual rendered footage, native Adobe behavior or a curve editor.
