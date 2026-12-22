// Each study draws at 1080 design units. Raster measurements use actual output pixels.
const {sin, cos, abs, floor, sqrt, PI, pow, exp, min, max} = Math;
const tau = PI * 2;
const {decodeRgba, encodeRgba, keyScreen, depthFog, overLinear, trackMatte, clamp01, lerp} = OpenMograph;
let T, size, board;
const rgb = s => s.match(/[0-9a-f]{2}/gi).map(c => parseInt(c,16));
const mix = (a,b,t) => a.map((v,i) => lerp(v,b[i],t));
const smooth = (a,b,t) => {
  const q = clamp01((t-a)/(b-a));
  return q*q*(3-2*q);
};
function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function canvas(w=size, h=w) {
  const node = document.createElement('canvas');
  node.width = w;
  node.height = h;
  const ctx = node.getContext('2d', {willReadFrequently:true});
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}
function layer() {
  const ctx = canvas();
  ctx.scale(size/1080, size/1080);
  return ctx;
}
function toCanvas(frame) {
  const ctx = canvas();
  ctx.putImageData(new ImageData(encodeRgba(frame),size,size),0,0);
  return ctx;
}
const pixels = ctx => ctx.getImageData(0,0,size,size).data;
function alphaView(frame) {
  const ctx = canvas(), img = ctx.createImageData(size,size);
  for (let i=0; i<frame.length; i+=4) {
    img.data[i] = img.data[i+1] = img.data[i+2] = 255*frame[i+3];
    img.data[i+3] = 255;
  }
  ctx.putImageData(img,0,0);
  return ctx;
}
function interpolatePoses(frame, poses) {
  const keys=Object.entries(poses);
  return keys[0][1].map((_,i) => OpenMograph.evalTrack(frame,keys.map(([f,v])=>({
    frame:Number(f),value:v[i],monotone:true,
  }))));
}
function configure(input) {
  T = input.palette;
  size = input.size;
  board = input.board;
  prepare();
}
function capture(f, passes) {
  const {final, layers={}, metrics={}} = study(f,passes);
  const images = {final: final.canvas.toDataURL()};
  if (passes) {
    for (const [name,ctx] of Object.entries(layers)) images[name] = ctx.canvas.toDataURL();
  }
  return {images,metrics};
}
