// Authored examples for the study, never inputs to the skill's recommendation.
import {parseBrief} from '../../../skills/open-mograph/scripts/brief.mjs';

const subjects = {
  bakery: {
    request: 'make cool video for our bakery. show a paper bag unfolding into the words “Fresh at six”. 6s. single-file HTML canvas.',
    title: 'Fresh at six',
    refs: {paper: 'https://en.wikipedia.org/wiki/Paper_bag', fraunces: 'https://fraunces.undercase.xyz/'},
    direction: {
      prompt: 'Open a bakery sack into the printed sheet “Fresh at six”. Follow the center crease. Leave two quiet seconds to read in a six-second square HTML Canvas.',
      visual: 'The stamp splits across the gussets. Heavy soft serifs print in cherry ink on a butter-colored sheet. The orange counter shows through the opening.',
      typography: {family: 'Fraunces Variable', weight: 860, trackingEm: -0.002},
      sound: 'A close paper release, a sharper crackle as the panels part and a soft wooden counter tap on landing. Leave the read quiet.',
    },
    palette: {core: ['#8b2022', '#ffe5ad', '#efaf5e'], accent: '#e34624'},
    action: 'Turn the stamp over to uncover the inner print.',
    // [state, landing, travel, x, width, height, optional sound and envelope]
    keys: [
      ['sealed', 0, 0, 0, 448, 656],
      ['bottom flap', 54, 35, 0, 448, 798, 'paper', {gain: 0.76, seed: 7973, pitchHz: 1850, durationSec: 0.34}],
      ['left gusset', 116, 50, -112, 672, 798, 'paper', {gain: 0.81, seed: 15954, pitchHz: 3800, durationSec: 0.43}],
      ['flat sheet', 192, 57, 0, 896, 798, 'wood', {gain: 0.31, seed: 23949, pitchHz: 172, durationSec: 0.14}],
    ],
  },
  swim: {
    request: 'need a nice HTML canvas video announcing our community night swim. use “Dive in”. 6s. No swooshes.',
    title: 'Dive in',
    refs: {pool: 'https://en.wikipedia.org/wiki/Swimming_(sport)', barlow: 'https://github.com/jpt/barlow'},
    direction: {
      prompt: 'Invite the viewer to a community night swim. Open a lane at water level and let “Dive in” rise from its reflection. Six seconds, square HTML Canvas, no swooshes.',
      visual: 'A steep italic fits the opening. Pale letters sit on deep teal, and warm float markers move apart to make space for the viewer.',
      typography: {family: 'Barlow Condensed', weight: 800, style: 'italic', trackingEm: -0.025},
      sound: 'Two rounded water contacts as the floats dip left then right. The lettering and the last ripples move in silence.',
    },
    palette: {core: ['#fff8d7', '#043842', '#18c5b3'], accent: '#ff744f'},
    action: 'Separate the lane floats to make room for the viewer.',
    keys: [
      ['closed lane', 0, 0, 0, 112, 124],
      ['left float', 60, 43, -212, 420, 122, 'water', {gain: 0.5, seed: 7979, pitchHz: 374, durationSec: 0.33}],
      ['right float', 101, 40, 205, 720, 120, 'water', {gain: 0.37, seed: 15939, pitchHz: 612, durationSec: 0.27}],
      ['invitation', 216, 91, 0, 840, 316],
    ],
  },
};

export function study(name) {
  const {request, title, refs, direction, palette, action, keys} = subjects[name];
  const spec = parseBrief(request);
  if (spec.status !== 'proposed' || spec.copy[0] !== title) throw Error('Resolve the brief before storyboarding.');
  const lock = spec.locks[0];
  return {
    ...lock, title, direction, palette,
    references: Object.entries(refs).map(([id, url]) => ({id, url})),
    scenes: [{
      id: name, startFrame: 0, durationInFrames: lock.durationInFrames, refs: Object.keys(refs),
      heroSurface: keys[0][0], interactionMechanic: action, lyricOrHeadline: title,
      exceptions: {holdBudget: 2},
    }],
    motion: {
      profile: 'premium-morph', finish: 'clean', sound: lock.brief.sfx, sharedElement: name,
      keys: keys.map(([state, frame, duration, x, w, h, sound = 'silent', foley]) => ({
        state, frame, duration, x, y: 0, w, h, r: 0, angle: 0, fill: palette.core[1], sound,
        ...(foley ? {foley} : {}),
      })),
    },
  };
}
