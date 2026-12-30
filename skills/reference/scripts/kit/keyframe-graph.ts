import {computeSplineTangents, evalTrackWithVelocity} from './math';

/** ANIM-01: renderer-independent, JSON-only graph, in authored frame/property units. */
export type GraphKey = {frame: number; value: number[]; velocity?: number[]};
export type GraphEase = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
export type GraphSegment =
  | {mode: GraphEase | 'hold' | 'auto' | 'continuous'}
  | {mode: 'temporal-bezier'; outVelocity: number[]; inVelocity: number[]; outInfluence: number; inInfluence: number}
  | {mode: 'spatial-bezier'; outOffset: number[]; inOffset: number[]; timing: GraphEase};
export type KeyframeGraph = {version: 1; keys: GraphKey[]; segments: GraphSegment[]};
export type GraphSample = {
  frame: number; value: number[];
  /** Signed component derivatives (units/frame); null at a discontinuous hold jump. */
  velocity: number[] | null;
  /** Absolute scalar speed or Euclidean vector speed (units/frame). */
  speed: number | null;
  discontinuous: boolean;
};
export type GraphSide = 'left' | 'right';

const MAX_KEYS = 4096;
const MAX_FRAME = 2147483647;
const MAX_COMPONENT = 1e9;
const fail = (message: string): never => {throw new RangeError(message);};
const hasOwn = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);

// Snapshot plain JSON data without reading getters or retaining caller-owned arrays.
// Executable Proxy traps are outside this data-validation contract.
function data(obj: object, key: string): unknown {
  const d = Object.getOwnPropertyDescriptor(obj, key);
  if (!d?.enumerable || !('value' in d)) return fail('Expected enumerable data property: ' + key);
  return d.value;
}
function record(input: unknown, required: string[], optional: string[] = []): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return fail('Expected plain graph object');
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) return fail('Expected plain graph object');
  const out: Record<string, unknown> = Object.create(null);
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== 'string' || (!required.includes(k) && !optional.includes(k))) return fail('Unexpected graph field');
    out[k] = data(input, k);
  }
  if (required.some(k => !hasOwn(out, k))) return fail('Missing graph field');
  return out;
}
function dense<T>(input: unknown, min: number, max: number, parse: (v: unknown, i: number) => T): T[] {
  if (!Array.isArray(input) || Object.getPrototypeOf(input) !== Array.prototype)
    return fail('Expected dense graph array');
  const n = Object.getOwnPropertyDescriptor(input, 'length')?.value;
  if (!Number.isSafeInteger(n) || n < min || n > max || Reflect.ownKeys(input).length !== n + 1)
    return fail('Invalid graph array length or properties');
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(parse(data(input, String(i)), i));
  return out;
}
function numeric(v: unknown, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) return fail('Invalid graph number');
  return v;
}
function vector(v: unknown, min: number, max = min): number[] {
  return dense(v, min, max, n => numeric(n, -MAX_COMPONENT, MAX_COMPONENT));
}
function ease(v: unknown): GraphEase {
  if (v === 'linear' || v === 'ease-in' || v === 'ease-out' || v === 'ease-in-out') return v;
  return fail('Unsupported graph timing');
}

/** Validate and detach a version-1 graph. No implicit sorting, coercion or callbacks. */
export function validateKeyframeGraph(input: unknown): KeyframeGraph {
  const g = record(input, ['version', 'keys', 'segments']);
  if (g.version !== 1) return fail('Unsupported keyframe graph version');
  let dimension = 0;
  const keys = dense(g.keys, 1, MAX_KEYS, (item, i): GraphKey => {
    const k = record(item, ['frame', 'value'], ['velocity']);
    const frame = numeric(k.frame, 0, MAX_FRAME);
    if (!Number.isSafeInteger(frame)) return fail('Key frames must be integers');
    const value = i === 0 ? vector(k.value, 1, 3) : vector(k.value, dimension);
    dimension = value.length;
    return hasOwn(k, 'velocity') ? {frame, value, velocity: vector(k.velocity, dimension)} : {frame, value};
  });
  for (let i = 1; i < keys.length; i++) if (keys[i].frame <= keys[i - 1].frame) return fail('Key frames must strictly increase');
  const segments = dense(g.segments, keys.length - 1, keys.length - 1, (item, i): GraphSegment => {
    const s = record(item, ['mode'], ['outVelocity', 'inVelocity', 'outInfluence', 'inInfluence', 'outOffset', 'inOffset', 'timing']);
    switch (s.mode) {
      case 'linear': case 'hold': case 'auto': case 'continuous': case 'ease-in': case 'ease-out': case 'ease-in-out':
        if (Object.keys(s).length !== 1) return fail('Unexpected fields for graph mode');
        if (s.mode === 'continuous' && (!keys[i].velocity || !keys[i + 1].velocity)) return fail('Continuous segments require velocity at both keys');
        return {mode: s.mode};
      case 'temporal-bezier':
        if (Object.keys(s).length !== 5) return fail('Expected four temporal handle fields');
        return {mode: s.mode, outVelocity: vector(s.outVelocity, dimension), inVelocity: vector(s.inVelocity, dimension),
          outInfluence: numeric(s.outInfluence, 0.1, 99.9), inInfluence: numeric(s.inInfluence, 0.1, 99.9)};
      case 'spatial-bezier':
        if (dimension < 2 || Object.keys(s).length !== 4) return fail('Spatial segments require 2D/3D offsets and timing');
        return {mode: s.mode, outOffset: vector(s.outOffset, dimension), inOffset: vector(s.inOffset, dimension), timing: ease(s.timing)};
      default: return fail('Unsupported graph segment mode');
    }
  });
  for (let i = 0; i < keys.length; i++) {
    const usesVelocity = [segments[i - 1]?.mode, segments[i]?.mode].some(mode => mode === 'auto' || mode === 'continuous');
    if (keys[i].velocity && !usesVelocity) return fail('Key velocity requires an adjoining auto or continuous segment');
  }
  return {version: 1, keys, segments};
}

