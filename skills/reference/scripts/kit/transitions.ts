import {AE_EASE, clamp01, type MorphBoxKeyframe} from './math';
import type {Vec2} from './camera3d';

type Bounds = Pick<MorphBoxKeyframe, 'x' | 'y' | 'width' | 'height'>;

/** Center-based, unrotated slices. Animate weights for reflow or use as morph endpoints. */
export const partitionMorphBox = (
  box: Bounds,
  weights: readonly number[],
  axis: 'x' | 'y' = 'x',
  gap = 0
): Bounds[] => {
  const size = axis === 'x' ? 'width' : 'height';
  const span = box[size] - gap * (weights.length - 1);
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (!weights.length || !Number.isFinite(total) || weights.some(w => w <= 0) ||
      gap < 0 || !Number.isFinite(span) || span <= 0) {
    throw new RangeError('Use positive weights and leave space for slices after gaps');
  }

  let cursor = box[axis] - box[size] / 2;
  return weights.map(weight => {
    const length = span * (weight / total);
    const center = cursor + length / 2;
    cursor += length + gap;
    return axis === 'x'
      ? {x: center, y: box.y, width: length, height: box.height}
      : {x: box.x, y: center, width: box.width, height: length};
  });
};

/** Linear time in [0,1]. Swap at the edge and compensate the incoming face by half a turn. */
export const evalEdgeOnBridge = (progress: number, direction: 1 | -1 = 1) => {
  const t = clamp01(progress);
  const incoming = t >= 0.5;
  const angle = t === 0.5 ? 90 : 180 * AE_EASE.aeFlowSym(t);
  return {incoming, angleDeg: direction * (incoming ? angle - 180 : angle)};
};

/** CSS clip path in local top-left coordinates. At full progress the farthest corner is covered. */
export const radialIrisClipPath = (
  {width, height}: Pick<Bounds, 'width' | 'height'>,
  {x, y}: Vec2,
  progress: number
): string => {
  const radius = Math.hypot(
    Math.max(Math.abs(x), Math.abs(width - x)),
    Math.max(Math.abs(y), Math.abs(height - y))
  );
  return `circle(${radius * clamp01(progress)}px at ${x}px ${y}px)`;
};
