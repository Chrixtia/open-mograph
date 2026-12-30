/**
 * Small CPU compositing primitives for decoded stills and video frames.
 * Byte RGBA is straight sRGB. Float RGBA is premultiplied, linear sRGB.
 * All operations return new buffers so a plate can feed multiple passes.
 */
import {clamp01} from './math';

type Bytes = Uint8ClampedArray | Uint8Array;
type RGB8 = readonly [number, number, number] | Bytes;

const linear = Float32Array.from({length: 256}, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const srgb = (v: number) =>
  255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

const checkSize = (n: number, other = n) => {
  if (n % 4 !== 0 || n !== other) throw new RangeError('Expected matching RGBA buffers.');
};

const rgb = (color: RGB8) => {
  if (color.length !== 3 || !color.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)) {
    throw new RangeError('Expected three sRGB bytes.');
  }
  // TypedArray.map would quantize the linear samples back to integers.
  return [linear[color[0]], linear[color[1]], linear[color[2]]];
};

export function decodeRgba(bytes: Bytes): Float32Array {
  checkSize(bytes.length);
  const out = new Float32Array(bytes.length);
  for (let i = 0; i < out.length; i += 4) {
    const a = bytes[i + 3] / 255;
    for (let c = 0; c < 3; c++) out[i + c] = linear[bytes[i + c]] * a;
    out[i + 3] = a;
  }
  return out;
}

/** SDR display boundary only. Composite emission over its background before encoding. */
export function encodeRgba(frame: Float32Array): Uint8ClampedArray {
  checkSize(frame.length);
  const out = new Uint8ClampedArray(frame.length);
  for (let i = 0; i < out.length; i += 4) {
    const a = frame[i + 3];
    out[i + 3] = a * 255;
    if (out[i + 3] === 0) continue;
    for (let c = 0; c < 3; c++) out[i + c] = srgb(clamp01(frame[i + c] / a));
  }
  return out;
}

/** Porter–Duff source over. Retains over-range highlights and translucent backplates. */
export function overLinear(front: Float32Array, back: Float32Array): Float32Array {
  checkSize(front.length, back.length);
  const out = new Float32Array(front.length);
  for (let i = 0; i < out.length; i += 4) {
    const t = 1 - front[i + 3];
    for (let c = 0; c < 4; c++) out[i + c] = front[i + c] + back[i + c] * t;
  }
  return out;
}

export type ScreenKey = {
  /** Representative screen sample in straight sRGB bytes, with one dominant primary. */
  screen: RGB8;
  /** Optional aligned, opaque, straight sRGB RGBA shot of the empty screen. */
  cleanPlate?: Bytes;
  /** Estimate the subject's key channel between its weaker (0) and stronger (1) other channels. */
  balance?: number;
  /** Soft matte range. 0 <= black < white <= 1. */
  black?: number;
  white?: number;
  /** Fraction of sampled screen contamination to remove. Does not change alpha. */
  despill?: number;
  /** One byte per pixel. Protect foreground or remove rigging. Outside wins. */
  inside?: Bytes;
  outside?: Bytes;
};

/**
 * Color-difference estimate for fairly uniform screens. Assumes the subject's
 * key channel can be estimated from its other two channels. Protect similar
 * hues with inside, or use a separate matte for such shots.
 */
