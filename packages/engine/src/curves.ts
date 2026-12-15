import {spring, type SpringConfig} from 'remotion';

export * from './math';

/**
 * Safe Remotion spring wrapper: always clamps negative local frames to 0 so
 * delayed elements never produce negative/NaN overshoots.
 */
export const safeSpring = (
  frame: number,
  delay: number,
  fps: number,
  config: Partial<SpringConfig> = {damping: 14, stiffness: 160, mass: 0.9}
): number => {
  if (frame <= delay) return 0;
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config,
  });
};
