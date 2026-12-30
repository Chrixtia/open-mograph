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

// Time is the x-coordinate of the cubic, not its curve parameter. Keep the
// Newton step bracketed even when both handles approach the opposite end.
const bezierTime = (x: number, x1: number, x2: number): number => {
  if (x <= 0 || x >= 1) return clamp01(x);
  const c = 3 * x1;
  const b = 3 * (x2 - x1) - c;
  const a = 1 - c - b;
  let lo = 0, hi = 1, u = x;
  for (let step = 0; step < 40; step++) {
    const error = ((a * u + b) * u + c) * u - x;
    if (Math.abs(error) < 1e-12) break;
    if (error < 0) lo = u;
    else hi = u;
    const slope = (3 * a * u + 2 * b) * u + c;
    const next = u - error / slope;
    u = next > lo && next < hi ? next : (lo + hi) / 2;
  }
  return u;
};

/**
 * Zero-dependency exact CSS cubic-bezier solver (Newton-Raphson + bisection fallback).
 * Safe across Node 22 CLI, Remotion Chromium, and Single-HTML browser runtimes.
 */
export const cubicBezier = (
  mX1: number,
  mY1: number,
  mX2: number,
  mY2: number
): ((t: number) => number) => {
  if (Math.abs(mX1 - mY1) < 1e-7 && Math.abs(mX2 - mY2) < 1e-7) {
    return (t: number) => t;
  }

  const x1 = clamp(mX1, 0, 1);
  const x2 = clamp(mX2, 0, 1);

  const cy = 3 * mY1;
  const by = 3 * (mY2 - mY1) - cy;
  const ay = 1 - cy - by;

  const sampleY = (u: number): number => ((ay * u + by) * u + cy) * u;

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return sampleY(bezierTime(t, x1, x2));
  };
};

/**
 * Convert After Effects Speed Graph outgoing/incoming influence percentages (0..100%)
 * into a cubic-bezier easing function.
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
  return cubicBezier(x1, 0, x2, 1);
};

/**
 * Curated After Effects & Alight Motion curve presets.
 */
export const AE_EASE = {
  /** Aggressive whip-pan / scene slam curve */
  snappyWhip: cubicBezier(0.85, 0, 0.15, 1),
  /** Fast exponential snap-in with long silky settle */
  expoSnap: cubicBezier(0.16, 1, 0.3, 1),
  /** Exponential pull-away acceleration for zoom-outs & exit whips */
  expoIn: cubicBezier(0.7, 0, 0.84, 0),
  /** Strong entry, extended deceleration tail */
  aeFlowTail: cubicBezier(0.42, 0, 0.356, 1),
  /** Standard relay camera curve */
  aeFlowMid: cubicBezier(0.42, 0, 0.439, 1),
  /** Balanced symmetric S-curve */
  aeFlowSym: cubicBezier(0.42, 0, 0.58, 1),
  /** Ultra-smooth settle / drift curve */
  aeFlowSmooth: cubicBezier(0.42, 0, 0.498, 1),
  /** Heavy exponential deceleration for hero product/title landings */
  heavyDecel: cubicBezier(0.08, 0.92, 0.18, 1),
  /** Controlled overshoot pop for UI pills & Dynamic Island containers */
  elasticBack: cubicBezier(0.34, 1.56, 0.64, 1),
  /** Linear ramp */
  linear: (t: number): number => t,
};

/**
 * House motion tokens (flow plan 2026-12-17): at most nine named curves —
 * the Material five plus snap/whip/pop/exit. Author by token name (the
 * storyboard `easing` enum uses these names), not by ad-hoc beziers.
 * `AE_EASE` above stays as the backward-compatible legacy preset set.
 */
export type HouseEaseName =
  | 'emphasized'
  | 'emphasizedDecelerate'
  | 'emphasizedAccelerate'
  | 'standard'
  | 'standardDecelerate'
  | 'snap'
  | 'whip'
  | 'pop'
  | 'exit';

export type HouseMotionToken = {
  /** CSS cubic-bezier control points [x1, y1, x2, y2]. */
  bezier: readonly [number, number, number, number];
  /** Canonical duration for this token, ms (Material duration tokens). */
  durationMs: number;
  ease: (t: number) => number;
};

