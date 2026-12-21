export type Pen = CanvasRenderingContext2D;

export const size = 1080;
export const tau = 2 * Math.PI;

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

export function box(ctx: Pen, color: string | CanvasGradient, x: number, y: number, w: number, h: number, r = 0) {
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
