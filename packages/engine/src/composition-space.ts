/** Renderer-independent v1 composition time, coordinate and color conventions. */
export type FrameRate = {fps: number; timebase?: {numerator: number; denominator: number}};
export type CompositionCanvas = {width: number; height: number; pixelAspectRatio?: number};
export type FrameRounding = 'exact' | 'floor' | 'ceil' | 'nearest';
export type Point2 = readonly [number, number];
export type Point3 = readonly [number, number, number];
export type Rgba = readonly [number, number, number, number];

function finite(value: number, name: string): number {
  if (!Number.isFinite(value)) throw new RangeError(name + ' must be finite');
  return value === 0 ? 0 : value;
}
function positive(value: number, name: string): number {
  if (finite(value, name) <= 0) throw new RangeError(name + ' must be positive');
  return value;
}
function integer(value: number, max: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) throw new RangeError(name + ' must be a positive bounded integer');
  return value;
}
function tuple(value: readonly number[], length: number, name: string): void {
  if (!Array.isArray(value) || value.length !== length) throw new RangeError(name + ' has an invalid dimension');
  for (let i = 0; i < length; i++) finite(value[i], name);
}

/** Rational frame rate is optional; when supplied it must agree with fps, not approximate it. */
export function compositionFps(clock: FrameRate): number {
  const fps = positive(clock.fps, 'fps');
  if (fps > 1000) throw new RangeError('fps exceeds 1000');
  if (clock.timebase !== undefined) {
    const n = integer(clock.timebase.numerator, 2147483647, 'timebase numerator');
    const d = integer(clock.timebase.denominator, 2147483647, 'timebase denominator');
    if (n / d !== fps) throw new RangeError('fps must equal timebase numerator / denominator');
  }
  return fps;
}

/** Zero-based frames, fractional/negative values allowed. Never quantizes or clamps. */
export function framesToSeconds(frame: number, clock: FrameRate): number {
  return finite(finite(frame, 'frame') / compositionFps(clock), 'seconds');
}

export function secondsToFrames(seconds: number, clock: FrameRate, rounding: FrameRounding = 'exact'): number {
  const fps = compositionFps(clock);
  let frame = finite(finite(seconds, 'seconds') * fps, 'frame');
  if (rounding === 'exact') return frame;
  // Recover exact integer boundaries produced by framesToSeconds despite IEEE rounding.
  // Do not snap distinct authored subframe times merely because they are close.
  const nearest = Math.round(frame);
  const boundary = nearest / fps;
  if (seconds === boundary) frame = nearest;
  // Multiplication can also round a distinct subframe to an exact integer.
  // Compare against its representable boundary before integer quantization.
  if (Number.isSafeInteger(nearest) && frame === nearest) {
    if (rounding === 'floor' && seconds < boundary) return nearest - 1;
    if (rounding === 'ceil' && seconds > boundary) return nearest + 1;
  }
  if (rounding === 'floor') return finite(Math.floor(frame), 'frame');
  if (rounding === 'ceil') return finite(Math.ceil(frame), 'frame');
  if (rounding === 'nearest') return finite(Math.round(frame), 'frame');
  throw new RangeError('Unknown frame rounding mode');
}

/** Change clocks preserving elapsed time, not the source frame index. */
export function convertCompositionFrame(frame: number, from: FrameRate, to: FrameRate, rounding: FrameRounding = 'exact'): number {
  return secondsToFrames(framesToSeconds(frame, from), to, rounding);
}

/** Duration is a count; last displayed frame is count - 1. */
export function compositionDurationSeconds(clock: FrameRate & {durationInFrames: number}): number {
  return framesToSeconds(integer(clock.durationInFrames, 2147483647, 'durationInFrames'), clock);
}

/** Layer in/out interval is half-open, including fractional times. No comp clipping. */
export function isLayerActiveAtFrame(frame: number, layer: {inFrame: number; outFrame: number; enabled?: boolean}): boolean {
  finite(frame, 'frame');
  finite(layer.inFrame, 'inFrame'); finite(layer.outFrame, 'outFrame');
  if (layer.outFrame <= layer.inFrame) throw new RangeError('outFrame must exceed inFrame');
  return layer.enabled !== false && frame >= layer.inFrame && frame < layer.outFrame;
}

/** Unstretched source clock: source frame zero occurs at startFrame (default 0), NOT inFrame. */
export function compositionToSourceFrame(frame: number, startFrame: number, containing: FrameRate, source: FrameRate): number {
  return convertCompositionFrame(finite(frame, 'frame') - finite(startFrame, 'startFrame'), containing, source);
}

