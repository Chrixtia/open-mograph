import {spring, type SpringConfig} from 'remotion';
import {springPresetConfig, type SpringPresetName} from './math';

export * from './math';

/**
 * Safe Remotion spring wrapper: always clamps negative local frames to 0 so
 * delayed elements never produce negative/NaN overshoots.
 *
 * Default config is the house `ui` preset (~4% overshoot, ζ≈0.72); the old
 * 160/14/0.9 default was ζ≈0.58 ⇒ ~10% overshoot on every UI settle.
 */
export const safeSpring = (
  frame: number,
  delay: number,
  fps: number,
  config: Partial<SpringConfig> = springPresetConfig('ui')
): number => {
  if (frame <= delay) return 0;
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config,
  });
};

/** `safeSpring` with a house preset by intent: `ui` (~4%), `pop` (~12%), `gentle` (~1%). */
export const safeSpringPreset = (
  frame: number,
  delay: number,
  fps: number,
  intent: SpringPresetName = 'ui'
): number => safeSpring(frame, delay, fps, springPresetConfig(intent));