export function graphTiming(mode: GraphEase, u: number): {value: number; velocity: number} {
  switch (mode) {
    case 'linear': return {value: u, velocity: 1};
    case 'ease-in': return {value: u * u, velocity: 2 * u};
    case 'ease-out': return {value: u * (2 - u), velocity: 2 * (1 - u)};
    case 'ease-in-out': return {value: u * u * (3 - 2 * u), velocity: 6 * u * (1 - u)};
  }
}

/** Compile once, scrub/sample in any order. Existing evalTrack semantics stay intact. */
export function compileKeyframeGraph(input: unknown): {sample: (frame: number, side?: GraphSide) => GraphSample} {
  const {keys, segments} = validateKeyframeGraph(input);
  const dimension = keys[0].value.length;
  const last = keys.length - 1;
  const zero = () => Array<number>(dimension).fill(0);
  const tangents = Array.from({length: dimension}, (_, d) => computeSplineTangents(keys.map(k => ({
    frame: k.frame, value: k.value[d], velocity: k.velocity?.[d],
  }))));
  const result = (frame: number, value: number[], velocity: number[] | null): GraphSample => {
    if (value.some(n => !Number.isFinite(n)) || velocity?.some(n => !Number.isFinite(n))) return fail('Non-finite graph result');
    return {frame, value: [...value], velocity, speed: velocity === null ? null : Math.hypot(...velocity), discontinuous: velocity === null};
  };
  return {sample(frame, side = 'right') {
    if (!Number.isFinite(frame) || (side !== 'left' && side !== 'right')) return fail('Invalid graph sample');
    if (last === 0 || frame < keys[0].frame) return result(frame, keys[0].value, zero());
    if (frame > keys[last].frame) return result(frame, keys[last].value, zero());

    // Lower bound: find the first key at or after this frame.
    let lo = 0, hi = last;
    while (lo < hi) {const mid = Math.floor((lo + hi) / 2); if (keys[mid].frame < frame) lo = mid + 1; else hi = mid;}
    const exact = keys[lo].frame === frame;
    if (exact && lo > 0 && segments[lo - 1].mode === 'hold' &&
        keys[lo - 1].value.some((v, d) => v !== keys[lo].value[d]))
      return result(frame, keys[lo].value, null);
    // The default is the outgoing derivative at interior keys, incoming at the final key.
    const i = exact && side === 'right' && lo < last ? lo : Math.max(0, lo - 1);
    const a = keys[i], b = keys[i + 1], s = segments[i];
    const dt = b.frame - a.frame, u = (frame - a.frame) / dt;
    if (s.mode === 'hold') return result(frame, exact ? keys[lo].value : a.value, zero());
    const values: number[] = [], velocities: number[] = [];
    for (let d = 0; d < dimension; d++) {
      const start = a.value[d], end = b.value[d];
      let value: number, velocity: number;
      if (s.mode === 'temporal-bezier') {
        const r = evalTrackWithVelocity(frame, [
          {frame: a.frame, value: start, outVelocity: s.outVelocity[d], outInfluence: s.outInfluence},
          {frame: b.frame, value: end, inVelocity: s.inVelocity[d], inInfluence: s.inInfluence},
        ]);
        value = r.value; velocity = r.velocity;
      } else if (s.mode === 'auto' || s.mode === 'continuous') {
        const r = evalTrackWithVelocity(frame, [
          {frame: a.frame, value: start, velocity: tangents[d][i]},
          {frame: b.frame, value: end, velocity: tangents[d][i + 1]},
        ]);
        value = r.value; velocity = r.velocity;
      } else if (s.mode === 'spatial-bezier') {
        const t = graphTiming(s.timing, u);
        // Hermite is exactly the spatial cubic with relative control offsets.
        const r = evalTrackWithVelocity(t.value, [
          {frame: 0, value: start, velocity: 3 * s.outOffset[d]},
          {frame: 1, value: end, velocity: -3 * s.inOffset[d]},
        ]);
        value = r.value; velocity = r.velocity * t.velocity / dt;
      } else {
        const t = graphTiming(s.mode, u);
        value = start + (end - start) * t.value;
        velocity = (end - start) * t.velocity / dt;
      }
      values.push(value); velocities.push(velocity);
    }
    return result(frame, exact ? keys[lo].value : values, velocities);
  }};
}

