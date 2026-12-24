import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {compileMotionPath, roveMotionPath} from '../src/motion-path.js';
import type {KeyframeGraph} from '../src/keyframe-graph.js';

const close=(actual:number,expected:number,tol=1e-7)=>assert.ok(Math.abs(actual-expected)<=tol,`${actual} != ${expected}`);
const vector=(actual:number[]|null,expected:number[],tol=1e-7)=>{
  assert.ok(actual);assert.equal(actual.length,expected.length);actual.forEach((x,i)=>close(x,expected[i],tol));
};
const fixture=()=>JSON.parse(fs.readFileSync(new URL('../../../skills/open-mograph/references/keyframe-graph-example.json',import.meta.url),'utf8')) as KeyframeGraph;
const lines=(frames:number[],points:number[][]):KeyframeGraph=>({version:1,keys:frames.map((frame,i)=>({frame,value:points[i]})),segments:frames.slice(1).map(()=>({mode:'linear'}))});

test('analytical arch arc length, inverse mapping, endpoints and tangent auto-orient',()=>{
  const path=compileMotionPath(fixture());
  // Integral of the independent speed polynomial 300*(2t²-2t+1) is
  // L(t)=100*(2t³-3t²+3t). Total length is exactly 200.
  close(path.length,200);
  for(const t of [0,.125,.25,.5,.75,.875,1]){
    const distance=100*(2*t**3-3*t*t+3*t);
    const p=path.sampleDistance(distance);
    close(p.parameter,t,1e-8);
    vector(p.position,[100*(3*t*t-2*t**3),300*t*(1-t)]);
    const vx=600*t*(1-t), vy=300*(1-2*t), speed=Math.hypot(vx,vy);
    vector(p.tangent,[vx/speed,vy/speed]);
    close(p.angleDegrees!,Math.atan2(vy,vx)*180/Math.PI);
  }
  // Equal time steps give equal arc lengths and a constant 20 units/frame.
  for(let f=0;f<=10;f+=.5){
    const p=path.sampleFrame(f);close(p.distance,20*f);close(p.speed,20);close(Math.hypot(...p.velocity!),20);
  }
  vector(path.sampleFrame(5).position,[50,75]);vector(path.sampleFrame(5).velocity,[20,0]);
  vector(path.sampleFrame(-1).velocity,[0,0]);vector(path.sampleFrame(11).position,[100,0]);
});

test('eased path distance uses chain rule rather than raw Bézier parameter',()=>{
  const g=fixture();g.segments[0]={mode:'spatial-bezier',outOffset:[0,100],inOffset:[0,100],timing:'ease-in-out'};
  const p=compileMotionPath(g);
  close(p.sampleFrame(2.5).distance,31.25);close(p.sampleFrame(2.5).speed,22.5);
  close(p.sampleFrame(5).speed,30);close(p.sampleFrame(0).speed,0);close(p.sampleFrame(10).speed,0);
  const f=4,h=1e-4,a=p.sampleFrame(f-h),b=p.sampleFrame(f+h);
  vector(p.sampleFrame(f).velocity,b.position.map((v,i)=>(v-a.position[i])/(2*h)),1e-5);
});

test('3D forward tangent and path following by physical distance',()=>{
  const path=compileMotionPath(lines([0,13],[[0,0,0],[3,4,12]]));
  close(path.length,13);
  const p=path.sampleProgress(.5);vector(p.position,[1.5,2,6]);vector(p.tangent,[3/13,4/13,12/13]);assert.equal(p.angleDegrees,null);
  const leader=path.sampleFrame(8), follower=path.sampleDistance(leader.distance-2);
  close(leader.speed,1);close(Math.hypot(...leader.position.map((x,i)=>x-follower.position[i])),2);
  vector(path.sampleDistance(-100).position,[0,0,0]);vector(path.sampleProgress(9).position,[3,4,12]);
});

test('multi-segment key boundaries return exact position and explicit side tangents',()=>{
  const p=compileMotionPath(lines([0,3,7],[[0,0],[3,0],[3,4]]));
  close(p.length,7);
  for(const side of ['left','right'] as const){
    vector(p.sampleDistance(3,side).position,[3,0]);vector(p.sampleFrame(3,side).position,[3,0]);
  }
  vector(p.sampleFrame(3,'left').velocity,[1,0]);vector(p.sampleFrame(3).velocity,[0,1]);
  close(p.sampleDistance(3,'left').angleDegrees!,0);close(p.sampleDistance(3).angleDegrees!,90);
});

test('roving keys allocate length-proportional frames, preserve fixed anchors and report integer rounding',()=>{
  const g=lines([0,5,10,20],[[0,0],[30,0],[100,0],[200,0]]), original=structuredClone(g);
  const moved=roveMotionPath(g,[1]);
  assert.deepEqual(moved.graph.keys.map(k=>k.frame),[0,3,10,20]);assert.deepEqual(g,original);
  close(moved.maxRoundingErrorFrames,0);
  const p=compileMotionPath(moved.graph);vector(p.sampleFrame(3,'left').velocity,[10,0]);vector(p.sampleFrame(3,'right').velocity,[10,0]);
  const rounded=roveMotionPath(lines([0,4,7,10],[[0,0],[1,0],[2,0],[100,0]]),[1,2]);
  assert.deepEqual(rounded.graph.keys.map(k=>k.frame),[0,1,2,10]);close(rounded.maxRoundingErrorFrames,1.8);
});

