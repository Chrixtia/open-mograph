import {clamp01, evalTrack, type Keyframe} from '@open-mograph/math';
import type {RailPose} from './Nightjar';
import {units, type WaterPose} from './Freshwater';
import type {InstrumentPose} from './instrument';
import {beatAt, strikes} from './rhythm';
import {Freshwater as water} from './references/tokens.json';

export const fps = 60;
export const duration = fps * 8;

// Values and speeds use the property's own units, with time in frames.
// The comparison changes only the endpoint speeds. There are no extra keys,
// camera passes, edits, delays or different influences for either version.
const key = (
  frame: number,
  value: number,
  velocity = 0,
  handles: Pick<Keyframe, 'inInfluence' | 'outInfluence' | 'inVelocity' | 'outVelocity'> = {}
): Keyframe => ({
  frame,
  value,
  velocity,
  mode: 'bezier',
  inInfluence: 100 / 3,
  outInfluence: 100 / 3,
  ...handles,
});

function curve(...keys: Keyframe[]) {
  const matched = keys.map((k) => ({...k, velocity: 0, inVelocity: 0, outVelocity: 0}));
  const sample = (f: number, control: boolean) => evalTrack(f, control ? matched : keys);
  return Object.assign(sample, {keys, matched});
}

export const railCurves = {
  distance: curve(
    key(0, 0, 3.7),
    key(124, 430, 3.5),
    key(216, 772, 3.8),
    key(344, 1210, 2.95),
    key(479, 1538, 1.8)
  ),
  head: curve(
    key(0, 865, 1.2),
    key(40, 893),
    key(124, 765, -1.85),
    key(216, 681),
    key(344, 937, 3.27),
    key(479, 1600, 5.4)
  ),
  // A constant slope here means a constant percentage change in scale.
  lens: curve(
    key(0, Math.log(3.5), -0.001),
    key(56, Math.log(3.157), -0.0038),
    key(124, Math.log(1.8), -0.0101),
    key(216, Math.log(0.98)),
    key(344, Math.log(1.12)),
    key(479, 0)
  ),
  night: curve(key(0, 0), key(74, 0.13, 0.003), key(124, 0.45, 0.0085), key(168, 0.854, 0.007), key(208, 1)),
  dawn: curve(key(244, 0), key(280, 0.34, 0.013), key(304, 0.72, 0.012), key(336, 0.926, 0.002), key(394, 1)),
  duskLine: curve(key(96, 1), key(122, 0, 0, {inInfluence: 26})),
  dawnLine: curve(
    key(295, 0, 0, {outInfluence: 15}),
    key(314, 1, 0, {inInfluence: 62}),
    key(369, 1),
    key(383, 0)
  ),
  signature: curve(key(384, 0, 0, {outInfluence: 16}), key(410, 1, 0, {inInfluence: 65})),
};

export function nightjar(f: number, control = false): RailPose {
  const r = railCurves;
  const [title, reveal] =
    f < 144
      ? (['Leave at dusk.', r.duskLine] as const)
      : f < 384
        ? (['Arrive at dawn.', r.dawnLine] as const)
        : (['Nightjar', r.signature] as const);
  return {
    distance: r.distance(f, control),
    head: r.head(f, control),
    zoom: Math.exp(r.lens(f, control)),
    night: r.night(f, control),
    dawn: r.dawn(f, control),
    sky: clamp01(f / (duration - 1)),
    title,
    reveal: reveal(f, control),
  };
}

export const waterCurves = {
  tide: curve(
    key(0, 740, -0.8),
    key(72, 706),
    key(110, 770),
    key(122, 586, -37),
    key(130, 193, -60),
    key(138, -172, -11),
    key(143, -192),
    key(157, 37, 29),
    key(174, 487, 24),
    key(191, 871, 21),
    key(211, 1220, 8),
    key(219, 1250)
  ),
  phase: curve(
    key(0, 0, 0.022),
    key(122, 3.4, 0.042),
    key(170, 5, 0.023),
    key(238, 6.3, 0.017),
    key(328, 7.6)
  ),
  globe: curve(key(0, 0, 0.005), key(138, 1)),
  size: curve(key(0, 0), key(13, 1, 0, {inInfluence: 48})),
  fall: curve(key(0, -34, 0.7), key(13, 4, 0, {inVelocity: 4.4, outVelocity: -1.5}), key(20, -1), key(26, 0)),
  squash: curve(key(0, -0.12), key(11, -0.09, 0.012), key(15, 0.09), key(20, -0.017), key(26, 0)),
  focus: curve(key(275, 0), key(300, 1)),
  ring: curve(key(294, 0, 0.05), key(339, 1)),
  answer: curve(key(277, 0, 0, {outInfluence: 43}), key(296, 0.54, 0.044), key(326, 1, 0, {inInfluence: 51})),
};

