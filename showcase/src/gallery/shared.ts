import {burstTiming, MorphSequence, type Pose} from '../../../skills/open-mograph/scripts/kit/director';
import board from './storyboard.json';

export const {width, height, fps} = board;
export const scene = board.scenes[0].durationInFrames;
export const period = 3 * scene;
export const range = (n: number) => Array.from({length: n}, (_, i) => i);
export const tau = 2 * Math.PI;
export const sans = 'Inter Variable';

export function pose(frame: number, props: Partial<Pose> = {}): Pose {
  return {
    frame,
    duration: 0,
    x: 0,
    y: 0,
    w: width,
    h: height,
    r: 0,
    angle: 0,
    fill: board.palette.accent,
    state: 'base',
    sound: 'silent',
    ...props,
  };
}

export const burst = (pace: Parameters<typeof burstTiming>[2], peak: Parameters<typeof burstTiming>[3]) =>
  burstTiming(fps, period, pace, peak);

export function progress(f: number, landing: number, timing = burst('regular', 'early')) {
  return MorphSequence([pose(0), pose(landing, {x: 1, ...timing})], f).x;
}

// Every shape change finishes at the next scene boundary, including the loop.
export function stages(f: number) {
  const timing = burst('extended', 'middle');
  const enter = progress(f, scene, timing);
  const next = progress(f, 2 * scene, timing);
  const reset = progress(f, period, timing);
  return {second: enter - next, third: next - reset};
}
