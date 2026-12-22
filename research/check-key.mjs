// A fixed local test for the University of Washington blue-screen "lion" scene.
// Obtain the three files separately. See research/vfx-cgi.md for provenance.
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {keyScreen} from '@open-mograph/engine/vfx';

const dir = process.argv[2];
if (!dir) throw new Error('Pass a directory containing input.jpg, alpha.truth.png and mask.png.');
const width = 864, height = 576, pixels = width * height;
function read(name, format) {
  const file = join(dir, name);
  const size = execFileSync('ffprobe', [
    '-v','error','-select_streams','v:0','-show_entries','stream=width,height',
    '-of','csv=p=0',file
  ], {encoding: 'utf8'}).trim();
  if (size !== [width,height].join(',')) throw new Error('Unexpected dimensions for ' + file);
  const result = execFileSync('ffmpeg', [
    '-v','error','-i',file,'-frames:v','1','-pix_fmt',format,'-f','rawvideo','-'
  ], {maxBuffer: 5e6});
  if (result.length !== (format === 'gray' ? 1 : 4)*pixels) throw new Error('Incomplete ' + file);
  return result;
}
const plate = read('input.jpg','rgba');
// Determine the sample from the source alone, before reading any matte.
// Only the outer 5% and a single dominant blue primary are assumed.
const border = [[],[],[]];
for (let p = 0; p < pixels; p++) {
  const x = p % width, y = Math.floor(p/width), i = 4*p;
  if (Math.min((x+.5)/width, (width-x-.5)/width, (y+.5)/height, (height-y-.5)/height) >= .05) continue;
  if (plate[i+2] <= Math.max(plate[i],plate[i+1])) continue;
  border.forEach((c,j) => c.push(plate[i+j]));
}
const screen = border.map(c => c.sort((a,b) => a-b)[Math.floor(c.length/2)]);
const soft = keyScreen(plate,{screen});
const trimap = read('mask.png','gray');
const inside = Uint8Array.from(trimap, v => v === 255 ? 255 : 0);
const outside = Uint8Array.from(trimap, v => v === 0 ? 255 : 0);
const assisted = keyScreen(plate,{screen,inside,outside});
const truth = read('alpha.truth.png','gray');
const groups = {};
for (let p = 0; p < pixels; p++) {
  const a = truth[p]/255, i = 4*p+3;
  for (const region of ['all', a <= .05 ? 'background' : a >= .95 ? 'core' : 'fractional']) {
    const group = groups[region] ??= {pixels:0, binary:0, soft:0, assisted:0};
    group.pixels++;
    group.binary += Math.abs(Number(soft[i] >= .5) - a);
    group.soft += Math.abs(soft[i] - a);
    group.assisted += Math.abs(assisted[i] - a);
  }
}
for (const group of Object.values(groups)) {
  for (const method of ['binary','soft','assisted']) group[method] = +(100*group[method]/group.pixels).toFixed(3);
}
console.log({screen,borderPixels:border[0].length});
console.table(groups);
