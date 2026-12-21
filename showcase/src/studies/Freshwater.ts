import {clamp01, lerp, lerpHexColor} from '@open-mograph/math';
import {box, disc, shape, size, tau, type Pen} from './drawing';
import {Freshwater as c} from './references/tokens.json';

export const units = 100 / c.freshPercent;
export const featured = 11;
export type Drop = {offset: number; squash: number; fill: number};
export type WaterPose = {
  phase: number;
  waterline: number;
  globe: number;
  question: boolean;
  intro: number;
  answer: number;
  accent: number;
  ring: number;
  drops: Drop[];
};

// Longitude and latitude share a tilt. The front-facing meridians are
// projected separately, so the sphere can turn without shearing its outline.
function globe(ctx: Pen, x: number, y: number, r: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  disc(ctx, c.accent, 0, 0, r);
  ctx.clip();
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = r * 0.017;
  for (let i = 0; i < 9; i++) {
    let a = ((i * Math.PI) / 9 + angle) % Math.PI;
    ctx.beginPath();
    for (let j = 0; j <= 48; j++) {
      const lat = (Math.PI * j) / 48;
      ctx.lineTo(r * Math.cos(a) * Math.sin(lat), r * Math.cos(lat));
    }
    ctx.stroke();
  }
  for (let i = -4; i <= 4; i++) {
    const h = r * Math.sin(i * 0.29);
    box(ctx, c.ink, -r, h - r * 0.008, 2 * r, r * 0.016);
  }
  ctx.restore();
}

function water(ctx: Pen, p: WaterPose) {
  // Layered wave crests act as a travelling matte over the question.
  const layers = [c.pale, c.blue, c.paper, c.blue, c.ink, c.blue, c.pale, c.paper];
  for (let i = 0; i < layers.length; i++) {
    const h = p.waterline + [0, 38, 102, 121, 204, 252, 268, 311][i];
    if (h - 100 > size) continue;
    ctx.fillStyle = layers[i];
    ctx.beginPath();
    ctx.moveTo(-4, size + 4);
    for (let x = -4; x <= size + 4; x += 4) {
      const a = x * 0.006 + p.phase + i * 0.6;
      const b = x * 0.012 - p.phase * 0.75 - i * 0.14;
      ctx.lineTo(x, h + 52 * Math.sin(a) + 26 * Math.cos(b));
    }
    ctx.lineTo(size + 4, size + 4);
    ctx.fill();
    if (i !== 1 && i !== 5) continue;
    ctx.strokeStyle = c.paper;
    ctx.lineWidth = 2;
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      for (let x = -4; x <= size + 4; x += 4) {
        const a = x * 0.006 + p.phase + i * 0.6;
        const b = x * 0.012 - p.phase * 0.75 - i * 0.14;
        ctx.lineTo(x, h + 10 + j * 8 + 52 * Math.sin(a) + 26 * Math.cos(b));
      }
      ctx.stroke();
    }
  }
}

function type(
  ctx: Pen,
  words: string,
  x: number,
  baseline: number,
  fontSize: number,
  color: string,
  weight = 780
) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + fontSize + 'px "' + c.display + '"';
  ctx.letterSpacing = -fontSize * 0.067 + 'px';
  ctx.fillText(words, x, baseline);
}

function grid(ctx: Pen, p: WaterPose) {
  const shapePath = new Path2D('M0 -51 C-7 -32 -37 -9 -37 13 A37 37 0 0 0 37 13 C37 -9 7 -32 0 -51Z');
  p.drops.forEach(({offset, squash, fill}, i) => {
    if (fill <= 0) return;
    const selected = i === featured;
    const x = 134 + (i % c.columns) * 116,
      y = 421 + Math.floor(i / c.columns) * 132;
    ctx.save();
    ctx.translate(x, y + offset);
    ctx.scale(fill * (1 + squash), fill * (1 - squash));
    ctx.fillStyle = lerpHexColor(c.blue, selected ? c.accent : '#729bf2', p.accent);
    ctx.fill(shapePath);
    shape(ctx, c.paper, 'M-23 5 Q-20 22 -8 30 Q-28 28 -27 10 Q-26 5 -23 5 Z');
    if (selected && p.accent > 0) {
      ctx.lineWidth = 4 * p.accent;
      ctx.strokeStyle = c.ink;
      ctx.stroke(shapePath);
      ctx.save();
      ctx.globalAlpha = Math.sin(p.ring * Math.PI);
      ctx.strokeStyle = c.accent;
      ctx.beginPath();
      ctx.arc(0, 0, lerp(33, 73, p.ring), 0, tau);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });
}

export function drawFreshwater(ctx: Pen, p: WaterPose) {
  box(ctx, c.paper, 0, 0, size, size);
  if (p.question) {
    box(ctx, c.ink, 0, 0, size, size);
    globe(ctx, 770 + p.globe * 52, 669 - p.globe * 50, 192, p.phase * 0.2);
    type(ctx, 'How much of', 65, 205, 145, c.paper);
    type(ctx, 'Earth’s water', 65, 344, 145, c.paper);
    type(ctx, 'is fresh?', 65, 483, 145, c.pale);
    water(ctx, p);
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size, 340);
  ctx.clip();
  const shift = (1 - p.intro) * 320;
  type(ctx, 'All water', 68, 163 + shift, 133, c.ink);
  type(ctx, 'on Earth', 68, 287 + shift, 133, c.ink);
  globe(ctx, 868, 186 + shift, 113, p.phase * 0.23);
  ctx.translate(0, -Math.round(355 * (1 - p.answer)));
  type(ctx, 'About', 83, 90, 48, c.ink, 620);
  type(ctx, c.freshPercent + '%', 65, 289, 239, c.ink, 810);
  type(ctx, 'of Earth’s', 659, 136, 74, c.ink, 675);
  type(ctx, 'water', 659, 213, 74, c.ink, 675);
  type(ctx, 'is fresh.', 659, 290, 74, c.accent, 775);
  ctx.restore();
  grid(ctx, p);
  if (p.waterline < size + 100) water(ctx, p);
}