const houseToken = (
  bezier: readonly [number, number, number, number],
  durationMs: number
): HouseMotionToken => ({
  bezier,
  durationMs,
  ease: cubicBezier(bezier[0], bezier[1], bezier[2], bezier[3]),
});

export const HOUSE_MOTION_TOKENS: Record<HouseEaseName, HouseMotionToken> = {
  // Material five (m3.material.io easing + duration tokens).
  emphasized: houseToken([0.2, 0, 0, 1], 500),
  emphasizedDecelerate: houseToken([0.05, 0.7, 0.1, 1], 400),
  emphasizedAccelerate: houseToken([0.3, 0, 0.8, 0.15], 200),
  standard: houseToken([0.2, 0, 0, 1], 300),
  standardDecelerate: houseToken([0, 0, 0, 1], 250),
  // AE-edit grammar curves. `snap` is the expo-out transition curve
  // (200–400ms); `pop` peaks at ~1.06 (spatial only, never opacity/colour).
  snap: houseToken([0.16, 1, 0.3, 1], 300),
  whip: houseToken([0.87, 0, 0.13, 1], 250),
  pop: houseToken([0.34, 1.42, 0.64, 1], 300),
  exit: houseToken([0.55, 0.055, 0.675, 0.19], 200),
};

export const HOUSE_EASE_NAMES = Object.keys(HOUSE_MOTION_TOKENS) as HouseEaseName[];

export const HOUSE_EASE: Record<HouseEaseName, (t: number) => number> = Object.fromEntries(
  HOUSE_EASE_NAMES.map((name) => [name, HOUSE_MOTION_TOKENS[name].ease])
) as Record<HouseEaseName, (t: number) => number>;

export const isHouseEaseName = (value: unknown): value is HouseEaseName =>
  typeof value === 'string' && (HOUSE_EASE_NAMES as string[]).includes(value);

/** Peak excursion past 1 of an easing curve (0 = no overshoot), sampled. */
export const easeOvershoot = (ease: (t: number) => number, samples = 200): number => {
  let peak = 1;
  for (let i = 0; i <= samples; i++) peak = Math.max(peak, ease(i / samples));
  return peak - 1;
};

/**
 * House constants measured from the reference edits. Snappiness comes from
 * duration, not bounce: UI settles overshoot ~4%, a deliberate pop may use
 * 10–15%, and opacity/colour never overshoot (Material spatial/effects split).
 */
export const HOUSE_MOTION = {
  overshoot: {
    /** Default UI settle overshoot (fraction past target). */
    ui: 0.04,
    /** Deliberate pop budget, e.g. pin-drop; exception, not the default. */
    popMin: 0.1,
    popMax: 0.15,
    /** Properties that must never overshoot. */
    neverOn: ['opacity', 'colour', 'color'] as const,
  },
  anticipation: {
    /** Pull-back dip before the hit, frames at the locked fps. */
    framesMin: 2,
    framesMax: 3,
    /** Accent-wash pre-flash ramp before the state change, ms. */
    preFlashMsMin: 200,
    preFlashMsMax: 300,
    /** Pull-back dip depth (fraction) before a push-in climax. */
    pullBack: 0.04,
  },
  stagger: {
    /** Per-item stagger step, ms. */
    stepMs: 50,
    stepMsMin: 40,
    stepMsMax: 60,
    /** Total stagger span cap, ms. */
    capMs: 400,
  },
  followThrough: {
    /** Secondary elements lag the hero by this much, ms. */
    lagMs: 75,
    lagMsMin: 50,
    lagMsMax: 100,
    /** Follow-through amplitude as a fraction of the hero move. */
    amplitudeMin: 0.3,
    amplitudeMax: 0.5,
  },
  transition: {
    /** Expo-out (`snap`) transition duration window, ms. */
    durationMsMin: 200,
    durationMsMax: 400,
    ease: 'snap' as HouseEaseName,
  },
  settle: {
    durationMsMin: 220,
    durationMsMax: 500,
  },
  /** Brief-lock default: 60fps final unless the brief explicitly locks else. */
  defaultFps: 60,
} as const;

/** Clean finish: grain/halation are OFF by default, opt-in per brief. */
export const HOUSE_FINISH_DEFAULTS = {
  grain: 0,
  halation: 0,
  optIn: true,
} as const;

