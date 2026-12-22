import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import Ajv from 'ajv';
import {compositionSchema,validateComposition,type CompositionDocument} from '../src/composition.js';
import {
  compositionFps,framesToSeconds,secondsToFrames,convertCompositionFrame,compositionDurationSeconds,
  isLayerActiveAtFrame,compositionToSourceFrame,compositionDisplaySize,compositionPointToNormalized,
  normalizedToCompositionPoint,transformCompositionPoint2D,compositionToCentered3D,centered3DToComposition,
  compositionColorToLinear,linearToCompositionColor,type Rgba,
} from '../src/composition-space.js';
import {decodeRgba,encodeRgba} from '../src/vfx.js';

const near = (a:number,b:number,tolerance=1e-10) => assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);
const vec = (a:readonly number[],b:readonly number[],tolerance=1e-10) => {
  assert.equal(a.length,b.length); a.forEach((v,i)=>near(v,b[i],tolerance));
};
const ntsc = {fps:30000/1001,timebase:{numerator:30000,denominator:1001}};
const canvas = {width:720,height:480,pixelAspectRatio:4/3};
const fixture = () => JSON.parse(readFileSync(new URL('../../../skills/open-mograph/references/composition-example.json',import.meta.url),'utf8')) as CompositionDocument;

test('v1 optional rational fps and pixel aspect are schema-valid, old documents still validate',()=>{
  const doc=fixture(), original=JSON.stringify(doc);
  assert.equal(validateComposition(doc).valid,true);
  assert.equal(JSON.stringify(doc),original);
  Object.assign(doc.compositions[0],structuredClone(ntsc),{pixelAspectRatio:4/3});
  const schema=new Ajv({strict:true}).compile(compositionSchema);
  assert.equal(schema(doc),true);
  const before=JSON.stringify(doc);
  assert.deepEqual(validateComposition(doc),{valid:true,errors:[]});
  assert.equal(JSON.stringify(doc),before);
  doc.compositions[0].fps=29.97;
  assert.match(validateComposition(doc).errors.join('\n'),/timebase/);
  doc.compositions[0].fps=ntsc.fps;
  for(const invalid of [0,-1,Infinity,1001]){
    doc.compositions[0].pixelAspectRatio=invalid;
    assert.equal(validateComposition(doc).valid,false);
  }
  doc.compositions[0].pixelAspectRatio=1;
  doc.compositions[0].timebase!.denominator=0;
  assert.equal(validateComposition(doc).valid,false);
});

test('frame clocks support integer, noninteger, rational, signed and fractional positions',()=>{
  for(const clock of [{fps:24},{fps:25},{fps:29.97},{fps:60},ntsc,{fps:24000/1001,timebase:{numerator:24000,denominator:1001}}]){
    for(const frame of [-1234,-2.5,0,0.25,1,7,1234567]){
      near(secondsToFrames(framesToSeconds(frame,clock),clock),frame,1e-8);
      if(Number.isInteger(frame)){
        for(const mode of ['floor','ceil','nearest'] as const)
          assert.equal(secondsToFrames(framesToSeconds(frame,clock),clock,mode),frame);
      }
    }
  }
  near(framesToSeconds(30,ntsc),1.001);
  near(convertCompositionFrame(30,ntsc,{fps:24}),24.024);
  near(compositionDurationSeconds({...ntsc,durationInFrames:30}),1.001);
});

test('explicit rounding preserves subframes and negative tie policy',()=>{
  const clock={fps:10};
  assert.equal(secondsToFrames(0.15,clock,'floor'),1);
  assert.equal(secondsToFrames(0.15,clock,'ceil'),2);
  assert.equal(secondsToFrames(0.15,clock,'nearest'),2);
  assert.equal(secondsToFrames(-0.15,clock,'nearest'),-1);
  assert.equal(secondsToFrames(-0.15,clock,'floor'),-2);
  assert.equal(secondsToFrames(-0.15,clock,'ceil'),-1);
  assert.equal(secondsToFrames(0.1+1e-12,clock,'ceil'),2);
  assert.equal(secondsToFrames(0.1-1e-12,clock,'floor'),0);
  assert.equal(secondsToFrames(-0.01,clock,'nearest'),0);
});

test('adjacent representable subframes do not cross integer boundaries when multiplied',()=>{
  const clock={fps:24};
  const before=0.20833333333333331;
  const after=0.04166666666666667;
  assert.equal(before*clock.fps,5);
  assert.equal(after*clock.fps,1);
  assert.equal(secondsToFrames(before,clock,'floor'),4);
  assert.equal(secondsToFrames(after,clock,'ceil'),2);
  assert.equal(secondsToFrames(-before,clock,'ceil'),-4);
  assert.equal(secondsToFrames(-after,clock,'floor'),-2);
  for(const frame of [-5,-1,1,5]){
    const time=framesToSeconds(frame,clock);
    assert.equal(secondsToFrames(time,clock,'floor'),frame);
    assert.equal(secondsToFrames(time,clock,'ceil'),frame);
  }
  assert.throws(()=>secondsToFrames(before,clock,'invalid' as never),RangeError);
});