/** ANIM-03 operations are applied in order to the current detached v1 graph. */
export type GraphEdit =
  | {op: 'add'; key: GraphKey; segments: GraphSegment[]}
  | {op: 'duplicate'; index: number; frame: number; segments: GraphSegment[]}
  | {op: 'delete'; index: number; segments: GraphSegment[]}
  | {op: 'move'; indices: number[]; frames: number[]}
  | {op: 'offset'; indices: number[]; delta: number}
  | {op: 'snap'; indices: number[]; step: number; origin: number}
  | {op: 'stretch'; numerator: number; denominator: number; origin: number}
  | {op: 'reverse'};

const integer = (value: unknown, min: number, max: number): number => {
  const n = numeric(value, min, max);
  if (!Number.isSafeInteger(n)) return fail('Expected integer edit parameter');
  return n;
};
const keyFrame = (v: unknown) => integer(v, 0, MAX_FRAME);
const scaleVelocity = (v: number[], factor: number) => v.map(n => {
  if (n === 0) return n;
  const result = n * factor;
  if (result === 0) return fail('Scaled velocity underflow');
  return numeric(result,-MAX_COMPONENT,MAX_COMPONENT);
});
const reverseEase = (mode: GraphEase): GraphEase => mode === 'ease-in' ? 'ease-out' : mode === 'ease-out' ? 'ease-in' : mode;

function editIndex(input: unknown, graph: KeyframeGraph): number {
  return integer(input, 0, graph.keys.length - 1);
}
function editIndices(input: unknown, graph: KeyframeGraph): number[] {
  let previous = -1;
  return dense(input, 1, graph.keys.length, v => {
    const i = editIndex(v, graph);
    if (i <= previous) return fail('Edit indices must be distinct and increasing');
    previous = i;
    return i;
  });
}
function insertGraphKey(graph: KeyframeGraph, key: GraphKey, replacements: unknown): void {
  if (graph.keys.length === MAX_KEYS) return fail('Graph key limit reached');
  const frame = keyFrame(key.frame);
  let i = graph.keys.findIndex(k => k.frame >= frame);
  if (i === -1) i = graph.keys.length;
  if (graph.keys[i]?.frame === frame) return fail('Key frame collision');
  const interior = i > 0 && i < graph.keys.length;
  const count = interior ? 2 : 1;
  // The caller must supply both affected segments rather than guessing how to
  // split a cubic or discard a pre-existing handle. Validate against new keys.
  const segments = dense(replacements, count, count, v => v as GraphSegment);
  graph.keys.splice(i, 0, key);
  graph.segments.splice(Math.max(0, i - 1), interior ? 1 : 0, ...segments);
}
function reverseGraph(graph: KeyframeGraph): void {
  // A start-hold with a jump is right-continuous; its time reversal would need
  // an end-hold with a jump at the start, which v1 cannot represent exactly.
  if (graph.segments.some((s, i) => s.mode === 'hold' && graph.keys[i].value.some((v,d) => v !== graph.keys[i+1].value[d])))
    return fail('Cannot exactly reverse a discontinuous hold in graph v1');
  const sum = graph.keys[0].frame + graph.keys[graph.keys.length - 1].frame;
  graph.keys.reverse();
  for (const key of graph.keys) {
    key.frame = sum - key.frame;
    if (key.velocity) key.velocity = scaleVelocity(key.velocity, -1);
  }
  graph.segments = graph.segments.reverse().map(s => {
    switch (s.mode) {
      case 'temporal-bezier': return {mode:s.mode, outVelocity:scaleVelocity(s.inVelocity,-1), inVelocity:scaleVelocity(s.outVelocity,-1), outInfluence:s.inInfluence, inInfluence:s.outInfluence};
      case 'spatial-bezier': return {mode:s.mode, outOffset:s.inOffset, inOffset:s.outOffset, timing:reverseEase(s.timing)};
      case 'ease-in': case 'ease-out': return {mode:reverseEase(s.mode)};
      default: return s;
    }
  });
}

