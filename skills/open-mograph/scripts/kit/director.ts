import type {StoryboardDoc} from './storyboard';
import type {SfxCue} from './sfx';

export const contacts = ['pop', 'snap', 'glass', 'tick', 'impact', 'chime', 'ui_tap', 'silent'] as const;
export const transitions = ['morph', 'optical', 'iris', 'split', 'wipe'] as const;
export type Transition = (typeof transitions)[number];

export type Pose = {
  /** Incoming move. Omit for the original linear-size morph. */
  transition?: Transition;
  /** Fraction of travel time at maximum progress velocity. */
  peakAt?: number;
  /** Align the main accent and beat retiming to the landing or the speed peak. */
  syncPoint?: 'landing' | 'peak';
  frame: number;
  duration: number;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  angle: number;
  fill: string;
  state: string;
  sound: (typeof contacts)[number];
};
export type MotionPlan = {
  profile: 'premium-morph';
  sharedElement: string;
  finish: 'clean' | 'expressive' | 'cinematic';
  sound: 'tactile' | 'accents' | 'off';
  keys: Pose[];
};
export function motionErrors(plan: MotionPlan, frames: number) {
  const errors: string[] = [];
  if (
    !plan ||
    plan.profile !== 'premium-morph' ||
    typeof plan.sharedElement !== 'string' ||
    !plan.sharedElement.trim() ||
    !['clean', 'expressive', 'cinematic'].includes(plan.finish) ||
    !['tactile', 'accents', 'off'].includes(plan.sound) ||
    !Array.isArray(plan.keys) ||
    plan.keys.length < 2
  )
    return ['Invalid premium-morph profile, sharedElement, finish, sound or keys'];
  let last = -1;
  for (const k of plan.keys) {
    if (
      !k ||
      !Number.isInteger(k.frame) ||
      !Number.isInteger(k.duration) ||
      k.frame >= frames ||
      (last === -1 ? k.frame !== 0 || k.duration !== 0 : k.duration <= 0 || k.frame - k.duration < last) ||
      ![k.x, k.y, k.w, k.h, k.angle, k.r].every(Number.isFinite) ||
      k.w <= 0 ||
      k.h <= 0 ||
      k.r < 0 ||
      typeof k.state !== 'string' ||
      !k.state.trim() ||
      !/^#[0-9a-f]{6}$/i.test(k.fill) ||
      (k.transition !== undefined && !transitions.includes(k.transition)) ||
      (k.peakAt !== undefined && (!Number.isFinite(k.peakAt) || k.peakAt <= 0 || k.peakAt >= 1)) ||
      (k.syncPoint !== undefined && !['landing', 'peak'].includes(k.syncPoint)) ||
      !contacts.includes(k.sound)
    ) {
      errors.push('Invalid or overlapping morph key at frame ' + k?.frame);
      break;
    }
    last = k.frame;
  }
  return errors;
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Integrate a triangular speed profile. Both sides meet at velocity 2,
// and both ends come to rest. Existing boards keep their original curve.
function travel(key: Pose, u: number) {
  const peak = key.peakAt ?? (key.syncPoint === 'peak' ? 0.5 : undefined);
  if (peak === undefined) {
    const v = u + 0.45 * u * (1 - u);
    const t = v * v * (3 - 2 * v);
    return {t, speed: Math.sin(Math.PI * t)};
  }
  return u <= peak
    ? {t: u * u / peak, speed: u / peak}
    : {t: 1 - (1 - u) ** 2 / (1 - peak), speed: (1 - u) / (1 - peak)};
}

/** Rounded motion-burst quartiles from the short-form video study.
 * Pick duration and peak independently. Never extend beyond the previous landing.
 */
export function burstTiming(
  fps: number,
  availableFrames: number,
  pace: 'quick' | 'regular' | 'extended' = 'regular',
  peak: 'early' | 'middle' | 'late' = 'middle',
) {
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isInteger(availableFrames) || availableFrames < 1)
    throw Error('Expected positive fps and a whole number of available frames');
  const seconds = {quick: 0.267, regular: 0.375, extended: 0.575}[pace];
  const peakAt = {early: 0.417, middle: 0.5, late: 0.563}[peak];
  return {duration: Math.min(availableFrames, Math.max(1, Math.round(seconds * fps))), peakAt};
}

function peakFrame(key: Pose) {
  return key.frame - key.duration + Math.round(key.duration * (key.peakAt ?? 0.5));
}

export function motionAnchor(key: Pose) {
  return key.syncPoint === 'peak' ? peakFrame(key) : key.frame;
}

