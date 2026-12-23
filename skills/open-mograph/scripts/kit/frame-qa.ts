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

function object(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v) &&
    (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
}
function shape(v: unknown, keys: readonly string[]): v is Record<string, unknown> {
  return object(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
}
function readSet(input: unknown): QaFrameSet {
  if (!shape(input, ['version','width','height','durationInFrames','sampleCount','source','frames']) || input.version !== 1)
    throw Error('Expected version 1 QA frame set');
  const {width, height, durationInFrames, sampleCount, source, frames} = input;
  if (!boundedInt(width, 1, 2048) || !boundedInt(height, 1, 2048) ||
      !boundedInt(durationInFrames, 1, 2147483647) || !boundedInt(sampleCount, 1, 256) ||
      width * height * sampleCount > 1000000)
    throw Error('Invalid QA dimensions, duration, sample count or total pixel budget');
  if (typeof source !== 'string' || !source.trim() || source.length > 512) throw Error('Missing or invalid frame provenance');
  const plan = qaFramePlan(durationInFrames, sampleCount);
  if (!Array.isArray(frames) || frames.length !== plan.length) throw Error('Frame count differs from plan');
  for (let i = 0; i < plan.length; i++) {
    const f: unknown = frames[i];
    if (!shape(f, ['frame','numeric','rgb']) || f.frame !== plan[i]) throw Error('Unexpected or out-of-order frame at index ' + i);
    if (!object(f.numeric) || Object.keys(f.numeric).length < 1 || Object.keys(f.numeric).length > 256)
      throw Error('Expected 1–256 numeric samples for frame ' + f.frame);
    for (const [name, value] of Object.entries(f.numeric)) {
      if (!name.trim() || name.length > 512 || typeof value !== 'number' || !Number.isFinite(value))
        throw Error('Invalid numeric sample for frame ' + f.frame);
    }
    if (!Array.isArray(f.rgb) || f.rgb.length !== width * height * 3) throw Error('Invalid RGB length at frame ' + f.frame);
    for (let p = 0; p < f.rgb.length; p++) if (!boundedInt(f.rgb[p], 0, 255))
      throw Error('Invalid RGB byte at frame ' + f.frame);
  }
  return input as QaFrameSet;
}
function readTolerances(input: unknown): QaFrameTolerances {
  if (!shape(input, ['numericAbsolute','numericRelative','maxChannelDelta','weightedRgbRmse','changedPixelFraction']))
    throw Error('Expected all five explicit QA tolerances');
  for (const [k, n] of Object.entries(input)) {
    const max = k === 'numericRelative' || k === 'changedPixelFraction' ? 1 :
      k === 'maxChannelDelta' || k === 'weightedRgbRmse' ? 255 : Number.MAX_VALUE;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > max) throw Error('Invalid tolerance: ' + k);
  }
  return input as QaFrameTolerances;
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
    return {valid: false, passed: false, errors: [(error as Error).message]};
  }
}