/** Atomic, non-mutating graph edits. A rejected operation returns no partial result.
 * Selections use current zero-based indices; no implicit sorting or overwrites.
 * Add/delete/duplicate require explicit replacements for affected segments.
 */
export function editKeyframeGraph(input: unknown, operations: readonly GraphEdit[]): KeyframeGraph {
  let graph = validateKeyframeGraph(input);
  const ops = dense(operations, 0, 256, v => record(v, ['op'], ['key','segments','index','frame','indices','frames','delta','step','origin','numerator','denominator']));
  for (const raw of ops) {
    switch (raw.op) {
      case 'add': {
        const op = record(raw,['op','key','segments']);
        const key = record(op.key,['frame','value'],['velocity']);
        // The graph validator will detach and validate key values and handles.
        insertGraphKey(graph,key as GraphKey,op.segments);
        break;
      }
      case 'duplicate': {
        const op = record(raw,['op','index','frame','segments']);
        const source = graph.keys[editIndex(op.index,graph)];
        insertGraphKey(graph,{...source,frame:keyFrame(op.frame)},op.segments);
        break;
      }
      case 'delete': {
        const op = record(raw,['op','index','segments']);
        if (graph.keys.length === 1) return fail('Cannot delete the last key');
        const i = editIndex(op.index,graph), interior = i > 0 && i < graph.keys.length - 1;
        const count = interior ? 1 : 0;
        const segments = dense(op.segments,count,count,v => v as GraphSegment);
        graph.keys.splice(i,1);
        graph.segments.splice(Math.max(0,i-1),interior ? 2 : 1,...segments);
        break;
      }
      case 'move': {
        const op = record(raw,['op','indices','frames']);
        const indices = editIndices(op.indices,graph);
        const frames = dense(op.frames,indices.length,indices.length,keyFrame);
        indices.forEach((i,j) => {graph.keys[i].frame = frames[j];});
        break;
      }
      case 'offset': {
        const op = record(raw,['op','indices','delta']);
        const delta = integer(op.delta,-MAX_FRAME,MAX_FRAME);
        for (const i of editIndices(op.indices,graph)) graph.keys[i].frame = keyFrame(graph.keys[i].frame + delta);
        break;
      }
      case 'snap': {
        const op = record(raw,['op','indices','step','origin']);
        const step = integer(op.step,1,MAX_FRAME), origin = keyFrame(op.origin);
        for (const i of editIndices(op.indices,graph)) {
          const d = graph.keys[i].frame - origin;
          // Exact integer remainder; ties choose the later frame, including d<0.
          const q = Math.floor(d/step), remainder = d - q*step;
          graph.keys[i].frame = keyFrame(origin+(q+(2*remainder >= step ? 1 : 0))*step);
        }
        break;
      }
      case 'stretch': {
        const op = record(raw,['op','numerator','denominator','origin']);
        const n = integer(op.numerator,1,MAX_FRAME), d = integer(op.denominator,1,MAX_FRAME), origin = keyFrame(op.origin);
        // Compute the frame transform exactly; reject fractions instead of
        // rounding and destroying ordering or uniform derivative scaling.
        for (const key of graph.keys) {
          const scaled = BigInt(key.frame-origin)*BigInt(n);
          if (scaled % BigInt(d) !== 0n) return fail('Stretch requires exact integer output frames');
          const target = BigInt(origin)+scaled/BigInt(d);
          if (target < 0n || target > BigInt(MAX_FRAME)) return fail('Stretched key frame out of range');
          key.frame = Number(target);
          if (key.velocity) key.velocity = scaleVelocity(key.velocity,d/n);
        }
        graph.segments = graph.segments.map(s => s.mode === 'temporal-bezier' ?
          {...s,outVelocity:scaleVelocity(s.outVelocity,d/n),inVelocity:scaleVelocity(s.inVelocity,d/n)} : s);
        break;
      }
      case 'reverse': record(raw,['op']); reverseGraph(graph); break;
      default: return fail('Unsupported graph edit operation');
    }
    // Also checks ordering, vector dimensions, velocity adjacency and handle
    // bounds. No mutation of caller-owned arrays, even on mid-batch failure.
    graph = validateKeyframeGraph(graph);
  }
  return graph;
}

/** Offset each graph by its input index times step (frames), preserving order,
 * original timing, authored values/handles and independent graph identities. */
export function staggerKeyframeGraphs(input: unknown, step: number): KeyframeGraph[] {
  const delta = integer(step,-MAX_FRAME,MAX_FRAME);
  return dense(input,1,256,(value,i) => {
    const graph = validateKeyframeGraph(value);
    const offset = i*delta;
    if (Math.abs(offset) > MAX_FRAME) return fail('Stagger offset out of range');
    for (const key of graph.keys) key.frame = keyFrame(key.frame+offset);
    return graph;
  });
}
