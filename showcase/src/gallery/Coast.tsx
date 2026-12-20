import React, {useLayoutEffect, useRef} from 'react';
import {lerpHexColor} from '../../../skills/open-mograph/scripts/kit/math';
import {coast} from './references/tokens.json';
import {period, stages, tau} from './shared';

function draw(ctx: CanvasRenderingContext2D, f: number) {
  const {second: dusk, third: night} = stages(f);
  const t = f / period;
  const phase = tau * t;
  const colors = coast.day.map((color, i) =>
    lerpHexColor(lerpHexColor(color, coast.dusk[i], dusk + night), coast.night[i], night),
  );
  const rect = (x: number, y: number, w: number, h: number, color: number) => {
    ctx.fillStyle = colors[color];
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const disc = (x: number, y: number, r: number, color: number) => {
    for (let i = -r; i <= r; i++) {
      const half = Math.round(Math.sqrt(r * r - i * i));
      rect(x - half, y + i, 2 * half + 1, 1, color);
    }
  };
  const sky: string[] = [];
  for (let y = 0; y < 69; y++) {
    const band = Math.floor(y / 35);
    ctx.fillStyle = lerpHexColor(colors[band], colors[band + 1], Math.floor((y % 35) / 5) / 7);
    sky.push(ctx.fillStyle);
    ctx.fillRect(0, y, 120, 1);
  }
  const sunY = 20 + dusk * 38 + 3 * Math.sin(phase);
  disc(81, sunY, 12, 4);
  if (night > 0) {
    ctx.globalAlpha = night;
    for (let i = -11; i <= 11; i++) {
      const y = Math.round(sunY - 4) + i;
      const half = Math.round(Math.sqrt(121 - i * i));
      ctx.fillStyle = sky[y];
      ctx.fillRect(86 - half, y, 2 * half + 1, 1);
    }
    for (let i = 0; i < 48; i++) {
      const x = (i * 47) % 120,
        y = (i * 37) % 53;
      if (Math.hypot(x - 81, y - sunY) < 15) continue;
      const glint = Math.sin(phase * 5 + i) > 0.85;
      rect(x, y, 1, 1, 4);
      if (glint) {
        rect(x - 1, y, 3, 1, 4);
        rect(x, y - 1, 1, 3, 4);
      }
    }
    ctx.globalAlpha = 1;
  }
  for (const [x, y] of [
    [3, 11],
    [50, 36],
    [102, 26],
    [85, 52],
    [-8, 44],
  ]) {
    const left = x + 7 * Math.sin(phase + y);
    rect(left, y, 28, 2, 3);
    rect(left + 4, y - 2, 17, 2, 3);
    rect(left + 10, y - 4, 8, 2, 3);
    rect(left + 3, y + 2, 31, 1, 2);
  }
  for (let x = 0; x < 120; x += 2) {
    const hill = Math.max(0, Math.abs(x - 72) * 0.35 + 2 * Math.sin(x * 0.24) + 1.3 * Math.sin(x * 0.72) - 3);
    rect(x, 68 - hill, 2, hill + 2, 8);
  }
  rect(0, 68, 120, 52, 6);
  rect(0, 68, 120, 1, 5);
  for (let i = 0; i < 155; i++) {
    const y = 69 + ((i * 17) % 50) + Math.sin(i * 6);
    const x = ((i * 43) % 123) - 3 + 4 * Math.sin(phase * 2 + i);
    rect(x, y, 2 + (i % 8), 1, i % 3 ? 5 : 7);
  }
  for (let i = 0; i < 38; i++) {
    const w = 2 + (9 + 8 * dusk) * (0.6 + 0.4 * Math.sin(i * 4 + phase * 5));
    rect(81 - w / 2 + 4 * Math.sin(i + phase * 3), 69 + i, w, 1, i % 3 ? 4 : 5);
  }
  // Headland and stepped, alternating bands of the light station.
  for (let x = 0; x < 79; x++) {
    const y = Math.round(69 + 0.18 * x + Math.max(0, x - 40) * 0.74 + 1.2 * Math.sin(x * 0.31));
    rect(x, y, 1, 120 - y, 12);
    rect(x, y, 1, 6 + 6 * Math.sin(x * 0.4), 11);
    rect(x, y - 3, 1, 5, 10);
    rect(x, y - 4, 1, 2, 9);
  }
  for (let j = 0; j < 41; j++) {
    const w = 6 + Math.floor(j / 9);
    rect(32 - w, 34 + j, 2 * w + 1, 1, 12);
    rect(33 - w, 34 + j, 2 * w - 1, 1, Math.floor(j / 9) % 2 ? 14 : 13);
    rect(32 - w, 34 + j, 4, 1, Math.floor(j / 9) % 2 ? 11 : 8);
  }
  for (const y of [39, 55, 69]) rect(32, y, 3, y === 69 ? 6 : 4, 12);
  rect(22, 32, 21, 3, 12);
  rect(25, 22, 15, 10, 12);
  rect(27, 24, 11, 7, 4);
  rect(32, 24, 1, 7, 12);
  for (let i = 0; i < 6; i++) rect(32 - i * 2, 16 + i, 1 + 4 * i, 1, 14);
  rect(22, 22, 21, 1, 12);
  rect(32, 12, 1, 5, 12);
  if (night > 0) {
    for (let x = 38; x < 120; x++) {
      const d = x - 38;
      ctx.globalAlpha = night * (0.72 - 0.006 * d);
      rect(x, 26 + d * (0.35 * Math.sin(phase * 4) - 0.11), 1, 3 + d * 0.22, 4);
    }
    ctx.globalAlpha = 1;
  }
  for (const [x, y, h] of [
    [1, 45, 26],
    [12, 54, 20],
    [51, 68, 14],
    [96, 105, 24],
    [115, 89, 40],
    [103, 100, 28],
  ]) {
    for (let j = 0; j < h; j++) {
      const w = Math.floor(j / 3) - (j % 6 < 2 ? 1 : 0);
      rect(x - w, y + j, 2 * w + 1, 1, 12);
    }
  }
  // Keep the gulls on opposite wing beats.
  for (const i of [0, 1, 2]) {
    const x = 52 + i * 8 + 12 * Math.sin(phase),
      y = 21 + 4 * Math.cos(phase * 2 + i) + 4 * i;
    rect(x, y, 2, 1, 12);
    const wing = Math.sin(phase * 6 + i) > 0 ? 1 : -1;
    rect(x - 2, y + wing, 2, 1, 12);
    rect(x + 2, y + wing, 2, 1, 12);
  }
}

export function Coast({f}: {f: number}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => draw(ref.current!.getContext('2d')!, f), [f]);
  return (
    <canvas
      ref={ref}
      width={120}
      height={120}
      style={{width: '100%', height: '100%', imageRendering: 'pixelated'}}
    />
  );
}
