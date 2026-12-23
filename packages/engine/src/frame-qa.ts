/** Bounded, renderer-independent comparison of aligned opaque sRGB QA frames. */
export type QaFrame = {frame: number; numeric: Record<string, number>; rgb: number[]};
export type QaFrameSet = {
  version: 1; width: number; height: number; durationInFrames: number; sampleCount: number;
  /** Claimed provenance, not proof that a renderer ran. */
  source: string; frames: QaFrame[];
};
export type QaFrameTolerances = {
  numericAbsolute: number; numericRelative: number;
  maxChannelDelta: number; weightedRgbRmse: number; changedPixelFraction: number;
};
type FrameResult = {
  frame: number; passed: boolean; numericFailures: string[];
  maxChannelDelta: number; weightedRgbRmse: number; changedPixelFraction: number;
  failures: string[];
};
export type QaFrameReport =
  | {valid: false; passed: false; errors: string[]}
  | {valid: true; passed: boolean; evidence: 'aligned-frame-comparison-only';
    referenceSource: string; candidateSource: string; frames: FrameResult[]; errors: []};

function boundedInt(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}

/** Sample displayed frame indices deterministically, including both ends when count > 1. */
export function qaFramePlan(durationInFrames: number, count: number): number[] {
  if (!boundedInt(durationInFrames, 1, 2147483647) || !boundedInt(count, 1, Math.min(256, durationInFrames)))
    throw new RangeError('Expected positive duration and 1–256 unique samples within it');
  if (count === 1) return [0];
  return Array.from({length: count}, (_, i) => Math.floor(i * (durationInFrames - 1) / (count - 1)));
}

// Read only enumerable own data descriptors. Never invoke getters or reuse caller
// objects after validation. This is a JSON-data contract, not a sandbox for proxies.
function dataValue(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor?.enumerable || !('value' in descriptor)) throw Error('Expected an enumerable JSON data property');
  return descriptor.value;
}

function record(value: unknown, min: number, max: number, required?: readonly string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw Error('Expected a plain JSON object');
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw Error('Expected a plain JSON object');
  const keys = Reflect.ownKeys(value);
  if (keys.length < min || keys.length > max) throw Error('Unexpected JSON object property count');
  const result: Record<string, unknown> = Object.create(null);
  for (const key of keys) {
    if (typeof key !== 'string' || (required && !required.includes(key))) throw Error('Unexpected JSON object property');
    result[key] = dataValue(value, key);
  }
  if (required && required.some(key => !Object.hasOwn(result, key))) throw Error('Missing required JSON object property');
  return result;
}

function fixedRecord(value: unknown, keys: readonly string[]): Record<string, unknown> {
  return record(value, keys.length, keys.length, keys);
}

function arraySnapshot<T>(value: unknown, length: number, parse: (item: unknown, i: number) => T): T[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      Object.getOwnPropertyDescriptor(value, 'length')?.value !== length ||
      Reflect.ownKeys(value).length !== length + 1)
    throw Error('Expected a dense JSON array of the required length');
  const result: T[] = [];
  for (let i = 0; i < length; i++) result.push(parse(dataValue(value, String(i)), i));
  return result;
}

function readSet(input: unknown): QaFrameSet {
  const {version, width, height, durationInFrames, sampleCount, source, frames} =
    fixedRecord(input, ['version','width','height','durationInFrames','sampleCount','source','frames']);
  if (version !== 1) throw Error('Expected version 1 QA frame set');
  if (!boundedInt(width, 1, 2048) || !boundedInt(height, 1, 2048) ||
      !boundedInt(durationInFrames, 1, 2147483647) || !boundedInt(sampleCount, 1, 256) ||
      width * height * sampleCount > 1000000)
    throw Error('Invalid QA dimensions, duration, sample count or total pixel budget');
  if (typeof source !== 'string' || !source.trim() || source.length > 512) throw Error('Missing or invalid frame provenance');
  const plan = qaFramePlan(durationInFrames, sampleCount);
  const snapshot = arraySnapshot(frames, plan.length, (item, i): QaFrame => {
    const f = fixedRecord(item, ['frame','numeric','rgb']);
    if (f.frame !== plan[i]) throw Error('Unexpected or out-of-order frame at index ' + i);
    const numeric: Record<string, number> = Object.create(null);
    for (const [name, value] of Object.entries(record(f.numeric, 1, 256))) {
      if (!name.trim() || name.length > 512 || typeof value !== 'number' || !Number.isFinite(value))
        throw Error('Invalid numeric sample for frame ' + f.frame);
      numeric[name] = value;
    }
    const rgb = arraySnapshot(f.rgb, width * height * 3, value => {
      if (!boundedInt(value, 0, 255)) throw Error('Invalid RGB byte at frame ' + f.frame);
      return value;
    });
    return {frame: plan[i], numeric, rgb};
  });
  return {version, width, height, durationInFrames, sampleCount, source, frames: snapshot};
}

