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
