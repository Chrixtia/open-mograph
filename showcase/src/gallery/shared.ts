import {AE_EASE, clamp01, lerp} from '../../../skills/open-mograph/scripts/kit/math';
export {AE_EASE, clamp01, lerp, evalMorphBox} from '../../../skills/open-mograph/scripts/kit/math';
export {evalEdgeOnBridge, partitionMorphBox} from '../../../skills/open-mograph/scripts/kit/transitions';
export {evalLockedOpticalZoom} from '../../../skills/open-mograph/scripts/kit/camera3d';
export const range = (n: number) => Array.from({length: n}, (_, i) => i);
export const ease = (f: number, a: number, b: number) => AE_EASE.aeFlowSym(clamp01((f - a) / (b - a)));
export const detent = (f: number, a: number, b: number) => {
  const t = clamp01((f - a) / (b - a));
  return t < 0.72 ? 1.04 * ease(t, 0, 0.72) : lerp(1.04, 1, ease(t, 0.72, 1));
};
export const sans = 'Inter Variable',
  mono = 'JetBrains Mono Variable',
  serif = 'Instrument Serif';
export const tau = 2 * Math.PI;
