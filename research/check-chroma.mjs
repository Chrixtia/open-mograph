// Isolate chroma sampling on the existing Lift plates. No video codec, rescale,
// retuning, alpha feedback or on-disk round trip through a delivery file.
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {keyScreen} from '@open-mograph/engine/vfx';

const root = process.argv[2];
if (!root) throw Error('Pass the directory of 1080-square lift layers.');
// --stills writes only the two control mattes at the viewer's inspection frame.
const preview = process.argv[3] === '--stills';
const output = process.argv[4];
if (preview && !output) throw Error('Pass the output folder for the example mattes.');
const length = preview ? 1 : Number(process.argv[3] ?? 240);
if (!(Number.isInteger(length) && length >= 1 && length <= 240)) throw Error('Use 1 to 240 frames.');
const width = 1080, pixels = width ** 2, bytes = pixels * 4;
const formats = ['RGB', '444', '422', '420'];
const opts = {screen:[26,214,26], black:.009, white:.978, balance:.32, despill:1};

function command(empty) {
  const name = preview ? '0120.png' : '%04d.png';
  const input = ['-threads','1','-framerate','60','-i',join(root,empty ? 'empty/0120.png' : 'screen/'+name)];
  if (!empty) input.push('-threads','1','-framerate','60','-i',join(root,'truth/'+name));
  const flags = 'flags=bilinear+accurate_rnd+full_chroma_int+full_chroma_inp';
  const paths = ['[0:v]format=rgba,split=4[original][a444][a422][a420]'];
  for (const fmt of formats.slice(1)) {
    // A half-luma-sample offset centers each subsampled pair or 2x2 block.
    const pos = (side) => (fmt !== '444' ? ':' + side + '_h_chr_pos=128' : '') +
                          (fmt === '420' ? ':' + side + '_v_chr_pos=128' : '');
    paths.push('[a'+fmt+']scale='+flags+':in_range=pc:out_range=tv:out_color_matrix=bt709'+pos('out')+
      ',format=yuv'+fmt+'p,scale='+flags+':in_range=tv:out_range=pc:in_color_matrix=bt709'+pos('in')+
      ',format=rgba[b'+fmt+']');
  }
  if (!empty) paths.push('[1:v]format=rgba[ref]');
  paths.push('[original][b444][b422][b420]' + (empty ? '' : '[ref]') + 'vstack=inputs=' + (empty?4:5) + '[bundle]');
  return ['-nostdin','-v','error','-xerror',...input,'-filter_complex_threads','1',
    '-filter_complex',paths.join(';'),'-map','[bundle]','-frames:v',String(empty?1:length),
    '-threads:v','1','-pix_fmt','rgba','-f','rawvideo','pipe:1'];
}

// Use each path's version of the empty screen to avoid comparing against a
// better source than that available to the keyer.
const backgrounds = execFileSync('ffmpeg',command(true),{maxBuffer:4*bytes+1024});
if (backgrounds.length !== 4*bytes) throw Error('Expected a 1080-square empty screen.');
const stats = formats.map(()=>new Float64Array(4));
const count = new Uint32Array(4);

// Region 3 is the subset of clear background within two pixels in x and y
// of any nonzero reference pixel, including fully covered pixels.
function score(bundle) {
  const keys = formats.map((fmt,j) => keyScreen(bundle.subarray(j*bytes,(j+1)*bytes),{
    ...opts,cleanPlate:backgrounds.subarray(j*bytes,(j+1)*bytes),
  }));
  if (preview) {
    mkdirSync(output,{recursive:true});
    for (const format of ['444','420']) {
      const rgba = keys[formats.indexOf(format)];
      const alpha = new Uint8ClampedArray(pixels);
      for (let p=0; p<pixels; p++) alpha[p] = 255 * rgba[p*4+3];
      execFileSync('ffmpeg',['-nostdin','-v','error','-y','-f','rawvideo','-pixel_format','gray',
        '-video_size',width+'x'+width,'-i','pipe:0','-frames:v','1','-threads','1',
        join(output,'lift-'+format+'.png')],{input:alpha});
    }
  }
  const truth = bundle.subarray(4*bytes);
  const near = new Uint8Array(pixels);
  for (let p=0; p<pixels; p++) {
    if (!truth[p*4]) continue;
    const x=p%width, y=Math.floor(p/width);
    for (let v=Math.max(0,y-2); v<=Math.min(width-1,y+2); v++) {
      near.fill(1,v*width+Math.max(0,x-2),v*width+Math.min(width,x+3));
    }
  }
  for (let p=0; p<pixels; p++) {
    const a = truth[4*p]/255, region = a===0 ? 0 : a===1 ? 2 : 1;
    const adjacent = a===0 && near[p];
    count[region]++;
    if (adjacent) count[3]++;
    for (let j=0; j<4; j++) {
      const error = Math.abs(keys[j][4*p+3]-a);
      stats[j][region] += error;
      if (adjacent) stats[j][3] += error;
    }
  }
}
const raw = spawn('ffmpeg',command(false),{stdio:['ignore','pipe','inherit']});
const complete = once(raw,'close');
const bundle = Buffer.alloc(5*bytes);
let used = 0, frames = 0;
for await (const part of raw.stdout) {
  let start = 0;
  while (start < part.length) {
    const n = Math.min(part.length-start, bundle.length-used);
    part.copy(bundle,used,start,start+n);
    used += n;
    start += n;
    if (used === bundle.length) {
      score(bundle);
      frames++;
      used=0;
    }
  }
}
if ((await complete)[0] || used || frames!==length || count.includes(0)) throw Error('Incomplete test.');
const regions = ['clear','partial','solid','adjacentClear'];
const region = row => Object.fromEntries(regions.map((name,i)=>[name,row[i]]));
const result = {frames,firstFrame:preview?120:0,pixels:region(count),meanAbsOpacityErrorPP:{}};
formats.forEach((fmt,i) => {
  result.meanAbsOpacityErrorPP[fmt] = region(stats[i].map((x,j)=>100*x/count[j]));
});
console.log(JSON.stringify(result,null,2));