export function freshwater(f: number, control = false): WaterPose {
  const w = waterCurves;
  const answer = w.answer(f, control);
  return {
    // At the swap the uppermost crest covers *every* pixel of the old card.
    question: f < 138,
    waterline: w.tide(f, control),
    phase: w.phase(f, control),
    globe: w.globe(f, control),
    intro: 1 - answer,
    answer,
    accent: w.focus(f, control),
    ring: w.ring(f, control),
    drops: Array.from({length: units}, (_, i) => {
      const age = f - (167 + Math.floor(i / water.columns) * 8 + (i % water.columns) * 2);
      return {offset: w.fall(age, control), squash: w.squash(age, control), fill: w.size(age, control)};
    }),
  };
}

export const hardwareCurves = {
  tilt: curve(
    key(0, -0.73, -0.003),
    key(57, -0.96),
    key(120, -0.52, 0.008),
    key(170, -0.25),
    key(210, -0.55, -0.009),
    key(246, -0.68),
    key(300, -0.35, 0.006),
    key(374, 0)
  ),
  turn: curve(
    key(0, 0.55, -0.005),
    key(53, 0.26),
    key(106, 0.49),
    key(120, 0.46, -0.004),
    key(210, -0.22, -0.008),
    key(300, -1.09, -0.007),
    key(314, -1.16),
    key(343, -0.48, 0.041),
    key(375, 0)
  ),
  roll: curve(
    key(0, -0.38, -0.002),
    key(68, -0.55),
    key(120, -0.31, 0.007),
    key(210, 0.34, 0.004),
    key(272, 0.46),
    key(300, 0.42, -0.003),
    key(343, 0.128, -0.009),
    key(375, 0)
  ),
  field: curve(
    key(0, 3.6, -0.012),
    key(49, 2.95),
    key(80, 5.35, 0.118),
    key(120, 7.1, 0.006),
    key(127, 7.13),
    key(174, 5.5, -0.049),
    key(210, 4.18, -0.014),
    key(232, 4.04),
    key(270, 5.7, 0.078),
    key(300, 7.68, 0.043),
    key(375, 9.36)
  ),
  x: curve(key(0, 0.07, 0.012), key(56, 0.83), key(120, 0), key(210, 0), key(251, 0.16), key(300, 0)),
  y: curve(
    key(0, 1.5, 0.003),
    key(49, 1.74),
    key(80, 0.71, -0.043),
    key(120, 0, -0.003),
    key(210, -0.7, -0.009),
    key(239, -0.89),
    key(300, 0)
  ),
  lower: curve(key(316, 0), key(343, 74, 3.8), key(375, 121)),
  light: curve(
    key(0, -4, 0.044),
    key(80, 3.6),
    key(120, 2, -0.052),
    key(210, -2, -0.022),
    key(300, -3, -0.018),
    key(375, -4)
  ),
  dial: curve(key(0, 1.3), key(35, 0.28, -0.073), key(62, -1.37), key(120, -1.14, 0.004), key(175, -0.98)),
  press: curve(
    key(-2, 0),
    key(0, 1, 0, {inVelocity: 0.82, outVelocity: -0.035}),
    key(9, 0, 0, {inInfluence: 50})
  ),
  title: curve(key(351, 0, 0, {outInfluence: 26}), key(362, 0.62, 0.046), key(382, 1, 0, {inInfluence: 67})),
};

export function cadence(f: number, control = false): InstrumentPose {
  const h = hardwareCurves;
  const keys = [0, 0, 0, 0];
  for (const {frame, pad} of strikes) {
    if (f < frame - 2 || f > frame + 9) continue;
    keys[pad] = Math.max(keys[pad], h.press(f - frame, control));
  }
  return {
    tilt: h.tilt(f, control),
    turn: h.turn(f, control),
    roll: h.roll(f, control),
    field: h.field(f, control),
    x: h.x(f, control),
    y: h.y(f, control),
    lower: h.lower(f, control),
    light: h.light(f, control),
    dial: h.dial(f, control),
    title: h.title(f, control),
    step: beatAt(f),
    keys,
  };
}
