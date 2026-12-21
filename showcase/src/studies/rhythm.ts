import {bars, bpm} from './score.json';

const stepFrames = (60 * 60) / bpm / 4;
export const beatAt = (frame: number) => Math.min(63, Math.max(0, Math.floor(frame / stepFrames)));

// The display, moving pads and synthesized drum voices share this score.
export const strikes = bars
  .flatMap((bar, b) =>
    bar.flatMap((steps, pad) =>
      steps.map((step) => ({
        frame: Math.round((16 * b + step) * stepFrames),
        pad,
      }))
    )
  )
  .sort((a, b) => a.frame - b.frame);