test('source clock and half-open layer interval distinguish trimming from source offset',()=>{
  const layer={inFrame:-1.5,outFrame:20,startFrame:10};
  assert.equal(isLayerActiveAtFrame(-1.5,layer),true);
  assert.equal(isLayerActiveAtFrame(19.999,layer),true);
  assert.equal(isLayerActiveAtFrame(20,layer),false);
  assert.equal(isLayerActiveAtFrame(-2,layer),false);
  assert.equal(isLayerActiveAtFrame(0,{...layer,enabled:false}),false);
  assert.equal(compositionToSourceFrame(10,10,{fps:30},{fps:60}),0);
  assert.equal(compositionToSourceFrame(7.5,10,{fps:30},{fps:60}),-5);
  assert.equal(compositionToSourceFrame(25,10,{fps:30},{fps:60}),30);
});

test('invalid rates, duration, rounding and nonfinite times fail instead of coercing',()=>{
  for(const fps of [0,-1,NaN,Infinity,1001]) assert.throws(()=>compositionFps({fps}),RangeError);
  for(const timebase of [{numerator:30,denominator:0},{numerator:30.5,denominator:1},{numerator:30,denominator:2}])
    assert.throws(()=>compositionFps({fps:30,timebase}),RangeError);
  assert.throws(()=>framesToSeconds(1,{fps:Number.MIN_VALUE}),RangeError);
  assert.throws(()=>secondsToFrames(Number.MAX_VALUE,{fps:1000}),RangeError);
  assert.throws(()=>secondsToFrames(1,{fps:30},'bad' as never),RangeError);
  assert.throws(()=>compositionDurationSeconds({fps:30,durationInFrames:1.5}),RangeError);
  assert.throws(()=>isLayerActiveAtFrame(0,{inFrame:1,outFrame:1}),RangeError);
  const d=fixture(); d.compositions[0].fps=Number.MIN_VALUE;
  assert.match(validateComposition(d).errors.join('\n'),/seconds/);
});

test('PAR affects display width but not normalized sample coordinates; outside points roundtrip',()=>{
  vec(compositionDisplaySize(canvas),[960,480]);
  vec(compositionDisplaySize({width:720,height:480}),[720,480]);
  vec(compositionPointToNormalized([360,240],canvas),[0.5,0.5]);
  vec(compositionPointToNormalized([720,480],canvas),[1,1]);
  for(const p of [[0.5,0.5],[-20,800],[720,480],[360,240]] as const)
    vec(normalizedToCompositionPoint(compositionPointToNormalized(p,canvas),canvas),p);
  assert.throws(()=>compositionDisplaySize({...canvas,width:0}),RangeError);
  assert.throws(()=>compositionDisplaySize({...canvas,pixelAspectRatio:-1}),RangeError);
  assert.throws(()=>compositionPointToNormalized([NaN,0],canvas),RangeError);
  assert.throws(()=>normalizedToCompositionPoint([Number.MAX_VALUE,0],canvas),RangeError);
});

test('single local 2D transform maps anchor to position, applies scale before clockwise rotation',()=>{
  const t={anchor:[10,20],position:[360,240],scale:[200,50],rotation:90} as const;
  vec(transformCompositionPoint2D(t.anchor,t),t.position);
  vec(transformCompositionPoint2D([13,24],t),[358,246]);
  vec(transformCompositionPoint2D([11,21],{...t,rotation:0,scale:[-100,100]}),[359,241]);
  vec(transformCompositionPoint2D([13,24],{...t,rotation:450}),[358,246]);
  assert.throws(()=>transformCompositionPoint2D([0,0],{...t,rotation:Infinity}),RangeError);
});

test('centered 3D mapping changes basis, origin and physical pixel aspect reversibly',()=>{
  vec(compositionToCentered3D([360,240,0],canvas),[0,0,0]);
  vec(compositionToCentered3D([0,0,100],canvas),[-4.8,2.4,-1]);
  for(const p of [[-100,800,-22.5],[720,480,100],[0,0,0]] as const)
    vec(centered3DToComposition(compositionToCentered3D(p,canvas,50),canvas,50),p);
  assert.throws(()=>compositionToCentered3D([1,2,3],canvas,0),RangeError);
  assert.throws(()=>centered3DToComposition([1,2,3],canvas,NaN),RangeError);
});

test('authored straight sRGB roundtrips through linear associated SDR and matches VFX buffers',()=>{
  const rgba:Rgba=[128/255,64/255,1,128/255];
  const linear=compositionColorToLinear(rgba);
  near(linear[0],0.21586050011389926*rgba[3]);
  vec(linearToCompositionColor(linear),rgba);
  vec(linear,Array.from(decodeRgba(Uint8Array.from([128,64,255,128]))),1e-7);
  assert.deepEqual(Array.from(encodeRgba(Float32Array.from(linear))),[128,64,255,128]);
  vec(linearToCompositionColor(compositionColorToLinear([0.02,0.04,0.5,1])),[0.02,0.04,0.5,1]);
  assert.deepEqual(compositionColorToLinear([1,1,1,0]),[0,0,0,0]);
  assert.deepEqual(linearToCompositionColor([0,0,0,0]),[0,0,0,0]);
  assert.throws(()=>compositionColorToLinear([1,1,1,1.1]),RangeError);
  assert.throws(()=>linearToCompositionColor([0.5,0,0,0.2]),RangeError);
  assert.throws(()=>linearToCompositionColor([2,0,0,1]),RangeError);
});
