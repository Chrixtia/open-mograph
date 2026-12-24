# Keyframe graph v1 (ANIM-01)

Use the [graph fixture](keyframe-graph-example.json) for a designer-authored, editable 2D motion path. The engine evaluates the same typed JSON in Node, Remotion/Three.js authoring code, the HTML runtime and the portable TypeScript kit. This is an original numeric graph contract, not a claim of Adobe graph-editor or renderer parity. The existing `evalTrack` API and composition schema v1 are unchanged. Graphs are standalone data; mapping them to composition tracks, native AEP or a visual graph editor is separate work.

## Author and sample

```ts
import {compileKeyframeGraph} from '@open-mograph/engine/keyframe-graph';
// For the standalone HTML bundle use OpenMograph.compileKeyframeGraph(graph).
const graph = {
  version: 1,
  keys: [{frame: 0, value: [0, 0]}, {frame: 10, value: [100, 0]}],
  segments: [{mode: 'spatial-bezier', outOffset: [0, 100], inOffset: [0, 100], timing: 'linear'}],
};
const {sample} = compileKeyframeGraph(graph);
const {value, velocity, speed} = sample(5); // [50,75], [15,0], 15
const valueAndSpeedGraph = Array.from({length: 21}, (_, i) => sample(i / 2));
```

Values are always 1-, 2- or 3-component arrays in the same authored units. Use scalar `[opacity]`, or 2D/3D positions with consistent units. Velocities are signed property units per frame; speed is the scalar absolute value or the Euclidean norm of component velocities. Multiply by the composition fps for per-second values. Do not take a Euclidean norm of unrelated units (such as pixels and degrees). `sample` supports subframes, random-access/out-of-order evaluation and clamped exterior values with zero velocity. It returns detached arrays; compiling does not mutate the input.

Use one explicit segment per adjacent pair. Keys are strictly increasing integer frames 0–2,147,483,647, with 1–4096 keys. Components (including velocities and offsets) must be finite, bounded to ±1e9. Unknown fields, callbacks, missing values, sparse/accessor arrays and inconsistent dimensions are rejected, not silently repaired. `validateKeyframeGraph(input)` returns a detached typed graph or throws a RangeError. Use a same-realm JSON data object; this is not a sandbox for executable Proxy traps.

| Segment mode | Authoring meaning |
| --- | --- |
| `linear` | Uniform interpolation and signed secant velocity |
| `hold` | Hold the start value until the next key |
| `ease-in`, `ease-out`, `ease-in-out` | Normalized quadratic in/out and cubic smoothstep respectively |
| `auto` | Existing scalar spline tangents: endpoint secants; average of adjacent slopes at interior keys; optional explicit key velocity; may overshoot |
| `continuous` | Explicit shared signed `velocity` at both endpoint keys (one array per key) |
| `temporal-bezier` | Explicit `outVelocity`, `inVelocity` vectors and `outInfluence`, `inInfluence` percentages (0.1–99.9, inclusive); time inverted by existing bracketed Bézier solver |
| `spatial-bezier` | Spatial cubic in 2D/3D; controls at start + `outOffset` and end + `inOffset`; `timing` is linear or a named ease; speed follows the chain rule |

At a key, the sampled value is always the exact authored value. Internal key velocity defaults to the outgoing segment; use `sample(frame, 'left')` for the incoming slope. At first/last keys only the available segment derivative is returned. Adjacent auto/continuous segments share the knot derivative; other mixed modes need not be continuous. For an actual hold jump, derivatives/speed are undefined: `velocity: null, speed: null, discontinuous: true`. Plot a break, not a fabricated spike or zero speed. An authored key velocity is only legal when adjoining auto/continuous.

Temporal handles use signed velocities per component and influence as a percentage of the segment duration; overshoot and equal-value arcs are allowed. Spatial timing controls progression through the cubic parameter, **not arc length**. Use [advanced motion paths](motion-path.md) for arc-length speed, orientation and integer-frame roving; general path/key editing remains ANIM-03. The v1 graph does not execute expressions, write AEP keys, infer Adobe native tangents or promise native AE interpolation equivalence.

## Original fixture / evidence

For the included path, the four spatial controls are (0,0), (0,100), (100,100), (100,0); linear timing over 10 frames. Independent cubic polynomial predictions:

| Frame | x | y | vx | vy | Speed |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 0 | 0 | 0 | 30 | 30 |
| 2.5 | 15.625 | 56.25 | 11.25 | 15 | 18.75 |
| 5 | 50 | 75 | 15 | 0 | 15 |
| 7.5 | 84.375 | 56.25 | 11.25 | -15 | 18.75 |
| 10 | 100 | 0 | 0 | -30 | 30 |

Run from the repository root after `npm ci` and `npm run build`:

```sh
node --import tsx --test packages/engine/tests/keyframe-graph.test.ts packages/html-runtime/tests/parity.test.ts
```

For explicit non-destructive key insertion, duplication, deletion and retiming see [keyframe editing](keyframe-edit.md).

The tests compare known temporal and spatial cubics, signed velocity, finite differences, named eases, shared/independent derivatives, hold discontinuities, malformed inputs, repeat/out-of-order samples, and the shipped minified HTML bundle in an isolated JS context. These are numeric and packaging tests, not actual rendered footage or native AE desktop validation.
