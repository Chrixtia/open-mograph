// Make a 2:1 Radiance RGBE environment for image-based lighting. Node 22+, no dependencies.
// Each rectangle is a one-sided diffuse source. Sample the angular field at one point.
// Light overlaps add. The map has no blockers, bounced light or per-object falloff.
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const {PI, sin, cos, abs} = Math;
const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const subtract = (a,b) => a.map((v,i) => v-b[i]);
function vector(v, field) {
  if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) {
    throw Error(field + ' needs three finite numbers.');
  }
  return v;
}
function unit(v) {
  const length = Math.hypot(...v);
  if (!Number.isFinite(length) || length < 1e-10) throw Error('Invalid direction. Separate the source and target.');
  return v.map(x => x / length);
}
function linear(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) throw Error('Use an sRGB #RRGGBB tint.');
  return hex.slice(1).match(/../g).map(h => {
    const x = parseInt(h,16) / 255;
    return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  });
}

function rectangle(light, origin) {
  const {position, target = origin, size, power, color = '#ffffff', rollDegrees = 0} = light;
  if (!Array.isArray(size) || size.length !== 2 || ![...size,power].every(x => Number.isFinite(x) && x > 0)
      || !Number.isFinite(rollDegrees)) throw Error('Use positive size [width,height] and power, and a finite rollDegrees.');
  const d = subtract(vector(position,'position'), origin);
  const n = unit(subtract(position,vector(target,'target')));
  const distance = dot(n,d);
  if (!(distance > 0)) throw Error('The origin must face the emitting side of each rectangle.');
  const right = unit(cross(abs(n[1]) > .999999 ? [0,0,-1] : [0,1,0], n));
  const up = cross(n,right);
  const r = rollDegrees * PI/180;
  const axis = right.map((x,i) => cos(r)*x + sin(r)*up[i]);
  // Intersect ray D with the source plane. Multiply both bounds by D·n to
  // avoid a division for every subpixel. The half-extent becomes one.
  const bound = (axis,width) => axis.map((v,i) => 2*(v*distance - dot(d,axis)*n[i])/width);
  const u = bound(axis,size[0]), v = bound(cross(n,axis),size[1]);
  const rgb = linear(color).map(c => c * power / (PI * size[0] * size[1]));
  vector(rgb,'radiance');
  vector(u,'width');
  vector(v,'height');
  return {n,u,v,rgb};
}

// Radiance File Formats, Picture Files, "New run-length encoded" scanlines.
// https://radsite.lbl.gov/radiance/refer/filefmts.pdf
function packets(row, length, result) {
  result.push(2,2,length >> 8,length & 255);
  for (let channel=0; channel<4; channel++) {
    const stop = (channel+1)*length;
    let i = channel*length;
    while (i < stop) {
      const end = Math.min(stop, i+127), start = i;
      while (i < end && row[i] === row[start]) i++;
      if (i-start >= 4) {
        result.push(128+i-start, row[start]);
      } else {
        while (i < end && !(i+3 < end && row[i] === row[i+1] && row[i] === row[i+2] && row[i] === row[i+3])) i++;
        result.push(i-start, ...row.subarray(start,i));
      }
    }
  }
}

export function lightMap({origin = [0,0,0], ambient = [0,0,0], lights}, width = 2048) {
  if (!Number.isInteger(width) || width%2 || width < 64 || width > 4096) throw Error('Choose an even width from 64 to 4096.');
  vector(origin,'origin');
  if (vector(ambient,'ambient').some(c => c < 0)) throw Error('Use nonnegative linear RGB for ambient.');
  if (!Array.isArray(lights)) throw Error('Expected a lights array.');
  const lamps = lights.map(l => rectangle(l,origin));
  const height = width/2, samples = 4;
  const header = '#?RADIANCE\nFORMAT=32-bit_rle_rgbe\nPRIMARIES= 0.640 0.330 0.300 0.600 0.150 0.060 0.3127 0.3290\n\n';
  const blocks = [Buffer.from(header + '-Y ' + height + ' +X ' + width + '\n')];
  const row = new Uint8Array(width*4);
  const longitude = i => 2*PI*((i+.5)/(width*samples)-.5);
  const x0 = Float64Array.from({length:width*samples}, (_,i) => cos(longitude(i)));
  const z0 = Float64Array.from({length:width*samples}, (_,i) => sin(longitude(i)));
  const sum = new Float64Array(width*3);
  for (let j=0; j<height; j++) {
    sum.fill(0);
    let weights = 0;
    for (let a=0; a<samples; a++) {
      const latitude = PI*(.5-(j+(a+.5)/samples)/height);
      const y = sin(latitude), c = cos(latitude);
      weights += c*samples;
      for (let i=0; i<width*samples; i++) {
        const x = c*x0[i], z = c*z0[i], k = 3*Math.floor(i/samples);
        for (const {n,u,v,rgb} of lamps) {
          const f = x*n[0]+y*n[1]+z*n[2];
          if (f <= 0 || abs(x*u[0]+y*u[1]+z*u[2]) > f || abs(x*v[0]+y*v[1]+z*v[2]) > f) continue;
          sum[k] += c*rgb[0];
          sum[k+1] += c*rgb[1];
          sum[k+2] += c*rgb[2];
        }
      }
    }
    row.fill(0);
    for (let i=0; i<width; i++) {
      const r = ambient[0]+sum[i*3]/weights;
      const g = ambient[1]+sum[i*3+1]/weights;
      const b = ambient[2]+sum[i*3+2]/weights;
      const high = Math.max(r,g,b);
      if (high < 1e-32) continue;
      const e = Math.floor(Math.log2(high))+1;
      if (!Number.isFinite(e) || e > 127) throw Error('Radiance is outside RGBE range.');
      const multiplier = 2 ** (8-e);
      row[i] = Math.floor(r*multiplier);
      row[i+width] = Math.floor(g*multiplier);
      row[i+2*width] = Math.floor(b*multiplier);
      row[i+3*width] = e+128;
    }
    const encoded = [];
    packets(row,width,encoded);
    blocks.push(Buffer.from(encoded));
  }
  return Buffer.concat(blocks);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [source, output, width] = process.argv.slice(2);
  if (!source || !output?.toLowerCase().endsWith('.hdr')) {
    throw Error('Usage: node light-map.mjs lights.json new-environment.hdr [width]');
  }
  const map = lightMap(JSON.parse(readFileSync(source, 'utf8')), width === undefined ? undefined : Number(width));
  writeFileSync(output, map, {flag:'wx'});
  console.log('Saved',output,'with',map.length,'bytes.');
}