function readTolerances(input: unknown): QaFrameTolerances {
  const values = fixedRecord(input, ['numericAbsolute','numericRelative','maxChannelDelta','weightedRgbRmse','changedPixelFraction']);
  for (const [k, n] of Object.entries(values)) {
    const max = k === 'numericRelative' || k === 'changedPixelFraction' ? 1 :
      k === 'maxChannelDelta' || k === 'weightedRgbRmse' ? 255 : Number.MAX_VALUE;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > max) throw Error('Invalid tolerance: ' + k);
  }
  return values as QaFrameTolerances;
}

/** Compare a same-size aligned, opaque 8-bit RGB frame pair. This is not a color-managed renderer. */
function comparePixels(expected: number[], actual: number[]) {
  let maxChannelDelta = 0, changedPixels = 0, sum = 0;
  for (let i = 0; i < expected.length; i += 3) {
    const r = Math.abs(expected[i] - actual[i]);
    const g = Math.abs(expected[i+1] - actual[i+1]);
    const b = Math.abs(expected[i+2] - actual[i+2]);
    const max = Math.max(r,g,b);
    maxChannelDelta = Math.max(maxChannelDelta,max);
    if (max > 0) changedPixels++;
    // Rec.709 component weights on code values: a bounded perceptual proxy, not Delta E or SSIM.
    // Integer weights keep the bounded sum exactly representable, including the all-max case.
    sum += 2126*r*r + 7152*g*g + 722*b*b;
  }
  const pixels = expected.length / 3;
  return {maxChannelDelta, weightedRgbRmse: Math.sqrt(sum / (pixels * 10000)), changedPixelFraction: changedPixels / pixels};
}

/** No resampling, interpolation, alignment, file access, or reference updates. */
export function compareQaFrames(reference: unknown, candidate: unknown, tolerances: unknown): QaFrameReport {
  try {
    const a = readSet(reference), b = readSet(candidate), t = readTolerances(tolerances);
    if (a.width !== b.width || a.height !== b.height || a.durationInFrames !== b.durationInFrames || a.sampleCount !== b.sampleCount)
      throw Error('Frame sets must share dimensions, duration and sample plan');
    const frames = a.frames.map((expected, i): FrameResult => {
      const actual = b.frames[i], names = Object.keys(expected.numeric).sort();
      if (names.length !== Object.keys(actual.numeric).length || names.some(n => !Object.hasOwn(actual.numeric,n)))
        throw Error('Numeric sample IDs differ at frame ' + expected.frame);
      const numericFailures = names.filter(n => {
        const x = expected.numeric[n], y = actual.numeric[n];
        const magnitude = Math.max(Math.abs(x),Math.abs(y));
        const delta = Math.abs(x-y), limit = t.numericAbsolute+t.numericRelative*magnitude;
        // Use unscaled subtraction for finite comparisons (including adjacent floats).
        if (Number.isFinite(delta) && Number.isFinite(limit)) return delta > limit;
        const scale = Math.max(1,magnitude);
        return Math.abs(x/scale-y/scale) > t.numericAbsolute/scale+t.numericRelative*(magnitude/scale);
      });
      const pixels = comparePixels(expected.rgb, actual.rgb);
      const failures = [...numericFailures.map(n => 'numeric: ' + n)];
      for (const metric of ['maxChannelDelta','weightedRgbRmse','changedPixelFraction'] as const)
        if (pixels[metric] > t[metric]) failures.push(metric);
      return {frame: expected.frame, passed: failures.length === 0, numericFailures, ...pixels, failures};
    });
    return {valid: true, passed: frames.every(f => f.passed), evidence: 'aligned-frame-comparison-only',
      referenceSource: a.source, candidateSource: b.source, frames, errors: []};
  } catch (error) {
    return {valid: false, passed: false, errors: [error instanceof Error ? error.message : 'Invalid QA input']};
  }
}