export function MorphSequence(keys: Pose[], f: number) {
  const i = keys.findIndex((k) => k.frame > f);
  const a = keys[i < 0 ? keys.length - 1 : Math.max(0, i - 1)],
    b = i > 0 ? keys[i] : a;
  const u = a === b ? 0 : Math.max(0, 1 - (b.frame - f) / b.duration);
  const {t, speed} = travel(b, u);
  const n = (key: 'x' | 'y' | 'w' | 'h' | 'angle' | 'r') => mix(a[key], b[key], t);
  // Interpolate scale ratios for macro moves. Preserve authored holds exactly.
  const transition = b.transition ?? 'morph';
  const size = (key: 'w' | 'h') =>
    transition === 'optical' && t > 0 ? a[key] * Math.pow(b[key] / a[key], t) : n(key);
  const fill =
    '#' +
    [1, 3, 5]
      .map((j) =>
        Math.round(mix(parseInt(a.fill.slice(j, j + 2), 16), parseInt(b.fill.slice(j, j + 2), 16), t))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  return {x: n('x'), y: n('y'), w: size('w'), h: size('h'), angle: n('angle'), r: n('r'), fill, a, b, t, speed, transition};
}
export function compileMotion(doc: StoryboardDoc) {
  const p = doc.motion;
  if (!p) throw Error('Missing storyboard.motion');
  const errors = motionErrors(p, doc.durationInFrames);
  if (errors.length) throw Error(errors.join(', '));
  const cues: SfxCue[] = [];
  let lastHit = -Infinity;
  const fps = doc.fps;
  for (const [i, k] of p.keys.entries()) {
    if (!i || p.sound === 'off' || k.sound === 'silent') continue;
    const prev = p.keys[i - 1],
      d = k.duration / fps,
      dx = k.x - prev.x;
    const strength = Math.min(1, Math.hypot(dx, k.y - prev.y, k.w - prev.w, k.h - prev.h) / (1600 * d));
    const pan = Math.max(-0.7, Math.min(0.7, (k.x + dx * 0.25) / 690));
    const add = (
      type: SfxCue['type'],
      frame: number,
      gain: number,
      durationSec: number,
      pitchHz?: number,
    ) => {
      cues.push({
        type,
        anchorFrame: frame,
        timeSec: frame / fps,
        gain,
        durationSec,
        pan,
        pitchHz,
        intensity: strength,
        seed: 7919 * i + frame,
      });
    };
    const anchor = motionAnchor(k);
    const major = k.sound === 'impact' || k.sound === 'chime';
    if (p.sound === 'accents' && !major) continue;
    if (p.sound === 'tactile' && k.sound !== 'tick') {
      const root = p.finish === 'cinematic' ? 55 : p.finish === 'expressive' ? 110 : 165;
      add(
        'resonance',
        anchor,
        major ? 0.38 : 0.23,
        major ? 1.25 : 0.62,
        root * [1, 1.5, 1, 1.25, 2, 1.5][i % 6],
      );
    }
    if (p.sound === 'tactile' && strength > 0.35 && k.sound !== 'tick') {
      const start = k.frame - k.duration;
      if (major && start >= fps * 0.12) add('reverse', start, 0.18, 0.12);
      const air = k.peakAt !== undefined || k.syncPoint === 'peak'
        ? peakFrame(k) : k.frame - Math.round(0.6 * k.duration);
      add('air', air, 0.08 + 0.16 * strength, d * 0.8);
    }
    if (major && (anchor - lastHit) / fps >= 4.5) {
      add('impact', anchor, 0.7, 0.49);
      lastHit = anchor;
    }
    if (k.sound === 'chime') {
      [440, 659.25, 880].forEach((hz, j) => {
        const f = anchor + Math.round(j * 0.085 * fps);
        if (f < doc.durationInFrames) add('glass', f, 0.32 - j * 0.05, 0.74, hz);
      });
    } else if (k.sound !== 'impact' || lastHit !== anchor) {
      add(
        k.sound === 'impact' ? 'snap' : k.sound,
        anchor,
        0.32 + 0.24 * strength,
        k.sound === 'glass' ? 0.48 : k.sound === 'tick' ? 0.055 : 0.17,
        [440, 554.37, 659.25, 880][i % 4] * (k.sound === 'pop' ? 0.5 : 1),
      );
    }
  }
  return {at: (frame: number) => MorphSequence(p.keys, frame), cues};
}

/** Return a retimed copy. Do this before compiling either picture or sound. */
export function alignMorphBeats(
  doc: StoryboardDoc,
  beats: {fps: number; strongBeatFrames: number[]; onsetFrames?: number[]},
): StoryboardDoc {
  if (!doc.motion || beats.fps !== doc.fps) throw Error('Expected motion and a matching beat report fps');
  const keys = doc.motion.keys.map((k) => ({...k}));
  keys.forEach((k, i) => {
    if (!i) return;
    const next = keys[i + 1];
    const min = keys[i - 1].frame + k.duration;
    const max = next ? next.frame - next.duration : doc.durationInFrames - doc.fps;
    const peak = k.syncPoint === 'peak';
    const tolerance = peak ? Math.floor(doc.fps * 0.05) : Math.round(doc.fps * 0.09);
    const targets = peak && beats.onsetFrames?.length ? beats.onsetFrames : beats.strongBeatFrames;
    // Move the entire segment so the selected event coincides with the cue.
    const offset = k.frame - motionAnchor(k);
    const nearest = targets
      .map((f) => f + offset)
      .filter((f) => Number.isInteger(f) && f >= min && f <= max && Math.abs(k.frame - f) <= tolerance)
      .sort((a, b) => Math.abs(a - k.frame) - Math.abs(b - k.frame))[0];
    if (nearest !== undefined) k.frame = nearest;
  });
  return {...doc, motion: {...doc.motion, keys}};
}
