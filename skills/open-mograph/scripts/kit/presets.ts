import type {StoryboardDoc} from './storyboard';
import type {Pose} from './director';
export const editions = ['FluidInterface', 'ProductPulse', 'Velocity'] as const;
export type Edition = (typeof editions)[number];
export function premiumBoard(
  id: Edition,
  fps = 60,
  seconds = id === 'Velocity' ? 10 : id === 'ProductPulse' ? 15 : 12,
): StoryboardDoc {
  const vertical = id === 'Velocity',
    metal = id === 'ProductPulse';
  const black = '#131412',
    paper = '#f6f5ec',
    green = '#c1ff55',
    red = '#ff4326';
  const keys: Pose[] = [];
  const frame = (beat: number) => Math.round((beat * seconds * fps) / 16);
  function key(
    beat: number,
    state: string,
    w: number,
    h: number,
    r: number,
    fill: string,
    sound: Pose['sound'],
    x = 0,
    y = 0,
    angle = 0,
    transition?: Pose['transition'],
  ) {
    const f = frame(beat);
    keys.push({
      frame: f,
      ...(transition && {transition}),
      state,
      w,
      h,
      r,
      fill,
      sound,
      x,
      y,
      angle,
      duration: beat
        ? Math.min(f - keys[keys.length - 1].frame, Math.round(fps * (w > 500 ? 0.33 : 0.24)))
        : 0,
    });
  }
  if (vertical) {
    key(0, 'dot', 105, 105, 60, black, 'silent', -290, 335);
    key(0.7, 'bar', 170, 720, 90, black, 'pop', 0, 0, 32);
    key(1.6, 'bars', 720, 720, 0, red, 'snap');
    key(2.6, 'MOVE', 830, 380, 0, paper, 'impact', 0, 0, -9, 'wipe');
    key(3.7, 'stripe', 820, 90, 50, black, 'tick', 0, 160, -9);
    key(4.5, 'dot', 630, 630, 315, black, 'pop');
    key(5.6, 'target', 780, 780, 390, black, 'glass');
    key(6.7, 'FASTER', 840, 300, 0, paper, 'snap', 0, 0, 9);
    key(7.8, 'bars', 790, 780, 0, red, 'tick', 0, 0, 90);
    key(8.8, 'bar', 150, 840, 85, black, 'pop', 0, 0, 115);
    key(9.7, 'dot', 165, 165, 90, black, 'snap', -310, -300);
    key(10.4, 'dot', 210, 210, 105, black, 'pop', 300, 200);
    key(11.4, 'target', 760, 760, 380, black, 'impact');
    key(12.6, 'GO', 760, 490, 0, paper, 'snap', 0, 0, -8);
    key(14, 'Velocity', 790, 210, 105, black, 'chime');
  } else if (metal) {
    key(0, 'glint', 30, 560, 16, '#a8a8a8', 'silent', -200, 0, 35);
    key(0.65, 'disc', 660, 660, 330, black, 'snap');
    key(1.4, 'dial', 970, 970, 490, black, 'glass', 140, 150, 0, 'optical');
    key(2.4, 'dial', 550, 550, 275, black, 'tick', 0, 0, -60);
    key(3.3, 'shell', 570, 800, 285, '#bbbcbf', 'impact');
    key(4.2, 'shell', 500, 730, 250, '#bbbcbf', 'tick', 0, 0, 18);
    key(5.1, 'speaker', 540, 790, 270, '#bbbcbf', 'pop', 0, 0, -8);
    key(6.2, 'speaker', 840, 1230, 420, '#bbbcbf', 'snap', -60, 210);
    key(7.2, 'speaker', 840, 1230, 420, '#bbbcbf', 'tick', 60, -210);
    key(8.1, 'disc', 640, 640, 320, black, 'glass');
    key(9.1, 'dial', 760, 760, 380, black, 'impact');
    key(10.2, 'shell', 460, 700, 230, '#bbbcbf', 'snap', 0, 0, 90);
    key(11.3, 'speaker', 520, 780, 260, '#bbbcbf', 'pop', 0, 0, 90);
    key(12.5, 'speaker', 460, 690, 230, '#bbbcbf', 'tick', 0, 0, 0);
    key(14, 'speaker', 360, 540, 180, '#bbbcbf', 'chime', 0, -95);
  } else {
    key(0, 'cursor', 96, 112, 0, black, 'silent', -305, 215, -14);
    key(0.65, 'cursor', 130, 150, 0, black, 'tick');
    key(1.3, 'plus', 190, 190, 95, black, 'pop');
    key(2.3, 'Search', 770, 154, 77, '#ffffff', 'snap');
    key(3.4, 'Orbit', 770, 154, 77, '#ffffff', 'tick');
    key(4.4, 'album', 650, 650, 68, green, 'impact', 0, 0, 0, 'iris');
    key(5.5, 'player', 760, 320, 68, black, 'pop', 0, 0, 0, 'split');
    key(6.6, 'wave', 820, 230, 115, black, 'snap');
    key(7.5, 'wave', 540, 530, 90, black, 'tick');
    key(8.6, 'equalizer', 820, 590, 60, black, 'glass');
    key(9.7, 'equalizer', 620, 620, 310, black, 'pop', 0, 0, -12);
    key(10.8, 'album', 630, 630, 315, green, 'impact');
    key(11.8, 'plus', 170, 170, 85, black, 'snap', 0, 0, 90);
    key(12.7, 'mark', 380, 380, 190, black, 'pop');
    key(14, 'Orbit.', 720, 248, 124, black, 'chime');
  }
  const durationInFrames = frame(16),
    width = 1080,
    height = vertical ? 1920 : 1080;
  return {
    title: id,
    fps,
    width,
    height,
    durationInFrames,
    styleId: vertical ? '07-vertical-shorts-reels' : metal ? '03-3d-commercial-product' : '01-os-bento-ui',
    palette: {core: [black, paper], accent: vertical ? red : metal ? '#ff6121' : green},
    brief: {
      fps,
      canvas: {width, height},
      motionBudget: 'continuous',
      register: vertical ? 'expressive-pop' : 'clean-ui',
    },
    motion: {
      profile: 'premium-morph',
      sharedElement: id,
      finish: metal ? 'cinematic' : vertical ? 'expressive' : 'clean',
      sound: 'tactile',
      keys,
    },
    scenes: [0, 4, 8, 12].map((b, i) => ({
      id: 'act' + i,
      startFrame: frame(b),
      durationInFrames: frame(4 + b) - frame(b),
      heroSurface: id + ' ' + keys.find((k) => k.frame >= frame(b))!.state + ' ' + i,
      interactionMechanic: [
        'acquire silhouette',
        'expand into controls',
        'change aspect and rhythm',
        'resolve identity',
      ][i],
      bridgeOut:
        i < 3
          ? 'Continue ' + id + ' geometry into ' + keys.find((k) => k.frame >= frame(b + 4))!.state
          : undefined,
    })),
  };
}