/** Stagger delay for item `index`, step clamped to 40–60ms, span capped 400ms. */
export const staggerDelayMs = (index: number, stepMs: number = HOUSE_MOTION.stagger.stepMs): number =>
  Math.min(
    HOUSE_MOTION.stagger.capMs,
    Math.max(0, index) * clamp(stepMs, HOUSE_MOTION.stagger.stepMsMin, HOUSE_MOTION.stagger.stepMsMax)
  );

export type SpringPresetName = 'ui' | 'pop' | 'gentle';

export type SpringPreset = {
  stiffness: number;
  damping: number;
  mass: number;
  /** Damping ratio ζ. */
  zeta: number;
  /** Step-response overshoot fraction implied by ζ. */
  overshoot: number;
};

/** Overshoot fraction of an underdamped spring step response. */
export const springOvershootForZeta = (zeta: number): number =>
  zeta >= 1 ? 0 : Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));

/** Damping ratio ζ for a stiffness/damping/mass triple. */
export const springZeta = (config: {stiffness: number; damping: number; mass: number}): number =>
  config.damping / (2 * Math.sqrt(Math.max(1e-6, config.stiffness * config.mass)));

const springPreset = (stiffness: number, mass: number, overshoot: number): SpringPreset => {
  const log = -Math.log(overshoot);
  const zeta = log / Math.sqrt(Math.PI * Math.PI + log * log);
  return {
    stiffness,
    damping: 2 * zeta * Math.sqrt(stiffness * mass),
    mass,
    zeta,
    overshoot,
  };
};

/**
 * Spring presets by intent. `ui` is the house default: ~4% overshoot
 * (ζ≈0.72), replacing the old ζ≈0.52 / ~15% default that bounced everything.
 * `pop` is the deliberate 10–15% exception; `gentle` settles near-critically.
 */
export const HOUSE_SPRING_PRESETS: Record<SpringPresetName, SpringPreset> = {
  ui: springPreset(180, 1, HOUSE_MOTION.overshoot.ui),
  pop: springPreset(220, 1, 0.12),
  gentle: springPreset(120, 1, 0.01),
};

/** Alias matching the token naming used in docs/storyboards. */
export const SPRING_PRESETS = HOUSE_SPRING_PRESETS;

/** Plain stiffness/damping/mass for a preset (Remotion `spring` config shape). */
export const springPresetConfig = (
  intent: SpringPresetName = 'ui'
): {stiffness: number; damping: number; mass: number} => {
  const p = HOUSE_SPRING_PRESETS[intent];
  return {stiffness: p.stiffness, damping: p.damping, mass: p.mass};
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
  /** Signed units/frame. Shared by both sides of a knot unless overridden below. */
  velocity?: number;
  /** Incoming Bézier speed in signed units/frame. Selects the segment ending here. */
  inVelocity?: number;
  /** Outgoing Bézier speed in signed units/frame. Selects the segment starting here. */
  outVelocity?: number;
  /** Catmull-Rom / Cardinal tension in [-1, 1]; 0 = natural smooth flow, 1 = tight */
  tension?: number;
  /** AE Speed Graph incoming influence (0..100%) for bezier segment ending here */
  inInfluence?: number;
  /** AE Speed Graph outgoing influence (0..100%) for bezier segment starting here */
  outInfluence?: number;
  /** Custom segment easing starting here takes precedence over Bézier handles. */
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

export const computeSplineTangents = (knots: Keyframe[]): number[] => {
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
          const w1 = 2 * dtNext + dtPrev;
          const w2 = dtNext + 2 * dtPrev;
          m[i] = ((1 - tension) * (w1 + w2)) / (w1 / sPrev + w2 / sNext);
        }
      } else {
        m[i] = (1 - tension) * 0.5 * (sPrev + sNext);
      }
    }
  }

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

  const u = clamp01((frame - k0.frame) / dt);
  if (k0.easing) {
    const ease = k0.easing;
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

  if (k0.mode === 'bezier' || k0.outInfluence !== undefined || k1.inInfluence !== undefined ||
      k0.outVelocity !== undefined || k1.inVelocity !== undefined) {
    const out = clamp(k0.outInfluence ?? 42, 0, 99.9) / 100;
    const incoming = clamp(k1.inInfluence ?? 56, 0, 99.9) / 100;
    const v0 = k0.outVelocity ?? k0.velocity ?? 0;
    const v1 = k1.inVelocity ?? k1.velocity ?? 0;
    const t = bezierTime(u, out, 1 - incoming);
    // In a cubic the derivative at either end is three times the handle
    // displacement. Use property units, so even equal values can trace an arc.
    const a = 3 * out * dt;
    const b = 3 * incoming * dt;
    const time = evaluateHermiteSegment(t, 1, 0, a, dt, b);
    const y = evaluateHermiteSegment(t, 1, k0.value, a * v0, k1.value, b * v1);
    // A collapsed time handle has no slope. Use the first non-zero derivative
    // for the endpoint velocity and report zero for undefined acceleration.
    if (time.velocity === 0) {
      return {value: y.value, velocity: y.acceleration / time.acceleration, acceleration: 0};
    }
    const velocity = y.velocity / time.velocity;
    const acceleration = (y.acceleration - velocity * time.acceleration) / time.velocity ** 2;
    return {value: y.value, velocity, acceleration};
  }

  return evaluateHermiteSegment(u, dt, k0.value, tangents[segIdx], k1.value, tangents[segIdx + 1]);
};

