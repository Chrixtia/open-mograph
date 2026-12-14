import {Easing, spring, type SpringConfig} from 'remotion';

export const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

/**
 * Clamp a scalar into [min, max].
 */
export const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

/**
 * Clamp a scalar into [0, 1].
 */
export const clamp01 = (v: number): number => clamp(v, 0, 1);

/**
 * Linear interpolation.
 */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Convert After Effects Speed Graph outgoing/incoming influence percentages (0..100%)
 * into a Remotion cubic-bezier easing function.
 *
 * AE Graph Editor mapping:
 * - Outgoing influence (outInf%) controls x1 = outInf / 100
 * - Incoming influence (inInf%) controls x2 = 1 - inInf / 100
 */
export const aeSpeedBezier = (
  outInfluence: number,
  inInfluence: number
): ((t: number) => number) => {
  const x1 = clamp(outInfluence, 0, 99.9) / 100;
  const x2 = 1 - clamp(inInfluence, 0, 99.9) / 100;
  return Easing.bezier(x1, 0, x2, 1);
};

/**
 * Curated After Effects & Alight Motion curve presets.
 */
export const AE_EASE = {
  /** Aggressive whip-pan / scene slam curve */
  snappyWhip: Easing.bezier(0.85, 0, 0.15, 1),
  /** Fast exponential snap-in with long silky settle */
  expoSnap: Easing.bezier(0.16, 1, 0.3, 1),
  /** Exponential pull-away acceleration for zoom-outs & exit whips */
  expoIn: Easing.bezier(0.7, 0, 0.84, 0),
  /** Strong entry, extended deceleration tail (Alight Motion Project 23 Move 1) */
  aeFlowTail: Easing.bezier(0.42, 0, 0.356, 1),
  /** Standard relay camera curve (Alight Motion Project 23 Move 2 & 4) */
  aeFlowMid: Easing.bezier(0.42, 0, 0.439, 1),
  /** Balanced symmetric S-curve (Alight Motion Project 23 Move 3) */
  aeFlowSym: Easing.bezier(0.42, 0, 0.58, 1),
  /** Ultra-smooth settle / drift curve (Alight Motion Project 23 Move 5) */
  aeFlowSmooth: Easing.bezier(0.42, 0, 0.498, 1),
  /** Heavy exponential deceleration for hero product/title landings */
  heavyDecel: Easing.bezier(0.08, 0.92, 0.18, 1),
  /** Controlled overshoot pop for UI pills & Dynamic Island containers */
  elasticBack: Easing.bezier(0.34, 1.56, 0.64, 1),
  /** Linear ramp */
  linear: (t: number) => t,
};

/**
 * Additive delta ramp over [start, end], matching Null-layer parenting accumulation.
 */
export const addDelta = (
  f: number,
  start: number,
  end: number,
  delta: number,
  easing: (t: number) => number = AE_EASE.aeFlowMid
): number => {
  if (Math.abs(end - start) < 1e-6) {
    return f >= end ? delta : 0;
  }
  const u = clamp01((f - start) / (end - start));
  return delta * easing(u);
};

/**
 * Convert seconds to frames cleanly for any FPS.
 */
export const sec = (seconds: number, fps: number): number => Math.round(seconds * fps);

/**
 * Convert a musical beat index (0-based) at given BPM to frame index.
 */
export const beatFrame = (
  beatIndex: number,
  bpm: number,
  fps: number,
  offsetSec = 0
): number => Math.round(((beatIndex * 60) / bpm + offsetSec) * fps);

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

export type KeyframeMode = 'continuous' | 'bezier' | 'stop' | 'hold';

export type Keyframe = {
  frame: number;
  value: number;
  /**
   * - 'continuous' (default): C1 smooth spline passing through keyframe with non-zero velocity
   * - 'bezier': evaluates segment using `easing` or AE `outInfluence` / `inInfluence`
   * - 'stop': forces zero velocity at this knot (intentional freeze/beat hit)
   * - 'hold': steps immediately at the next keyframe
   */
  mode?: KeyframeMode;
  /** Explicit tangent velocity in units/frame (overrides automatic spline tangent) */
  velocity?: number;
  /** Catmull-Rom / Cardinal tension in [-1, 1]; 0 = natural smooth flow, 1 = tight */
  tension?: number;
  /** AE Speed Graph incoming influence (0..100%) for bezier segment ending here */
  inInfluence?: number;
  /** AE Speed Graph outgoing influence (0..100%) for bezier segment starting here */
  outInfluence?: number;
  /** Custom segment easing starting at this keyframe */
  easing?: (t: number) => number;
  /** Apply Fritsch-Carlson monotone tangent clamping on adjacent slopes */
  monotone?: boolean;
};