export function keyScreen(bytes: Bytes, options: ScreenKey): Float32Array {
  checkSize(bytes.length);
  const {black = 0, white = 1, balance = 1, despill = 1, inside, outside, cleanPlate} = options;
  if (!(0 <= black && black < white && white <= 1 && 0 <= despill && despill <= 1)) {
    throw new RangeError('Expected 0 <= black < white <= 1 and despill in [0,1].');
  }
  if (!(0 <= balance && balance <= 1)) throw new RangeError('Expected balance in [0,1].');
  for (const mask of [inside, outside]) {
    if (mask && mask.length !== bytes.length / 4) throw new RangeError('Expected one mask byte per pixel.');
  }
  if (cleanPlate) checkSize(bytes.length, cleanPlate.length);
  const screen = rgb(options.screen);
  const k = screen.indexOf(Math.max(...screen));
  const x = (k + 1) % 3, y = (k + 2) % 3;
  const estimate = (u: number, v: number) => balance * Math.max(u, v) + (1 - balance) * Math.min(u, v);
  let strength = screen[k] - estimate(screen[x], screen[y]);
  if (screen[k] <= Math.max(screen[x], screen[y])) throw new RangeError('Sample a screen with one dominant primary.');

  const out = new Float32Array(bytes.length);
  for (let i = 0, p = 0; i < out.length; i += 4, p++) {
    if (cleanPlate) {
      for (let c = 0; c < 3; c++) screen[c] = linear[cleanPlate[i + c]];
      if (cleanPlate[i + 3] !== 255 || screen[k] <= Math.max(screen[x], screen[y])) {
        throw new RangeError('Clean plate must be opaque and share the sampled primary at every pixel.');
      }
      strength = screen[k] - estimate(screen[x], screen[y]);
    }
    const u = linear[bytes[i + x]], v = linear[bytes[i + y]];
    const excess = linear[bytes[i + k]] - estimate(u, v);
    // Lower bound from C = aF + (1-a)S with F <= 1 for an SDR plate.
    // Particularly useful for bright colored detail when reducing balance.
    const raw = Math.max(1 - excess / strength,
      (u - screen[x]) / (1 - screen[x]), (v - screen[y]) / (1 - screen[y]));
    const a = clamp01((raw - black) / (white - black));
    const hold = inside ? inside[p] / 255 : 0;
    const coverage = (bytes[i + 3] / 255) * (outside ? 1 - outside[p] / 255 : 1);
    // Reconstruct premultiplied foreground C - (1-a)S. Mix the untouched
    // hold-out in premultiplied space so it also restores genuine screen hues.
    const restored = a + (1 - a) * hold;
    const remove = (1 - hold) * despill;
    for (let c = 0; c < 3; c++) {
      const v = linear[bytes[i + c]];
      const clean = Math.max(0, Math.min(a, v - (1 - a) * screen[c]));
      out[i + c] = (v * restored + remove * (clean - v * a)) * coverage;
    }
    out[i + 3] = restored * coverage;
  }
  return out;
}

/** Track matte. 'luma' uses linear Rec.709 luminance weighted by matte coverage. */
export function trackMatte(
  frame: Float32Array,
  matte: Float32Array,
  channel: 'alpha' | 'luma' = 'alpha',
  invert = false
): Float32Array {
  checkSize(frame.length, matte.length);
  if (channel !== 'alpha' && channel !== 'luma') throw new RangeError('Expected alpha or luma.');
  const out = new Float32Array(frame.length);
  for (let i = 0; i < frame.length; i += 4) {
    const m = clamp01(channel === 'alpha' ? matte[i + 3]
      : 0.2126 * matte[i] + 0.7152 * matte[i + 1] + 0.0722 * matte[i + 2]);
    for (let c = 0; c < 4; c++) out[i + c] = frame[i + c] * (invert ? 1 - m : m);
  }
  return out;
}

/** Homogeneous aerial perspective. Pass distance in scene units, density in inverse units. */
export function depthFog(
  frame: Float32Array,
  distance: number | Float32Array,
  density: number,
  color: RGB8
): Float32Array {
  checkSize(frame.length);
  if (!Number.isFinite(density) || density < 0) throw new RangeError('Expected finite non-negative density.');
  if (typeof distance !== 'number' && distance.length !== frame.length / 4) {
    throw new RangeError('Expected one distance per pixel.');
  }
  const fog = rgb(color);
  const transmission = (d: number) => {
    if (!Number.isFinite(d) || d < 0) throw new RangeError('Expected finite non-negative distance.');
    return Math.exp(-density * d);
  };
  const uniform = typeof distance === 'number' ? transmission(distance) : 1;
  const out = new Float32Array(frame.length);
  for (let i = 0; i < frame.length; i += 4) {
    const t = typeof distance === 'number' ? uniform : transmission(distance[i / 4]);
    const a = frame[i + 3];
    for (let c = 0; c < 3; c++) out[i + c] = t * frame[i + c] + (1 - t) * a * fog[c];
    out[i + 3] = a;
  }
  return out;
}