/**
 * Convenience wrapper returning only the interpolated scalar track value.
 */
export const evalTrack = (frame: number, keyframes: Keyframe[]): number =>
  evalTrackWithVelocity(frame, keyframes).value;

export type SpringTrackConfig = {
  stiffness?: number;
  damping?: number;
  mass?: number;
  fps?: number;
};

const evalAnalyticalSpringStep = (
  tSec: number,
  startVal: number,
  initialVelPerSec: number,
  targetVal: number,
  stiffness: number,
  damping: number,
  mass: number
): {value: number; velocityPerSec: number} => {
  if (tSec <= 0) {
    return {value: startVal, velocityPerSec: initialVelPerSec};
  }
  const y0 = startVal - targetVal;
  const v0 = initialVelPerSec;
  const omega0 = Math.sqrt(Math.max(1e-6, stiffness) / Math.max(1e-4, mass));
  const zeta = damping / (2 * Math.sqrt(Math.max(1e-6, stiffness * mass)));

  let y = 0;
  let dy = 0;

  if (zeta < 1 - 1e-6) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const env = Math.exp(-zeta * omega0 * tSec);
    const a = y0;
    const b = (v0 + zeta * omega0 * y0) / omegaD;
    const c = Math.cos(omegaD * tSec);
    const s = Math.sin(omegaD * tSec);
    y = env * (a * c + b * s);
    dy =
      env *
      ((-zeta * omega0 * a + omegaD * b) * c +
        (-zeta * omega0 * b - omegaD * a) * s);
  } else if (Math.abs(zeta - 1) <= 1e-6) {
    const env = Math.exp(-omega0 * tSec);
    const a = y0;
    const b = v0 + omega0 * y0;
    y = env * (a + b * tSec);
    dy = env * (b - omega0 * (a + b * tSec));
  } else {
    const sq = Math.sqrt(zeta * zeta - 1);
    const r1 = -omega0 * (zeta - sq);
    const r2 = -omega0 * (zeta + sq);
    const c2 = (v0 - r1 * y0) / (r2 - r1);
    const c1 = y0 - c2;
    const e1 = Math.exp(r1 * tSec);
    const e2 = Math.exp(r2 * tSec);
    y = c1 * e1 + c2 * e2;
    dy = c1 * r1 * e1 + c2 * r2 * e2;
  }

  return {
    value: targetVal + y,
    velocityPerSec: dy,
  };
};

/**
 * Deterministic analytical closed-form damped spring solver across keyframes.
 * Preserves velocity continuity across target retargets without Remotion hooks,
 * working identically in Remotion, Node CLI/MCP, and Single-HTML runtimes.
 */