export type TrackEvalResult = {
  value: number;
  velocity: number;
  acceleration: number;
};

const evaluateHermiteSegment = (
  u: number,
  dt: number,
  y0: number,
  m0: number,
  y1: number,
  m1: number
): TrackEvalResult => {
  const u2 = u * u;
  const u3 = u2 * u;

  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;

  const dh00 = 6 * u2 - 6 * u;
  const dh10 = 3 * u2 - 4 * u + 1;
  const dh01 = -6 * u2 + 6 * u;
  const dh11 = 3 * u2 - 2 * u;

  const d2h00 = 12 * u - 6;
  const d2h10 = 6 * u - 4;
  const d2h01 = -12 * u + 6;
  const d2h11 = 6 * u - 2;

  const value = h00 * y0 + h10 * dt * m0 + h01 * y1 + h11 * dt * m1;
  const velocity = (dh00 * y0 + dh01 * y1) / dt + dh10 * m0 + dh11 * m1;
  const acceleration =
    (d2h00 * y0 + d2h01 * y1) / (dt * dt) + (d2h10 * m0 + d2h11 * m1) / dt;

  return {value, velocity, acceleration};
};

const computeSplineTangents = (knots: Keyframe[]): number[] => {
  const n = knots.length;
  const m = new Array<number>(n).fill(0);
  if (n < 2) return m;

  for (let i = 0; i < n; i++) {
    const k = knots[i];
    if (k.velocity !== undefined) {
      m[i] = k.velocity;
      continue;
    }
    if (k.mode === 'stop' || k.mode === 'hold') {
      m[i] = 0;
      continue;
    }
    const tension = k.tension ?? 0;
    if (i === 0) {
      const dt = Math.max(1e-6, knots[1].frame - k.frame);
      m[i] = (1 - tension) * ((knots[1].value - k.value) / dt);
    } else if (i === n - 1) {
      const dt = Math.max(1e-6, k.frame - knots[n - 2].frame);
      m[i] = (1 - tension) * ((k.value - knots[n - 2].value) / dt);
    } else {
      const dtPrev = Math.max(1e-6, k.frame - knots[i - 1].frame);
      const dtNext = Math.max(1e-6, knots[i + 1].frame - k.frame);
      const sPrev = (k.value - knots[i - 1].value) / dtPrev;
      const sNext = (knots[i + 1].value - k.value) / dtNext;
      if (k.monotone) {
        if (sPrev * sNext <= 0) {
          m[i] = 0;
        } else {
          // Weighted harmonic mean for monotone C1 interpolation
          const w1 = 2 * dtNext + dtPrev;
          const w2 = dtNext + 2 * dtPrev;
          m[i] = ((1 - tension) * (w1 + w2)) / (w1 / sPrev + w2 / sNext);
        }
      } else {
        m[i] = (1 - tension) * 0.5 * (sPrev + sNext);
      }
    }
  }

  // Enforce Fritsch-Carlson overshoot prevention only on segments marked monotone
  for (let i = 0; i < n - 1; i++) {
    if (!(knots[i].monotone || knots[i + 1].monotone)) continue;
    const dt = Math.max(1e-6, knots[i + 1].frame - knots[i].frame);
    const delta = (knots[i + 1].value - knots[i].value) / dt;
    if (Math.abs(delta) < 1e-9) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const alpha = m[i] / delta;
    const beta = m[i + 1] / delta;
    const magSq = alpha * alpha + beta * beta;
    if (magSq > 9) {
      const tau = 3 / Math.sqrt(magSq);
      m[i] = tau * alpha * delta;
      m[i + 1] = tau * beta * delta;
    }
  }

  return m;
};

/**
 * Evaluate a continuous C1 / AE Speed-Graph keyframe track with analytical
 * velocity (units/frame) and acceleration (units/frame^2).
 */
