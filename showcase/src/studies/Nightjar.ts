import {clamp01, lerp, lerpHexColor as mix} from '@open-mograph/math';
import {box, disc, gradient, random, shape, size, tau, type Pen} from './drawing';
import {Nightjar as c} from './references/tokens.json';

export type RailPose = {
  distance: number;
  head: number;
  zoom: number;
  night: number;
  dawn: number;
  sky: number;
  title: string;
  reveal: number;
};

// Both badges use the same forked silhouette. The glint sits in the wing's cutout.
function wing(ctx: Pen, x: number, y: number, scale: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  shape(
    ctx,
    color,
    'M-78 17 Q-34 10 -20 0 Q-43 -11 -64 -38 C-19 -26 -14 -22 6 -6 Q19 -10 27 -8 L43 -2 L25 -1 Q14 9 -8 12 Q-29 14 -64 27 L-38 15 Z'
  );
  shape(ctx, color, 'M-7 -8 C19 -29 46 -26 75 -45 Q61 -23 29 -14 Q14 -12 6 -7 Z');
  shape(ctx, color, 'M-64 -19 L-34 -10 L-23 -3 Q-46 -9 -64 -19');
  ctx.restore();
}

type Theme = (dusk: string, night: string, dawn: string) => string;
function sky(ctx: Pen, p: RailPose, tint: Theme) {
  const rnd = random(428);
  const colors = c.dusk.map((v, i) => tint(v, c.night[i], c.dawn[i]));
  box(ctx, gradient(ctx, 0, 660, colors), 0, 0, size, 690);
  const sunX = lerp(790, 295, clamp01(p.dawn * 2.5));
  const sunY = 455 + p.night * 398 - p.dawn * 475;
  const light = (x: number, y: number, r: number, rgb: string) => {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
    halo.addColorStop(0, rgb);
    halo.addColorStop(1, rgb.slice(0, 7) + '00');
    disc(ctx, halo, x, y, r);
  };
  light(sunX, sunY, 464, '#ffb24cb3');
  disc(ctx, '#fff1ba', sunX, sunY, 146);
  const dark = p.night * (1 - p.dawn);
  for (let i = 0; i < 178; i++) {
    const x = ((rnd() * 1400 - p.distance * 0.025 + 1400) % 1400) - 80;
    const y = rnd() * 450;
    const r = 0.45 + 1.65 * rnd() ** 4;
    ctx.globalAlpha = dark * (0.42 + 0.54 * Math.cos(i * 33 + p.sky * 16) ** 2);
    disc(ctx, c.cream, x, y, r);
    if (r > 1.8) {
      box(ctx, c.cream, x - 0.6, y - r * 3, 1.2, r * 6);
      box(ctx, c.cream, x - r * 2, y - 0.6, r * 4, 1.2);
    }
  }
  const mx = 750 - p.sky * 430,
    my = 249 + 680 * (1 - dark);
  ctx.globalAlpha = clamp01(dark * 2);
  light(mx, my, 272, '#c6bffe54');
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(-0.34);
  // Two circular arcs, so the sky shows through the dark side of the crescent.
  shape(ctx, '#fff8db', 'M0 -104 A104 104 0 1 0 104 0 A84 84 0 0 1 0 -104 Z');
  ctx.restore();
  shape(ctx, c.cream, `M${mx + 44} ${my - 108} q1 28 23 31 q-22 3 -23 31 q-2 -28 -23 -31 q21 -3 23 -31`);
  for (let i = 0; i < 27; i++) {
    const x = ((rnd() * 1700 - p.distance * (0.04 + i * 0.0017) + 1700) % 1700) - 330;
    const y = 288 + rnd() * 285;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.6 + 1.9 * rnd(), 0.4 + rnd());
    ctx.globalAlpha = 0.12 + 0.26 * rnd();
    shape(
      ctx,
      i % 3 ? colors[3] : colors[1],
      'M-95 2 L-49 -1 Q-38 -5 -26 -4 Q-8 -18 18 -6 Q40 -5 43 -1 L108 1 L5 5 Z'
    );
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function mountains(ctx: Pen, p: RailPose, tint: Theme) {
  // Jagged crests with a split into light and shade at each peak.
  const back = tint('#ca6461', '#4b5192', '#e88a76');
  const face = tint('#fc9d73', '#8386b7', '#ae6472');
  const shade = tint('#934362', '#393969', '#ffc790');
  const snow = tint('#ffdbad', '#b5bee6', '#fff8da');
  const peaks = [
    [-190, 390],
    [88, 325],
    [266, 488],
    [473, 401],
    [570, 444],
    [810, 541],
    [1060, 352],
    [1240, 424],
    [1480, 330],
  ];
  ctx.save();
  ctx.translate(-p.distance * 0.13, 0);
  const rnd = random(54);
  function ridge(x: number, y: number, to: number, top: number) {
    let path = '';
    for (let step = 1; step < 32; step++) {
      const t = step / 32;
      path += ' L' + lerp(x, to, t) + ' ' + (lerp(y, top, t) + (rnd() - 0.5) * 16 + Math.sin(t * 11) * 8);
    }
    return path + ' L' + to + ' ' + top;
  }
  for (const [x, y] of peaks) {
    const left = ridge(x - 285, 675, x, y);
    const right = ridge(x, y, x + 350, 678);
    shape(ctx, back, 'M' + (x - 285) + ' 675' + left + right + 'Z');
    ctx.save();
    ctx.clip(new Path2D('M' + (x - 285) + ' 675' + left + right + 'Z'));
    ctx.translate(x, y);
    ctx.scale(x < 640 ? 1 : -1, 1);
    shape(ctx, face, 'M0 0 L320 0 L320 310 L145 154 L186 222 L70 91 L63 51 L31 40 L45 83 L2 38 Z');
    shape(ctx, shade, 'M0 0 L-19 82 L-63 99 L-132 225 L-115 174 L-214 270 L-293 49 Z');
    if (y < 460) {
      shape(
        ctx,
        snow,
        'M-96 2 L0 -11 L127 30 L114 93 L61 52 L63 64 L25 29 L23 37 L2 5 L-17 33 L-13 17 L-54 67 L-42 37 L-102 103 Z'
      );
      shape(ctx, snow, 'M-18 51 L-45 99 L-67 112 L-38 75 Z M61 84 L91 107 L86 115 Z');
    }
    ctx.restore();
  }
  ctx.restore();
  const mist = gradient(ctx, 470, 646, ['#ffd6a000', tint('#ff9976', '#927fbd', '#ffcf9c')]);
  box(ctx, mist, 0, 470, size, 185);
}

function pine(ctx: Pen, x: number, y: number, h: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h / 100, h / 100);
  shape(
    ctx,
    color,
    'M0 -100 L-8 -70 L-5 -72 L-14 -53 L-8 -55 L-19 -34 L-10 -37 L-23 -11 L-3 -15 L-2 2 L2 2 L3 -15 L22 -11 L10 -35 L18 -32 L7 -56 L13 -53 L4 -74 L8 -70 Z'
  );
  ctx.restore();
}