export const evalSpringTrack = (
  frame: number,
  keyframes: Array<{frame: number; value: number; mode?: 'continuous' | 'stop'}>,
  config: SpringTrackConfig = {}
): TrackEvalResult => {
  if (!keyframes.length) return {value: 0, velocity: 0, acceleration: 0};
  const knots = [...keyframes].sort((a, b) => a.frame - b.frame);
  if (knots.length === 1 || frame <= knots[0].frame) {
    return {value: knots[0].value, velocity: 0, acceleration: 0};
  }

  // House default: `ui` preset (~4% overshoot, ζ≈0.72). The previous
  // 180/14/1 default was ζ≈0.52 ⇒ ~15% overshoot on every settle.
  const stiffness = config.stiffness ?? HOUSE_SPRING_PRESETS.ui.stiffness;
  const damping = config.damping ?? HOUSE_SPRING_PRESETS.ui.damping;
  const mass = config.mass ?? HOUSE_SPRING_PRESETS.ui.mass;
  const fps = Math.max(1, config.fps ?? 60);

  let curVal = knots[0].value;
  let curVelSec = 0;
  let targetVal = knots[0].value;
  let segStart = knots[0].frame;

  for (let i = 1; i < knots.length; i++) {
    const k = knots[i];
    if (frame <= k.frame) {
      targetVal = k.value;
      const tSec = Math.max(0, (frame - segStart) / fps);
      const step = evalAnalyticalSpringStep(
        tSec,
        curVal,
        curVelSec,
        targetVal,
        stiffness,
        damping,
        mass
      );
      const epsSec = 1 / (fps * 4);
      const nextStep = evalAnalyticalSpringStep(
        tSec + epsSec,
        curVal,
        curVelSec,
        targetVal,
        stiffness,
        damping,
        mass
      );
      const velFrame = step.velocityPerSec / fps;
      const nextVelFrame = nextStep.velocityPerSec / fps;
      return {
        value: step.value,
        velocity: velFrame,
        acceleration: (nextVelFrame - velFrame) * fps * 4,
      };
    }

    // Advance state analytically up to knot `i`, which triggers next target
    const segDurSec = Math.max(0, (k.frame - segStart) / fps);
    const stepped = evalAnalyticalSpringStep(
      segDurSec,
      curVal,
      curVelSec,
      k.value,
      stiffness,
      damping,
      mass
    );
    curVal = stepped.value;
    curVelSec = k.mode === 'stop' ? 0 : stepped.velocityPerSec;
    segStart = k.frame;
    targetVal = k.value;
  }

  // Settle after final keyframe toward final target
  const last = knots[knots.length - 1];
  const tailSec = Math.max(0, (frame - segStart) / fps);
  const res = evalAnalyticalSpringStep(
    tailSec,
    curVal,
    curVelSec,
    last.value,
    stiffness,
    damping,
    mass
  );
  const epsSec = 1 / (fps * 4);
  const resNext = evalAnalyticalSpringStep(
    tailSec + epsSec,
    curVal,
    curVelSec,
    last.value,
    stiffness,
    damping,
    mass
  );
  const velFrame = res.velocityPerSec / fps;
  const nextVelFrame = resNext.velocityPerSec / fps;
  return {
    value: res.value,
    velocity: velFrame,
    acceleration: (nextVelFrame - velFrame) * fps * 4,
  };
};

/**
 * Disney/AE Anticipation + Snap + Overshoot settle curve on normalized t in [0, 1].
 * Pulls back smoothly to `-pullBack` (~t=0.22), snaps past `1 + overshoot` (~t=0.68),
 * and settles cleanly at `1.0` with zero terminal slope.
 */
export const evalAnticipation = (
  t: number,
  pullBack: number = HOUSE_MOTION.anticipation.pullBack,
  overshoot: number = HOUSE_MOTION.overshoot.ui
): number => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const pb = Math.max(0, pullBack);
  const ov = Math.max(0, overshoot);
  return evalTrack(t, [
    {frame: 0, value: 0, mode: 'stop'},
    {frame: 0.22, value: -pb, mode: 'stop'},
    {frame: 0.68, value: 1 + ov, mode: 'stop'},
    {frame: 1, value: 1, mode: 'stop'},
  ]);
};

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

const parseHexRgb = (hex: string): [number, number, number] => {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  } else if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  }
  return [255, 255, 255];
};

/**
 * Deterministic sRGB hex color interpolation (#RGB or #RRGGBB -> #RRGGBB).
 */