export const evalTrackWithVelocity = (
  frame: number,
  keyframes: Keyframe[]
): TrackEvalResult => {
  if (!keyframes.length) {
    return {value: 0, velocity: 0, acceleration: 0};
  }
  if (keyframes.length === 1) {
    return {value: keyframes[0].value, velocity: 0, acceleration: 0};
  }

  const knots = [...keyframes].sort((a, b) => a.frame - b.frame);
  const n = knots.length;
  const tangents = computeSplineTangents(knots);

  if (frame < knots[0].frame) {
    return {value: knots[0].value, velocity: 0, acceleration: 0};
  }
  if (frame > knots[n - 1].frame) {
    return {value: knots[n - 1].value, velocity: 0, acceleration: 0};
  }

  // Find active segment i such that knots[i].frame <= frame <= knots[i+1].frame
  let segIdx = 0;
  if (frame === knots[n - 1].frame) {
    segIdx = n - 2;
  } else {
    for (let i = 0; i < n - 1; i++) {
      if (frame >= knots[i].frame && frame <= knots[i + 1].frame) {
        segIdx = i;
        break;
      }
    }
  }

  const k0 = knots[segIdx];
  const k1 = knots[segIdx + 1];
  const dt = k1.frame - k0.frame;

  if (dt <= 1e-6) {
    return {value: k1.value, velocity: 0, acceleration: 0};
  }

  if (k0.mode === 'hold') {
    return frame >= k1.frame
      ? {value: k1.value, velocity: 0, acceleration: 0}
      : {value: k0.value, velocity: 0, acceleration: 0};
  }

  const usesBezierSegment =
    k0.easing !== undefined ||
    k0.mode === 'bezier' ||
    k0.outInfluence !== undefined ||
    k1.inInfluence !== undefined;

  if (usesBezierSegment) {
    const ease =
      k0.easing ?? aeSpeedBezier(k0.outInfluence ?? 42, k1.inInfluence ?? 56);
    const evalRaw = (f: number): number => {
      const u = clamp01((f - k0.frame) / dt);
      return lerp(k0.value, k1.value, ease(u));
    };
    const eps = Math.min(0.25, dt * 0.1);
    const fMinus = Math.max(k0.frame, frame - eps);
    const fPlus = Math.min(k1.frame, frame + eps);
    const span = Math.max(1e-6, fPlus - fMinus);
    const vCenter = evalRaw(frame);
    const vMinus = evalRaw(fMinus);
    const vPlus = evalRaw(fPlus);
    const velocity = (vPlus - vMinus) / span;
    const halfSpan = Math.max(1e-6, eps);
    const acceleration =
      fMinus > k0.frame && fPlus < k1.frame
        ? (vPlus - 2 * vCenter + vMinus) / (halfSpan * halfSpan)
        : 0;
    return {value: vCenter, velocity, acceleration};
  }

  const u = clamp01((frame - k0.frame) / dt);
  return evaluateHermiteSegment(u, dt, k0.value, tangents[segIdx], k1.value, tangents[segIdx + 1]);
};

/**
 * Convenience wrapper returning only the interpolated scalar track value.
 */
export const evalTrack = (frame: number, keyframes: Keyframe[]): number =>
  evalTrackWithVelocity(frame, keyframes).value;

/**
 * Cross-Scene Momentum Handoff (Exit):
 * Accelerates smoothly into a cut so exit velocity reaches `delta * power / duration` at `cutFrame`.
 */
export const handoffExit = (
  frame: number,
  cutFrame: number,
  duration: number,
  delta: number,
  power = 2.2
): number => {
  if (duration <= 0) return frame >= cutFrame ? delta : 0;
  const start = cutFrame - duration;
  const u = clamp01((frame - start) / duration);
  return delta * Math.pow(u, power);
};

/**
 * Exact exit velocity (units/frame) produced by `handoffExit` right at `cutFrame`.
 */
export const handoffExitVelocity = (
  duration: number,
  delta: number,
  power = 2.2
): number => (duration <= 0 ? 0 : (delta * power) / duration);

/**
 * Cross-Scene Momentum Handoff (Entry):
 * Enters at exact `initialVelocity` (units/frame) at `startFrame` and smoothly decelerates
 * to zero velocity over `duration` frames without any hard stop.
 */
export const handoffEnter = (
  frame: number,
  startFrame: number,
  duration: number,
  initialVelocity: number
): number => {
  if (duration <= 0 || frame <= startFrame) return 0;
  const u = clamp01((frame - startFrame) / duration);
  // P(u) = v0 * dur * (u - u^2 + u^3 / 3) => P'(0) = v0, P'(1) = 0, P''(1) = 0
  return initialVelocity * duration * (u - u * u + (u * u * u) / 3);
};

/**
 * Cross-Scene Momentum Handoff (Entry to Exact Target):
 * Enters at exact `initialVelocity` at `startFrame` and lands cleanly on `endVal` with zero velocity.
 */
export const handoffEnterToTarget = (
  frame: number,
  startFrame: number,
  duration: number,
  initialVelocity: number,
  startVal: number,
  endVal: number
): TrackEvalResult => {
  if (duration <= 0 || frame >= startFrame + duration) {
    return {value: endVal, velocity: 0, acceleration: 0};
  }
  if (frame < startFrame) {
    return {value: startVal, velocity: 0, acceleration: 0};
  }
  const u = clamp01((frame - startFrame) / duration);
  return evaluateHermiteSegment(u, duration, startVal, initialVelocity, endVal, 0);
};
