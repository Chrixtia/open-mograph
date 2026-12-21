import '../fonts';
import React, {useLayoutEffect, useRef} from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {useWaitForFonts} from '@open-mograph/fonts';
import {expose, size, type Pen} from './drawing';
import {drawNightjar, type RailPose} from './Nightjar';
import {drawFreshwater, units, type WaterPose} from './Freshwater';
import {Cadence} from './Cadence';
import type {InstrumentPose} from './instrument';
import {cadence, duration, fps, freshwater, nightjar} from './timing';
import briefs from './briefs.json';

const hardware: InstrumentPose[] = [
  {
    tilt: -0.73,
    turn: 0.55,
    roll: -0.38,
    field: 3.6,
    x: 0.07,
    y: 1.5,
    lower: 0,
    light: -4,
    dial: 1.3,
    step: 0,
    keys: [1, 0, 0, 0],
    title: 0,
  },
  {
    tilt: -0.52,
    turn: 0.46,
    roll: -0.31,
    field: 7.1,
    x: 0,
    y: 0,
    lower: 0,
    light: 2,
    dial: -1.14,
    step: 0,
    keys: [1, 0, 0, 0],
    title: 0,
  },
  {
    tilt: -0.55,
    turn: -0.22,
    roll: 0.34,
    field: 4.18,
    x: 0,
    y: -0.7,
    lower: 0,
    light: -2,
    dial: -0.98,
    step: 4,
    keys: [0, 1, 0, 0],
    title: 0,
  },
  {
    tilt: -0.35,
    turn: -1.09,
    roll: 0.42,
    field: 7.68,
    x: 0,
    y: 0,
    lower: 0,
    light: -3,
    dial: -0.98,
    step: 8,
    keys: [0, 0, 1, 0],
    title: 0,
  },
  {
    tilt: 0,
    turn: 0,
    roll: 0,
    field: 9.36,
    x: 0,
    y: 0,
    lower: 121,
    light: -4,
    dial: -0.98,
    step: 11,
    keys: [0, 0, 0, 1],
    title: 1,
  },
];

function row(portion: number) {
  return Array.from({length: units}, (_, i) => ({
    offset: 0,
    squash: 0,
    fill: i < units * portion ? 1 : 0,
  }));
}
const water: WaterPose[] = [
  {phase: 0, waterline: 740, globe: 0, question: true, intro: 0, answer: 0, accent: 0, ring: 0, drops: []},
  {
    phase: 3.4,
    waterline: 391,
    globe: 0.94,
    question: true,
    intro: 0,
    answer: 0,
    accent: 0,
    ring: 0,
    drops: [],
  },
  {
    phase: 5,
    waterline: 850,
    globe: 0,
    question: false,
    intro: 1,
    answer: 0,
    accent: 0,
    ring: 0,
    drops: row(0.6),
  },
  {
    phase: 6,
    waterline: 1250,
    globe: 0,
    question: false,
    intro: 1,
    answer: 0,
    accent: 0,
    ring: 0,
    drops: row(1),
  },
  {
    phase: 7,
    waterline: 1250,
    globe: 0,
    question: false,
    intro: 0,
    answer: 1,
    accent: 1,
    ring: 1,
    drops: row(1),
  },
];

const rail: RailPose[] = [
  {distance: 0, head: 865, zoom: 3.5, night: 0, dawn: 0, sky: 0, title: 'Leave at dusk.', reveal: 1},
  {distance: 415, head: 765, zoom: 1.8, night: 0.45, dawn: 0, sky: 0.26, title: '', reveal: 0},
  {distance: 804, head: 681, zoom: 0.98, night: 1, dawn: 0, sky: 0.45, title: '', reveal: 0},
  {
    distance: 1236,
    head: 922,
    zoom: 1.12,
    night: 1,
    dawn: 0.91,
    sky: 0.71,
    title: 'Arrive at dawn.',
    reveal: 1,
  },
  {distance: 1500, head: 1538, zoom: 1, night: 1, dawn: 1, sky: 1, title: 'Nightjar', reveal: 1},
];

function Drawing({draw}: {draw: (ctx: Pen) => void}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d', {willReadFrequently: true})!;
    ctx.save();
    draw(ctx);
    ctx.restore();
  }, [draw]);
  return <canvas ref={ref} width={size} height={size} />;
}

function Lookbook() {
  const f = useCurrentFrame();
  const ready = useWaitForFonts();
  if (!ready) return null;
  if (f >= 10) return <Cadence pose={hardware[f - 10]} />;
  return <Drawing draw={(ctx) => (f < 5 ? drawNightjar(ctx, rail[f]) : drawFreshwater(ctx, water[f - 5]))} />;
}

function Film({id, control}: {id: string; control: boolean}) {
  const f = useCurrentFrame();
  const buffer = useRef<HTMLCanvasElement | null>(null);
  const ready = useWaitForFonts();
  if (!ready) return null;
  if (id === 'Cadence')
    return <Cadence frame={f} pose={cadence(f, control)} sample={(t) => cadence(t, control)} />;
  const isRail = id === 'Nightjar';
  const draw = (ctx: Pen, t: number) => {
    if (isRail) drawNightjar(ctx, nightjar(t, control));
    else drawFreshwater(ctx, freshwater(t, control));
  };
  return (
    <Drawing
      draw={(ctx) => {
        if (!isRail && (f < 115 || f > 214)) return draw(ctx, f);
        if (!buffer.current) {
          buffer.current = document.createElement('canvas');
          buffer.current.width = buffer.current.height = size;
        }
        const surface = buffer.current;
        // Keep the repeated canvas readbacks in software on headless renderers.
        const offscreen = surface.getContext('2d', {willReadFrequently: true})!;
        expose(ctx, f, isRail ? 160 : 80, isRail ? 5 : 9, (t) => {
          offscreen.save();
          draw(offscreen, t);
          offscreen.restore();
          return surface;
        });
      }}
    />
  );
}

const canvas = {width: size, height: size, fps};
registerRoot(() => (
  <>
    <Composition id="StudyStills" component={Lookbook} durationInFrames={15} {...canvas} />
    {briefs.map(({id}) => (
      <Composition
        key={id}
        id={id}
        component={Film}
        defaultProps={{id, control: false}}
        durationInFrames={duration}
        {...canvas}
      />
    ))}
  </>
));