export const lerpHexColor = (hexA: string, hexB: string, t: number): string => {
  const u = clamp01(t);
  const [r0, g0, b0] = parseHexRgb(hexA);
  const [r1, g1, b1] = parseHexRgb(hexB);
  const toHex = (v: number): string =>
    clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(lerp(r0, r1, u))}${toHex(lerp(g0, g1, u))}${toHex(lerp(b0, b1, u))}`;
};

export type MorphBoxKeyframe = {
  frame: number;
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
  scale?: number;
  rotate?: number;
  opacity?: number;
  bg?: string;
  borderColor?: string;
  mode?: KeyframeMode;
  easing?: (t: number) => number;
};

export type MorphBoxState = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  scale: number;
  rotate: number;
  opacity: number;
  bg: string;
  borderColor: string;
};

/**
 * Pure-2D Shared-Element Morph Evaluator:
 * Continuously transforms position, size, corner radius, rotation, scale, opacity,
 * and surface colors across keyframes without disjoint slide cuts.
 */
export const evalMorphBox = (
  frame: number,
  keyframes: MorphBoxKeyframe[]
): MorphBoxState => {
  if (!keyframes.length) {
    return {
      x: 0,
      y: 0,
      width: 200,
      height: 54,
      radius: 27,
      scale: 1,
      rotate: 0,
      opacity: 1,
      bg: '#FFFFFF',
      borderColor: '#FFFFFF',
    };
  }

  const sorted = [...keyframes].sort((a, b) => a.frame - b.frame);
  const normalized = sorted.map((k, idx) => {
    const prevBg = idx > 0 ? undefined : '#FFFFFF';
    const prevBorder = idx > 0 ? undefined : '#FFFFFF';
    return {
      ...k,
      radius: k.radius ?? 24,
      scale: k.scale ?? 1,
      rotate: k.rotate ?? 0,
      opacity: k.opacity ?? 1,
      bg: k.bg ?? prevBg ?? '',
      borderColor: k.borderColor ?? prevBorder ?? '',
      resolvedMode: k.mode ?? (k.easing ? ('bezier' as KeyframeMode) : undefined),
    };
  });

  // Forward-fill omitted optional colors across knots cleanly
  for (let i = 0; i < normalized.length; i++) {
    if (!normalized[i].bg) {
      normalized[i].bg = i > 0 ? normalized[i - 1].bg : '#FFFFFF';
    }
    if (!normalized[i].borderColor) {
      normalized[i].borderColor = i > 0 ? normalized[i - 1].borderColor : '#FFFFFF';
    }
  }

  const makeTrack = (pick: (k: (typeof normalized)[number]) => number): Keyframe[] =>
    normalized.map((k) => ({
      frame: k.frame,
      value: pick(k),
      mode: k.resolvedMode,
      easing: k.easing,
    }));

  const x = evalTrack(frame, makeTrack((k) => k.x));
  const y = evalTrack(frame, makeTrack((k) => k.y));
  const width = Math.max(1, evalTrack(frame, makeTrack((k) => k.width)));
  const height = Math.max(1, evalTrack(frame, makeTrack((k) => k.height)));
  const radius = Math.max(0, evalTrack(frame, makeTrack((k) => k.radius)));
  const scale = Math.max(0.01, evalTrack(frame, makeTrack((k) => k.scale)));
  const rotate = evalTrack(frame, makeTrack((k) => k.rotate));
  const opacity = clamp01(evalTrack(frame, makeTrack((k) => k.opacity)));

  let bg = normalized[0].bg;
  let borderColor = normalized[0].borderColor;

  if (normalized.length > 1) {
    if (frame <= normalized[0].frame) {
      bg = normalized[0].bg;
      borderColor = normalized[0].borderColor;
    } else if (frame >= normalized[normalized.length - 1].frame) {
      const last = normalized[normalized.length - 1];
      bg = last.bg;
      borderColor = last.borderColor;
    } else {
      for (let i = 0; i < normalized.length - 1; i++) {
        const k0 = normalized[i];
        const k1 = normalized[i + 1];
        if (frame >= k0.frame && frame <= k1.frame) {
          const dt = Math.max(1e-6, k1.frame - k0.frame);
          const u = clamp01((frame - k0.frame) / dt);
          const ease = k0.easing ?? AE_EASE.aeFlowMid;
          const ct = k0.mode === 'hold' ? (u >= 1 ? 1 : 0) : ease(u);
          bg = lerpHexColor(k0.bg, k1.bg, ct);
          borderColor = lerpHexColor(k0.borderColor, k1.borderColor, ct);
          break;
        }
      }
    }
  }

  return {x, y, width, height, radius, scale, rotate, opacity, bg, borderColor};
};

