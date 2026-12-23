/** Original, deterministic engine CPU fixture. No Adobe/browser/GPU host is invoked. */
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {qaFramePlan, compareQaFrames} from '../../packages/engine/src/frame-qa.ts';
import {evalTrackWithVelocity} from '../../packages/engine/src/math.ts';
import {framesToSeconds, transformCompositionPoint2D} from '../../packages/engine/src/composition-space.ts';
import {decodeRgba, encodeRgba, overLinear} from '../../packages/engine/src/vfx.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = name => JSON.parse(readFileSync(join(root,'skills/open-mograph/references',name),'utf8'));
const reference = read('qa-golden.json'), tolerances = read('qa-tolerances.json');
// Independently specified candidate: do not derive expected values or pixels from the golden.
const width = 8, height = 6, durationInFrames = 5, sampleCount = 3;
const candidate = {version:1,width,height,durationInFrames,sampleCount,source:'Open Mograph engine CPU track, transform and compositing fixture',frames:[]};
const track = [{frame:0,value:1,velocity:1},{frame:4,value:5,velocity:1}];
for (const frame of qaFramePlan(durationInFrames,sampleCount)) {
  const motion = evalTrackWithVelocity(frame,track);
  const point = transformCompositionPoint2D([0,0],{anchor:[0,0],position:[motion.value,2],scale:[100,100],rotation:0});
  const front = new Uint8Array(width*height*4), back = new Uint8Array(front.length);
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const i=(y*width+x)*4;
    back[i+3]=255;
    if(x>=point[0] && x<point[0]+2 && y>=point[1] && y<point[1]+2) {
      front[i+1]=255;front[i+3]=128;
    }
  }
  const rgba=encodeRgba(overLinear(decodeRgba(front),decodeRgba(back)));
  const rgb=[];
  for(let i=0;i<rgba.length;i+=4) {
    if (rgba[i+3]!==255) throw Error('Fixture output must be opaque');
    rgb.push(rgba[i],rgba[i+1],rgba[i+2]);
  }
  candidate.frames.push({frame,numeric:{'pivot.position.x':point[0],'pivot.position.y':point[1],
    'time.seconds':framesToSeconds(frame,{fps:2}),'track.velocity':motion.velocity},rgb});
}
const result=compareQaFrames(reference,candidate,tolerances);
if (process.argv.length!==3) throw Error('Usage: node --import tsx research/mograph/qa-fixture.mjs <new-artifact-directory>');
const out=resolve(process.argv[2]);
mkdirSync(out); // Never replace a golden, source, or existing directory.
const write=(name,data)=>writeFileSync(join(out,name),data,{flag:'wx'});
write('report.json',JSON.stringify(result,null,2)+'\n');
write('candidate.json',JSON.stringify(candidate,null,2)+'\n');
// P3 portable pixmaps are lossless and dependency-free. Absolute byte delta is unamplified.
function ppm(rgb) {
  return 'P3\n'+width+' '+height+'\n255\n'+Array.from({length:height},(_,y)=>rgb.slice(y*width*3,(y+1)*width*3).join(' ')).join('\n')+'\n';
}
for (const [i,frame] of candidate.frames.entries()) {
  const golden=reference.frames[i].rgb;
  write('frame-'+frame.frame+'-golden.ppm',ppm(golden));
  write('frame-'+frame.frame+'-actual.ppm',ppm(frame.rgb));
  write('frame-'+frame.frame+'-diff.ppm',ppm(frame.rgb.map((v,j)=>Math.abs(v-golden[j]))));
}
console.log(JSON.stringify(result,null,2));
if(!result.passed)process.exitCode=1;
