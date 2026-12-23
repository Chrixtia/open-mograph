import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {compareQaFrames,qaFramePlan,type QaFrameSet,type QaFrameTolerances} from '../src/frame-qa.js';

const read = (name:string) => JSON.parse(readFileSync(new URL('../../../skills/open-mograph/references/'+name,import.meta.url),'utf8'));
const golden = ():QaFrameSet => read('qa-golden.json');
const limits = ():QaFrameTolerances => read('qa-tolerances.json');

test('deterministic frame plan includes endpoints, never repeats and handles the largest supported duration',()=>{
  assert.deepEqual(qaFramePlan(5,3),[0,2,4]);
  assert.deepEqual(qaFramePlan(6,4),[0,1,3,5]);
  assert.deepEqual(qaFramePlan(1,1),[0]);
  assert.deepEqual(qaFramePlan(9,1),[0]);
  const frames=qaFramePlan(2147483647,256);
  assert.equal(frames[0],0);assert.equal(frames.at(-1),2147483646);
  assert.equal(new Set(frames).size,256);
  for(const [d,n] of [[0,1],[1,2],[4,0],[5,1.5],[257,257],[Infinity,1]]) assert.throws(()=>qaFramePlan(d,n));
});

test('identity comparison passes exactly, preserves source, stable IDs and records evidence scope',()=>{
  const a=golden(), b=structuredClone(a), before=JSON.stringify(a);
  b.source='independent candidate';
  b.frames[0].numeric=Object.fromEntries(Object.entries(b.frames[0].numeric).reverse());
  const report=compareQaFrames(a,b,limits());
  assert.ok(report.valid && report.passed);
  assert.equal(report.evidence,'aligned-frame-comparison-only');
  assert.equal(report.candidateSource,b.source);
  for(const f of report.frames){
    assert.equal(f.maxChannelDelta,0);assert.equal(f.changedPixelFraction,0);
    assert.equal(f.weightedRgbRmse,0);assert.deepEqual(f.numericFailures,[]);
  }
  assert.equal(JSON.stringify(a),before);assert.deepEqual(b.frames,a.frames);
});

test('numeric and color regressions fail independently; small within-tolerance changes pass',()=>{
  const a=golden(), b=structuredClone(a), t=limits();
  b.frames[0].numeric['pivot.position.x']+=1e-10;
  b.frames[1].rgb[0]=1;
  let report=compareQaFrames(a,b,t);
  assert.ok(report.valid && report.passed);
  b.frames[0].numeric['pivot.position.x']+=1e-4;
  b.frames[1].rgb[0]=255;
  report=compareQaFrames(a,b,t);
  assert.ok(report.valid && !report.passed);
  assert.deepEqual(report.frames[0].numericFailures,['pivot.position.x']);
  assert.ok(report.frames[1].failures.includes('maxChannelDelta'));
  assert.ok(report.frames[1].failures.includes('weightedRgbRmse'));
  assert.equal(report.frames[1].changedPixelFraction,1/48);
  assert.equal(report.frames[2].passed,true);
});

test('weighted RMSE, channel and changed-pixel limits are separate gates',()=>{
  const a=golden(), b=structuredClone(a);
  b.frames[0].rgb[1]=10;
  const t={...limits(),weightedRgbRmse:255,maxChannelDelta:255,changedPixelFraction:0};
  let result=compareQaFrames(a,b,t);
  assert.ok(result.valid && !result.passed);
  assert.deepEqual(result.frames[0].failures,['changedPixelFraction']);
  assert.ok(Math.abs(result.frames[0].weightedRgbRmse-Math.sqrt(0.7152*100/48))<1e-12);
  result=compareQaFrames(a,b,{...t,changedPixelFraction:1,weightedRgbRmse:0});
  assert.ok(result.valid && !result.passed);
  assert.deepEqual(result.frames[0].failures,['weightedRgbRmse']);
  const black=golden(),white=golden();
  black.frames[0].rgb.fill(0);white.frames[0].rgb.fill(255);
  const max=compareQaFrames(black,white,{...t,changedPixelFraction:1,maxChannelDelta:255,weightedRgbRmse:255});
  assert.ok(max.valid && max.passed);
  assert.equal(max.frames[0].weightedRgbRmse,255);
});

test('numeric comparison handles relative tolerance, adjacent floats and overflow without false passes',()=>{
  const a=golden(), b=structuredClone(a), t={...limits(),numericAbsolute:0,numericRelative:0};
  a.frames[0].numeric['pivot.position.x']=1e16;
  b.frames[0].numeric['pivot.position.x']=1e16+2;
  assert.equal(compareQaFrames(a,b,t).passed,false);
  assert.equal(compareQaFrames(a,b,{...t,numericRelative:1e-15}).passed,true);
  a.frames[0].numeric['pivot.position.x']=Number.MAX_VALUE;
  b.frames[0].numeric['pivot.position.x']=-Number.MAX_VALUE;
  assert.equal(compareQaFrames(a,b,{...t,numericAbsolute:Number.MAX_VALUE}).passed,false);
  assert.equal(compareQaFrames(a,b,{...t,numericAbsolute:Number.MAX_VALUE,numericRelative:1}).passed,true);
});