test('degenerate parameter handles, reversals and cusp orientation remain explicit',()=>{
  const path=compileMotionPath({version:1,keys:[{frame:0,value:[0,0]},{frame:10,value:[100,0]}],
    segments:[{mode:'spatial-bezier',outOffset:[0,0],inOffset:[-100,0],timing:'linear'}]});
  close(path.length,100);vector(path.sampleFrame(5).position,[50,0]);vector(path.sampleFrame(0).tangent,[1,0]);
  const cusp=compileMotionPath({version:1,keys:[{frame:0,value:[0,0]},{frame:10,value:[0,0]}],
    segments:[{mode:'spatial-bezier',outOffset:[100,0],inOffset:[100,0],timing:'linear'}]});
  close(cusp.length,150);const half=cusp.sampleFrame(5);vector(half.position,[75,0]);
  assert.equal(half.tangent,null);assert.equal(half.velocity,null);close(half.speed,15);
  const reverse=compileMotionPath({version:1,keys:[{frame:0,value:[0,0]},{frame:10,value:[0,0]}],
    segments:[{mode:'spatial-bezier',outOffset:[100,0],inOffset:[-100,0],timing:'linear'}]});
  close(reverse.length,200/Math.sqrt(3),1e-6);
  vector(reverse.sampleProgress(.5).position,[0,0],1e-6);
});

test('unsupported paths, invalid inputs and roving selections fail closed; compiled values detach',()=>{
  for(const g of [
    lines([0,10],[[0],[100]]),lines([0,10],[[0,0],[0,0]]),
    {...fixture(),segments:[{mode:'hold'}]}, {...fixture(),segments:[{mode:'auto'}]},
  ])assert.throws(()=>compileMotionPath(g),RangeError);
  const g=lines([0,5,10],[[0,0],[20,0],[100,0]]);
  for(const indices of [[0],[2],[1,1],[1.5],new Array(1)])assert.throws(()=>roveMotionPath(g,indices),RangeError);
  let getterCalled=false;const indices=[1];Object.defineProperty(indices,'0',{enumerable:true,get(){getterCalled=true;return 1;}});
  assert.throws(()=>roveMotionPath(g,indices),RangeError);assert.equal(getterCalled,false);
  const eased=fixture();eased.keys.splice(1,0,{frame:5,value:[10,20]});
  eased.segments=[{mode:'spatial-bezier',outOffset:[0,10],inOffset:[0,10],timing:'ease-in'},{mode:'linear'}];
  assert.throws(()=>roveMotionPath(eased,[1]),/linear distance timing/);
  const p=compileMotionPath(g), expected=p.sampleFrame(7);
  g.keys[1].value[0]=999; p.segmentLengths[0]=999;p.sampleFrame(7).position[0]=999;
  assert.deepEqual(p.sampleFrame(7),expected);
  for(const v of [NaN,Infinity,-Infinity])assert.throws(()=>p.sampleDistance(v),RangeError);
  assert.throws(()=>p.sampleFrame(1,'middle' as never),RangeError);
});

test('non-planar 3D cubic agrees with independently subdivided polyline length and unit tangent',()=>{
  const controls=[[2,-3,7],[12,40,3],[-11,8,90],[28,-18,20]];
  const path=compileMotionPath({version:1,keys:[{frame:0,value:controls[0]},{frame:30,value:controls[3]}],
    segments:[{mode:'spatial-bezier',outOffset:controls[1].map((v,i)=>v-controls[0][i]),
      inOffset:controls[2].map((v,i)=>v-controls[3][i]),timing:'linear'}]});
  const point=(t:number)=>controls[0].map((_,i)=>(1-t)**3*controls[0][i]+3*(1-t)**2*t*controls[1][i]+3*(1-t)*t*t*controls[2][i]+t**3*controls[3][i]);
  let length=0,prev=point(0);
  for(let i=1;i<=20000;i++){const next=point(i/20000);length+=Math.hypot(...next.map((v,j)=>v-prev[j]));prev=next;}
  close(path.length,length,1e-6);
  const p=path.sampleProgress(.37);
  vector(p.position,point(p.parameter));close(Math.hypot(...p.tangent!),1);
  const h=1e-5, a=point(p.parameter-h),b=point(p.parameter+h),d=b.map((v,i)=>v-a[i]),m=Math.hypot(...d);
  vector(p.tangent,d.map(v=>v/m),1e-7);
});


test('asymmetric analytic reversal resolves the exact cusp and both nearby sides',()=>{
  // x(t)=(3t-1)^2; x=0 at t=1/3, arc length 1+4=5.
  const path=compileMotionPath({version:1,keys:[{frame:0,value:[1,0]},{frame:10,value:[4,0]}],
    segments:[{mode:'spatial-bezier',outOffset:[-2,0],inOffset:[-4,0],timing:'linear'}]});
  close(path.length,5,1e-10);
  for(const cusp of [path.sampleDistance(1),path.sampleFrame(2),path.sampleProgress(.2)]){
    close(cusp.parameter,1/3,1e-10);vector(cusp.position,[0,0],1e-10);
    assert.equal(cusp.tangent,null);assert.equal(cusp.angleDegrees,null);
  }
  assert.equal(path.sampleFrame(2).velocity,null);
  for(const [distance,tangent] of [[.9999,[-1,0]],[1.0001,[1,0]]] as const){
    const p=path.sampleDistance(distance);vector(p.position,[.0001,0],1e-9);vector(p.tangent,[...tangent]);
  }
});
