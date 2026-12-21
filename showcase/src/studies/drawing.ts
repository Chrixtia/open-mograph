export type Pen = CanvasRenderingContext2D;

export const size = 1080;
export const tau = 2 * Math.PI;

// Integrate midpoints of an exposure centered on this frame. A running mean
// preserves flat colors for opaque art. Only the transparent 3D silhouette
// needs additive premultiplied samples, with 1 or 3 exposures (255 divides by 3).
export function expose(
  ctx: Pen,
  frame: number,
  angle: number,
  samples: number,
  sample: (t: number) => HTMLCanvasElement,
  transparent = false
) {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.globalCompositeOperation = transparent ? 'lighter' : 'source-over';
  for (let i = 0; i < samples; i++) {
    ctx.globalAlpha = 1 / (transparent ? samples : i + 1);
    const time = frame + ((i + 0.5) / samples - 0.5) * (angle / 360);
    ctx.drawImage(sample(time), 0, 0);
  }
  ctx.restore();
}

// Every frame is a fresh evaluation, including when rendered out of order.
export const random = (seed: number) => {
  let bits = seed;
  return () => {
    bits = (Math.imul(1664525, bits) + 1013904223) >>> 0;
    return bits / 4294967296;
  };
};

export function shape(ctx: Pen, fill: string | CanvasGradient, path: string) {
  ctx.fillStyle = fill;
  ctx.fill(new Path2D(path));
}

export function box(
  ctx: Pen,
  color: string | CanvasGradient,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 0
) {
  ctx.fillStyle = color;
  if (!r) ctx.fillRect(x, y, w, h);
  else {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
}

export function disc(ctx: Pen, color: string | CanvasGradient, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

export function gradient(ctx: Pen, start: number, end: number, colors: string[]) {
  const g = ctx.createLinearGradient(0, start, 0, end);
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
  return g;
}