function valley(ctx: Pen, p: RailPose, tint: Theme) {
  const dark = p.night * (1 - p.dawn);
  for (let i = 0; i < 3; i++) {
    const dist = p.distance * (0.18 + i * 0.09);
    const color = [
      tint('#9f465f', '#363768', '#bc6871'),
      tint('#753151', '#252950', '#8d4b62'),
      tint('#49213e', '#1d2047', '#5e324d'),
    ][i];
    const rnd = random(712 + i);
    ctx.beginPath();
    ctx.moveTo(-dist, 678);
    for (let x = 0; x < 1880; x += 4) {
      const y =
        535 +
        i * 47 +
        Math.sin(x * 0.006 + i * 1.3) * 41 +
        Math.sin(x * 0.015 + i) * 11 +
        Math.sin(x * 0.04) * 5;
      ctx.lineTo(x - dist, y);
      if (i) pine(ctx, x - dist, y + 5, 4 + rnd() * (i === 1 ? 18 : 28), color);
    }
    ctx.lineTo(1880 - dist, 678);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const shore = tint('#3d1735', '#151739', '#552c43');
  const lake = gradient(ctx, 650, 1080, [
    tint('#ffbb84', '#9187bf', '#ffc890'),
    tint('#aa4769', '#333972', '#c56667'),
    tint('#471e45', '#161936', '#703951'),
  ]);
  box(ctx, lake, 0, 649, size, 450);
  const rnd = random(535);
  for (let group = 0; group < 4; group++) {
    const tx = group * 558 + 165 - p.distance * 0.37;
    for (let j = 0; j < 40; j++) {
      const x = tx + rnd() * 232 - 116,
        w = 9 + rnd() * 16;
      const h = 6 + rnd() * 20 + (j === 19 ? 34 : 0);
      const y = 651 - h;
      box(ctx, j % 7 ? shore : '#9d5264', x, y, w, h);
      shape(ctx, shore, `M${x - 2} ${y + 1} l${w / 2 + 2} ${j === 19 ? -27 : -8} L${x + w + 2} ${y + 1}Z`);
      if (j % 3) {
        ctx.globalAlpha = 0.28 + dark * 0.72;
        box(ctx, c.brass, x + 2, y + 4, 3, 5);
        box(ctx, c.cream, x + w - 6, y + 4, 3, 5);
        ctx.globalAlpha = 1;
      }
    }
  }
  box(ctx, shore, 0, 649, size, 6);
  const reflection = lerp(790, 295, clamp01(p.dawn * 2.5));
  for (let i = 0; i < 540; i++) {
    const y = 656 + rnd() * 450;
    const x = rnd() * size + Math.sin(p.sky * 34 + i) * 9;
    const distance = Math.abs(x - lerp(reflection, 750 - 430 * p.sky, dark));
    const glint = clamp01((rnd() * 184 - distance) / 32 + 0.5);
    ctx.globalAlpha = 0.1 + 0.6 * rnd();
    box(ctx, mix(shore, c.cream, glint), x, y, 3 + rnd() * (46 + glint * 34), 1 + rnd() * 2);
  }
  ctx.globalAlpha = 1;
}

function bridge(ctx: Pen, d: number, tint: Theme) {
  const ink = tint('#31152f', '#110f2c', '#40213b');
  const light = tint('#77304b', '#292547', '#8d4355');
  const step = 268;
  for (let x = -step - (d % step); x < 1600; x += step) {
    ctx.save();
    ctx.translate(x, 0);
    const arch = new Path2D('M-2 19 H270 V530 H248 V177 A114 114 0 0 0 20 177 V530 H-2 Z');
    ctx.fillStyle = ink;
    ctx.fill(arch);
    ctx.strokeStyle = light;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(134, 177, 122, Math.PI, tau);
    ctx.stroke();
    box(ctx, light, 0, 84, 7, 446);
    box(ctx, light, -26, 172, 53, 5);
    box(ctx, light, 125, 49, 18, 16);
    box(ctx, light, 0, 27, step, 3);
    ctx.restore();
  }
  box(ctx, ink, -5, 7, 1600, 17);
  box(ctx, c.brass, -5, 6, 1600, 1);
  box(ctx, ink, -5, 0, 1600, 4);
  for (let x = -d % 18; x < 1606; x += 18) box(ctx, ink, x, 2, 8, 7);
}

function train(ctx: Pen, front: boolean, dark: number) {
  const w = 326;
  for (const at of [-283, -62]) {
    disc(ctx, c.ink, at, -7, 7);
    disc(ctx, c.ink, at + 18, -7, 7);
    for (const offset of [0, 18]) {
      disc(ctx, '#533349', at + offset, -7, 5.5);
      disc(ctx, '#17132a', at + offset, -7, 3.8);
      disc(ctx, '#ba795f', at + offset, -7, 1.3);
    }
    box(ctx, '#17132a', at - 9, -13, 46, 6, 2);
  }
  box(ctx, c.ink, -w - 4, -57, 18, 44, 2);
  const shell = new Path2D(
    front
      ? 'M-321 -75 H-121 C-65 -75 -59 -54 -25 -40 Q0 -28 0 -17 Q0 -9 -29 -9 H-321 Q-325 -9 -325 -13 V-70 Q-325 -75 -321 -75'
      : 'M-321 -75 H-5 Q-1 -75 -1 -70 V-13 Q-1 -9 -5 -9 H-321 Q-325 -9 -325 -13 V-70 Q-325 -75 -321 -75'
  );
  ctx.save();
  ctx.clip(shell);
  box(ctx, gradient(ctx, -75, -9, ['#ffefbe', '#dea76d', '#fff1d0', '#ffd495']), -w, -75, w, 70);
  box(ctx, gradient(ctx, -70, -11, ['#6c3446', '#381731', '#2e1429', '#a13639']), -w, -70, w, 59);
  box(ctx, '#c78455', -w, -67, w, 1);
  box(ctx, '#d28456', -w, -33, w, 1.5);
  box(ctx, '#e55f38', -w, -23, w, 5);
  box(ctx, '#22152c', -w, -14, w, 8);
  for (let j = 0; j < (front ? 5 : 10); j++) {
    const x = -310 + j * 29;
    const glow = gradient(ctx, -60, -35, ['#ff9b50', '#fff5b8', '#ffc065']);
    box(ctx, '#171229', x - 1, -61, 24, 24, 4);
    ctx.globalAlpha = 0.7 + dark * 0.3;
    box(ctx, glow, x, -60, 22, 21, 3);
    ctx.globalAlpha = 1;
    box(ctx, '#de6745', x + 1, -59, 3 + (j % 4), 19, 1);
    box(ctx, '#672d3e', x + 18, -60, 1, 21);
    box(ctx, '#812f37', x, -43, 22, 3, 1);
    if (j % 3 !== 1) {
      ctx.save();
      ctx.translate(x + 10, -43);
      ctx.scale(j % 2 ? 1 : -1, 1);
      shape(ctx, '#622c3e', 'M-6 4 V2 Q-6 -1 -2 -2 C-9 -11 5 -14 3 -7 L4 -5 L3 -5 Q3 -3 1 -3 V-2 Q6 -2 6 4Z');
      ctx.restore();
    }
  }
  for (let i = 0; i < 7; i++) box(ctx, '#34172e', -231 + i * 8, -30, 5.8, 3, 1);
  if (front) {
    shape(ctx, '#edd29f', 'M-95 -69 H-33 L-5 -44 L-56 -43 Q-73 -43 -80 -51Z');
    shape(ctx, '#241832', 'M-89 -67 H-34 L-9 -46 L-55 -46 Q-70 -46 -77 -53Z');
    shape(ctx, '#ffc08f69', 'M-80 -64 L-47 -64 L-29 -51 L-62 -52 Z');
    wing(ctx, -124, -50, 0.35, c.brass);
    shape(ctx, c.cream, 'M-38 -35 L-7 -37 L-6 -29 L-20 -28 Q-32 -28 -38 -35Z');
    box(ctx, '#c47647', -164, -67, 0.6, 49);
    box(ctx, '#c47647', -92, -67, 0.6, 37);
    box(ctx, '#ffcb8e', -98, -44, 4, 0.8, 0.4);
    shape(ctx, '#ffffff38', 'M-72 -64 L-61 -64 L-43 -51 H-54 Z M-58 -64 H-55 L-37 -51 H-40 Z');
    shape(ctx, '#ea946c', 'M-92 -33 Q-12 -34 -7 -38 L-8 -35 Q-21 -30 -92 -31 Z');
    shape(ctx, c.body, 'M-325 -19 Q-98 -13 -18 -26 L-9 -20 L-78 -12 H-325Z');
  }
  ctx.restore();
  if (front) {
    const beam = ctx.createLinearGradient(-18, -34, 142, -34);
    beam.addColorStop(0, '#fff9c480');
    beam.addColorStop(1, '#fff0ad00');
    shape(ctx, beam, 'M-19 -36 L145 -65 V1 L-19 -30 Z');
    const halo = ctx.createRadialGradient(-20, -33, 0, -20, -33, 28);
    halo.addColorStop(0, '#fffabb');
    halo.addColorStop(1, '#ffb34a00');
    disc(ctx, halo, -20, -33, 28);
  }
}

// A stationary lithographic texture avoids introducing temporal noise.
let paper: HTMLCanvasElement | undefined;
function grain(ctx: Pen) {
  if (!paper) {
    paper = document.createElement('canvas');
    paper.width = paper.height = 512;
    const source = paper.getContext('2d')!;
    const pixels = source.createImageData(512, 512);
    const rnd = random(67);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = rnd() * 255;
      pixels.data.set([n, n, n, 255], i);
    }
    source.putImageData(pixels, 0, 0);
  }
  ctx.globalAlpha = 0.065;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(paper, 'repeat')!;
  ctx.fillRect(0, 0, size, size);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

export function drawNightjar(ctx: Pen, p: RailPose) {
  const tint: Theme = (a, b, d) => mix(mix(a, b, p.night), d, p.dawn);
  sky(ctx, p, tint);
  mountains(ctx, p, tint);
  valley(ctx, p, tint);
  ctx.save();
  ctx.translate(0, 716 + 42 * p.zoom);
  ctx.scale(p.zoom, p.zoom);
  bridge(ctx, p.distance + (size / 2) * (1 - 1 / p.zoom), tint);
  ctx.translate(p.head / p.zoom, 0);
  for (let i = 0; i < 6; i++) {
    train(ctx, i === 0, p.night * (1 - p.dawn));
    ctx.translate(-326, 0);
  }
  ctx.restore();
  const near = tint('#24132a', '#0c0e24', '#291a35');
  const rnd = random(555);
  for (let i = 0; i < 152; i++) {
    const x = ((((i * 18 - 2.24 * p.distance + 96) % 2736) + 2736) % 2736) - 96;
    const h = 32 + 104 * rnd() + Math.max(0, Math.cos(i / 7)) * 135;
    pine(ctx, x, 1120, h, near);
  }
  grain(ctx);
  const mark = p.title === 'Nightjar';
  const color = p.dawn > 0.5 ? c.ink : c.cream;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size, mark ? 405 : 272);
  ctx.clip();
  ctx.translate(540, (1 - p.reveal) * 224);
  ctx.globalAlpha = clamp01(p.reveal * 2);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.font = (mark ? '206px ' : 'italic 133px ') + '"' + c.display + '"';
  ctx.letterSpacing = mark ? '-7px' : '-3px';
  ctx.fillText(p.title, 0, mark ? 291 : 206);
  if (mark) {
    wing(ctx, 7, 93, 0.93, color);
    ctx.font = '600 25px "Inter Variable"';
    ctx.letterSpacing = '8px';
    ctx.fillText('OVERNIGHT RAIL', 5, 379);
  }
  ctx.restore();
}