test('rejects malformed, unaligned, mismatched or over-budget frame sets and invalid tolerances',()=>{
  const a=golden(), t=limits();
  const mutate=(f:(b:QaFrameSet)=>void)=>{const b=structuredClone(a);f(b);return b;};
  for(const b of [
    null,{...a,version:2},{...a,extra:true},{...a,source:''},{...a,width:2048,height:2048},
    mutate(b=>b.frames.reverse()),mutate(b=>b.frames.pop()),mutate(b=>b.frames[0].rgb.pop()),
    mutate(b=>{b.frames[0].rgb[0]=-1;}),mutate(b=>{delete b.frames[0].rgb[0];}),
    mutate(b=>{b.frames[0].numeric['pivot.position.x']=NaN;}),
    mutate(b=>{delete b.frames[0].numeric['pivot.position.x'];}),
    mutate(b=>{b.width=4;b.height=12;}),
  ]) {
    const r=compareQaFrames(a,b,t);assert.equal(r.valid,false);assert.equal(r.passed,false);
  }
  for(const bad of [null,{...t,extra:0},{...t,numericAbsolute:-1},{...t,numericRelative:2},{...t,maxChannelDelta:256},{...t,weightedRgbRmse:Infinity},{...t,changedPixelFraction:-0.01}])
    assert.equal(compareQaFrames(a,a,bad).valid,false);
});

test('rejects hidden, extra, symbol and accessor tolerances without a false pass or getter execution',()=>{
  const a=golden(), b=structuredClone(a);
  a.frames[0].rgb.fill(0); b.frames[0].rgb.fill(255);
  const t={...limits(),maxChannelDelta:0,weightedRgbRmse:255,changedPixelFraction:1};
  const baseline=compareQaFrames(a,b,t);
  assert.ok(baseline.valid && !baseline.passed);
  assert.equal(baseline.frames[0].maxChannelDelta,255);
  const hidden={...t,extra:0};
  Object.defineProperty(hidden,'maxChannelDelta',{value:NaN,enumerable:false});
  const symbol={...t,[Symbol('extra')]:0};
  let calls=0;
  const accessor={...t};
  Object.defineProperty(accessor,'maxChannelDelta',{enumerable:true,get(){calls++;return calls===1?0:NaN;}});
  for(const bad of [hidden,symbol,accessor,{...t,extra:0}]){
    const r=compareQaFrames(a,b,bad);assert.equal(r.valid,false);assert.equal(r.passed,false);
  }
  assert.equal(calls,0);
});

test('rejects non-JSON frame descriptors and detaches validated frame data before using the next input',()=>{
  const a=golden(), t=limits();
  let calls=0;
  for(const target of ['frames','frame','numeric','rgb'] as const){
    const b=golden();
    const object=target==='frames'?b:target==='frame'?b.frames:target==='numeric'?b.frames[0].numeric:b.frames[0].rgb;
    const key=target==='frames'?'frames':target==='numeric'?'pivot.position.x':'0';
    Object.defineProperty(object,key,{enumerable:true,get(){calls++;return undefined;}});
    const r=compareQaFrames(a,b,t);assert.equal(r.valid,false);assert.equal(r.passed,false);
  }
  assert.equal(calls,0);
  for(const bad of [
    Object.assign(golden(),{[Symbol('extra')]:0}),
    Object.assign(golden(),{extra:true}),
  ]) assert.equal(compareQaFrames(a,bad,t).valid,false);
  const extraRgb=golden();Object.assign(extraRgb.frames[0].rgb,{extra:0});
  assert.equal(compareQaFrames(a,extraRgb,t).valid,false);
  const badRgb=golden();Object.defineProperty(badRgb.frames[0].rgb,'0',{enumerable:false,value:0});
  assert.equal(compareQaFrames(a,badRgb,t).valid,false);
  const badNumeric=golden();Object.defineProperty(badNumeric.frames[0].numeric,'hidden',{value:1});
  assert.equal(compareQaFrames(a,badNumeric,t).valid,false);
  const b=golden();b.frames[0].rgb[0]=255;
  // A descriptor trap can run arbitrary caller code; changing the previously
  // validated reference must not change the snapshot used by the comparison.
  const candidate=new Proxy(b,{getOwnPropertyDescriptor(target,key){
    a.frames[0].rgb[0]=255;return Reflect.getOwnPropertyDescriptor(target,key);
  }});
  const r=compareQaFrames(a,candidate,{...t,maxChannelDelta:0});
  assert.ok(r.valid && !r.passed);
});