function canvasSize(canvas: CompositionCanvas): [number, number, number] {
  const w = integer(canvas.width, 65536, 'width'), h = integer(canvas.height, 65536, 'height');
  const par = positive(canvas.pixelAspectRatio ?? 1, 'pixelAspectRatio');
  if (par < 0.001 || par > 1000) throw new RangeError('pixelAspectRatio must be within [0.001, 1000]');
  return [w, h, par];
}

/** Sample grid to physical square-pixel display extent. No rounding/resampling. */
export function compositionDisplaySize(canvas: CompositionCanvas): Point2 {
  const [w, h, par] = canvasSize(canvas);
  return [w * par, h];
}

/** Normalization uses sample-grid edge coordinates, not centers or display size. */
export function compositionPointToNormalized(point: Point2, canvas: CompositionCanvas): Point2 {
  tuple(point, 2, 'point');
  const [w, h] = canvasSize(canvas);
  return [point[0] / w, point[1] / h];
}
export function normalizedToCompositionPoint(point: Point2, canvas: CompositionCanvas): Point2 {
  tuple(point, 2, 'point');
  const [w, h] = canvasSize(canvas);
  return [finite(point[0] * w, 'x'), finite(point[1] * h, 'y')];
}

/** Single local 2D transform; anchor/position in pixels, scale %, clockwise degrees. No hierarchy. */
export function transformCompositionPoint2D(point: Point2, transform: {
  anchor: Point2; position: Point2; scale: Point2; rotation: number;
}): Point2 {
  tuple(point, 2, 'point'); tuple(transform.anchor, 2, 'anchor');
  tuple(transform.position, 2, 'position'); tuple(transform.scale, 2, 'scale');
  const x = (point[0] - transform.anchor[0]) * (transform.scale[0] / 100);
  const y = (point[1] - transform.anchor[1]) * (transform.scale[1] / 100);
  const radians = (finite(transform.rotation, 'rotation') % 360) * Math.PI / 180;
  const c = Math.cos(radians), s = Math.sin(radians);
  return [finite(transform.position[0] + c*x - s*y, 'x'), finite(transform.position[1] + s*x + c*y, 'y')];
}

/** Top-left composition x-right/y-down/z-away to centered right-handed x-right/y-up/z-toward. */
export function compositionToCentered3D(point: Point3, canvas: CompositionCanvas, pixelsPerUnit = 100): Point3 {
  tuple(point, 3, 'point');
  const [w, h, par] = canvasSize(canvas); const ppu = positive(pixelsPerUnit, 'pixelsPerUnit');
  return [finite((point[0] - w / 2) * par / ppu, 'x'), finite((h / 2 - point[1]) / ppu, 'y'), finite(-point[2] / ppu, 'z')];
}
export function centered3DToComposition(point: Point3, canvas: CompositionCanvas, pixelsPerUnit = 100): Point3 {
  tuple(point, 3, 'point');
  const [w, h, par] = canvasSize(canvas); const ppu = positive(pixelsPerUnit, 'pixelsPerUnit');
  return [finite(point[0] * ppu / par + w / 2, 'x'), finite(h / 2 - point[1] * ppu, 'y'), finite(-point[2] * ppu, 'z')];
}

const linear = (v: number) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const srgb = (v: number) => v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
function unitRgba(value: Rgba): void {
  tuple(value, 4, 'RGBA');
  if (value.some(v => v < 0 || v > 1)) throw new RangeError('RGBA must be normalized SDR [0,1]');
}
/** Authored straight sRGB normalized RGBA to linear associated RGBA for compositing. */
export function compositionColorToLinear(color: Rgba): Rgba {
  unitRgba(color);
  const a = color[3];
  return [linear(color[0]) * a, linear(color[1]) * a, linear(color[2]) * a, a];
}
/** Strict SDR boundary: refuse HDR or impossible associated colors instead of silently clipping. */
export function linearToCompositionColor(color: Rgba): Rgba {
  unitRgba(color);
  const a = color[3];
  if (color.slice(0, 3).some(v => v > a)) throw new RangeError('Expected premultiplied SDR channels <= alpha');
  if (a === 0) return [0, 0, 0, 0];
  // Bound tiny floating-point overshoot at the exact white endpoint only.
  const channel = (v: number) => v === a ? 1 : srgb(v / a);
  return [channel(color[0]), channel(color[1]), channel(color[2]), a];
}
