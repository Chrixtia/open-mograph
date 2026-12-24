import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {compileKeyframeGraph, editKeyframeGraph, staggerKeyframeGraphs, type GraphEdit, type GraphSegment, type KeyframeGraph} from '../src/keyframe-graph.js';
import {compileMotionPath} from '../src/motion-path.js';

const line = (): GraphSegment => ({mode:'linear'});
const graph = (frames = [0,10,20]): KeyframeGraph => ({version:1,keys:frames.map((frame,i)=>({frame,value:[i*30, i*10]})),segments:frames.slice(1).map(line)});
const frames = (g:KeyframeGraph) => g.keys.map(k=>k.frame);
const close=(actual:number,expected:number,eps=1e-7)=>assert.ok(Math.abs(actual-expected)<=eps,`${actual} != ${expected}`);
const vec=(actual:number[]|null,expected:number[],eps=1e-7)=>{assert.ok(actual);assert.equal(actual.length,expected.length);actual.forEach((x,i)=>close(x,expected[i],eps));};
const apply = (g:unknown, ...edits:GraphEdit[])=>editKeyframeGraph(g,edits);

test('add, duplicate and delete at interior and endpoint positions preserve untouched segments',()=>{
  const source=graph(), untouched:GraphSegment={mode:'spatial-bezier',outOffset:[10,20],inOffset:[-3,7],timing:'ease-in'};
  source.segments[1]=untouched;
  const saved=structuredClone(source);
  const added=apply(source,{op:'add',key:{frame:4,value:[12,4]},segments:[line(),{mode:'ease-out'}]});
  assert.deepEqual(frames(added),[0,4,10,20]);assert.deepEqual(added.segments,[line(),{mode:'ease-out'},untouched]);
  const duplicated=apply(added,{op:'duplicate',index:1,frame:8,segments:[{mode:'hold'},line()]});
  assert.deepEqual(frames(duplicated),[0,4,8,10,20]);assert.deepEqual(duplicated.keys[1].value,duplicated.keys[2].value);
  duplicated.keys[2].value[0]=999;assert.equal(duplicated.keys[1].value[0],12);
  const deleted=apply(duplicated,{op:'delete',index:2,segments:[{mode:'ease-out'}]});
  assert.deepEqual(deleted,added);
  const endpoints=apply(source,{op:'add',key:{frame:30,value:[90,30]},segments:[line()]},
    {op:'delete',index:0,segments:[]},{op:'add',key:{frame:1,value:[1,1]},segments:[line()]});
  assert.deepEqual(frames(endpoints),[1,10,20,30]);assert.deepEqual(endpoints.segments,[line(),untouched,line()]);
  assert.deepEqual(apply(endpoints,{op:'delete',index:3,segments:[]}).segments,[line(),untouched]);
  assert.deepEqual(source,saved);
});

test('duplicate preserves explicit shared velocity and validates affected adjacency',()=>{
  const source:KeyframeGraph={version:1,keys:[{frame:0,value:[0],velocity:[1]},{frame:10,value:[10],velocity:[2]}],segments:[{mode:'continuous'}]};
  const copy=apply(source,{op:'duplicate',index:1,frame:20,segments:[{mode:'continuous'}]});
  assert.deepEqual(copy.keys[2],{frame:20,value:[10],velocity:[2]});
  copy.keys[2].velocity![0]=99;assert.equal(copy.keys[1].velocity![0],2);assert.equal(source.keys[1].velocity![0],2);
  assert.throws(()=>apply(source,{op:'delete',index:0,segments:[]}),/velocity/);
  assert.throws(()=>apply(source,{op:'duplicate',index:1,frame:20,segments:[line()] }),/velocity/);
});

test('selected move, offset and snap preserve nonselected keys and authored handle data',()=>{
  const source=graph([3,13,23,33]);
  source.segments[0]={mode:'temporal-bezier',outVelocity:[1,2],inVelocity:[3,4],outInfluence:20,inInfluence:80};
  const edited=apply(source,{op:'move',indices:[1,2],frames:[14,24]},
    {op:'offset',indices:[1,2],delta:-1},{op:'snap',indices:[1,2],step:4,origin:3});
  assert.deepEqual(frames(edited),[3,15,23,33]);
  assert.deepEqual(edited.segments,source.segments);assert.deepEqual(edited.keys.map(k=>k.value),source.keys.map(k=>k.value));
  assert.deepEqual(edited.keys[0],source.keys[0]);assert.deepEqual(edited.keys[3],source.keys[3]);
  const negativeRelative=apply(graph([4,8,14]),{op:'snap',indices:[0,1],step:4,origin:10});
  assert.deepEqual(frames(negativeRelative),[6,10,14]); // ties later on both sides of origin
});

test('uniform rational stretch preserves sample values and rescales signed velocities',()=>{
  const source:KeyframeGraph={version:1,keys:[{frame:2,value:[0],velocity:[3]},{frame:10,value:[16],velocity:[-2]},{frame:18,value:[20]}],segments:[{mode:'continuous'},{mode:'temporal-bezier',outVelocity:[-4],inVelocity:[5],outInfluence:35,inInfluence:80}]};
  const stretched=apply(source,{op:'stretch',numerator:3,denominator:2,origin:2});
  assert.deepEqual(frames(stretched),[2,14,26]);
  vec(stretched.keys[0].velocity!,[2]);
  const a=compileKeyframeGraph(source),b=compileKeyframeGraph(stretched);
  for(let f=2;f<=18;f+=.25){const x=a.sample(f),y=b.sample(2+(f-2)*1.5);vec(y.value,x.value);vec(y.velocity!,x.velocity!.map(v=>v/1.5));}
  const compressed=apply(stretched,{op:'stretch',numerator:2,denominator:3,origin:2});
  assert.deepEqual(frames(compressed),frames(source));
  const huge=apply(graph([0,1073741823,2147483646]),{op:'stretch',numerator:2147483647,denominator:2147483647,origin:0});
  assert.deepEqual(frames(huge),[0,1073741823,2147483646]);
});

test('time reversal swaps temporal handles and named ease, negates velocities and samples exactly in reverse',()=>{
  const source:KeyframeGraph={version:1,keys:[{frame:2,value:[0],velocity:[1]},{frame:6,value:[7],velocity:[2]},{frame:13,value:[30]},{frame:19,value:[20]}],segments:[{mode:'continuous'},{mode:'temporal-bezier',outVelocity:[3],inVelocity:[-2],outInfluence:22,inInfluence:72},{mode:'ease-in'}]};
  const reversed=apply(source,{op:'reverse'});
  assert.deepEqual(frames(reversed),[2,8,15,19]);
  assert.deepEqual(reversed.segments,[{mode:'ease-out'},{mode:'temporal-bezier',outVelocity:[2],inVelocity:[-3],outInfluence:72,inInfluence:22},{mode:'continuous'}]);
  const a=compileKeyframeGraph(source),b=compileKeyframeGraph(reversed);
  for(let f=2;f<=19;f+=.25){const x=a.sample(f,'left'),y=b.sample(21-f,'right');vec(y.value,x.value);vec(y.velocity!,x.velocity!.map(v=>-v));}
  assert.deepEqual(apply(reversed,{op:'reverse'}),source);
  const constantHold:KeyframeGraph={version:1,keys:[{frame:0,value:[4]},{frame:5,value:[4]}],segments:[{mode:'hold'}]};
  assert.deepEqual(apply(constantHold,{op:'reverse'}),constantHold);
  constantHold.keys[1].value=[8];assert.throws(()=>apply(constantHold,{op:'reverse'}),/discontinuous hold/);
});

test('spatial reverse and stretch preserve geometry and arc-length timing',()=>{
  const source:KeyframeGraph={version:1,keys:[{frame:0,value:[0,0]},{frame:10,value:[100,20]}],segments:[{mode:'spatial-bezier',outOffset:[-7,80],inOffset:[10,15],timing:'ease-in'}]};
  const reversed=apply(source,{op:'reverse'},{op:'stretch',numerator:2,denominator:1,origin:0});
  assert.deepEqual(reversed.segments,[{mode:'spatial-bezier',outOffset:[10,15],inOffset:[-7,80],timing:'ease-out'}]);
  const a=compileMotionPath(source),b=compileMotionPath(reversed);
  close(a.length,b.length);
  for(const f of [0,1.5,3,5,7.5,10]){const x=a.sampleFrame(f),y=b.sampleFrame(20-2*f);vec(y.position,x.position);close(y.speed,x.speed/2);vec(y.velocity!,x.velocity!.map(v=>-v/2));}
});

test('stagger returns independent ordered graphs and supports negative steps without mutation',()=>{
  const source=graph([5,15,25]);const graphs=staggerKeyframeGraphs([source,source,source],-2);
  assert.deepEqual(graphs.map(frames),[[5,15,25],[3,13,23],[1,11,21]]);
  assert.deepEqual(graphs.map(g=>g.segments),[source.segments,source.segments,source.segments]);
  graphs[1].keys[0].value[0]=99;assert.equal(graphs[0].keys[0].value[0],0);assert.equal(source.keys[0].value[0],0);
  assert.throws(()=>staggerKeyframeGraphs([source,source],-6),RangeError);
  assert.throws(()=>staggerKeyframeGraphs([source,source],1.5),RangeError);
});

test('invalid operations, bounds, collisions, crossings and missing explicit segments fail atomically',()=>{
  const source=graph(), pristine=structuredClone(source);
  const bad:unknown[]=[{op:'unknown'},{op:'reverse',extra:0},{op:'move',indices:[1],frames:[20]},
    {op:'move',indices:[1],frames:[21]},{op:'move',indices:[2,1],frames:[4,5]},{op:'move',indices:[1,1],frames:[4,5]},
    {op:'move',indices:[1],frames:[]},{op:'move',indices:[1],frames:[3.1]}, {op:'offset',indices:[0],delta:-1},
    {op:'offset',indices:[2],delta:2147483647},{op:'snap',indices:[0,1],step:50,origin:0},{op:'snap',indices:[1],step:0,origin:0},
    {op:'stretch',numerator:1,denominator:3,origin:0},{op:'stretch',numerator:0,denominator:1,origin:0},
    {op:'stretch',numerator:2147483647,denominator:1,origin:0},
    {op:'add',key:{frame:10,value:[1,2]},segments:[line(),line()]},{op:'add',key:{frame:5,value:[1]},segments:[line(),line()]},
    {op:'add',key:{frame:5,value:[1,2]},segments:[line()]},{op:'delete',index:1,segments:[]},
    {op:'delete',index:0,segments:[line()]},{op:'duplicate',index:4,frame:30,segments:[line()]}];
  for(const op of bad)assert.throws(()=>editKeyframeGraph(source,[{op:'offset',indices:[1],delta:0},op as GraphEdit]),RangeError,JSON.stringify(op));
  assert.deepEqual(source,pristine);
  assert.throws(()=>apply({version:1,keys:[{frame:0,value:[0]}],segments:[]},{op:'delete',index:0,segments:[]}),RangeError);
  assert.throws(()=>apply(source,{op:'offset',indices:[1],delta:1},{op:'move',indices:[1],frames:[20]}),RangeError);
  assert.deepEqual(source,pristine);
});

test('data-only validation rejects accessors, sparse and extra fields without calling getters',()=>{
  const source=graph();let calls=0;
  const getter={op:'offset',indices:[1],get delta(){calls++;return 1;}};
  assert.throws(()=>editKeyframeGraph(source,[getter as GraphEdit]),RangeError);
  const key={frame:4,get value(){calls++;return [0,0];}};
  assert.throws(()=>apply(source,{op:'add',key,segments:[line(),line()]}),RangeError);
  const seg={get mode(){calls++;return 'linear' as const;}};
  assert.throws(()=>apply(source,{op:'add',key:{frame:4,value:[1,2]},segments:[seg,line()]}),RangeError);
  const indices=[1];Object.defineProperty(indices,'0',{enumerable:true,get(){calls++;return 1;}});
  assert.throws(()=>apply(source,{op:'offset',indices,delta:1}),RangeError);
  assert.throws(()=>editKeyframeGraph(source,new Array(1)),RangeError);
  assert.throws(()=>staggerKeyframeGraphs(new Array(1),2),RangeError);
  assert.throws(()=>editKeyframeGraph(source,[{op:'reverse',[Symbol('field')]:1} as GraphEdit]),RangeError);
  assert.equal(calls,0);
  const detached=editKeyframeGraph(source,[]);detached.keys[0].value[0]=99;assert.equal(source.keys[0].value[0],0);
});

test('designer fixture produces independently expected key times and samples',()=>{
  const fixture=JSON.parse(fs.readFileSync(new URL('../../../skills/open-mograph/references/keyframe-edit-example.json',import.meta.url),'utf8'));
  const before=structuredClone(fixture);
  const result=editKeyframeGraph(fixture.graph,fixture.operations);
  assert.deepEqual(fixture,before);
  assert.deepEqual(result,fixture.expected);
  const compiled=compileKeyframeGraph(result);
  for(const sample of fixture.samples){const actual=compiled.sample(sample.frame);vec(actual.value,sample.value);vec(actual.velocity!,sample.velocity);}
});


test('auto curves retime together; hold stretching preserves the jump and extreme handle scaling fails closed',()=>{
  const source:KeyframeGraph={version:1,keys:[{frame:3,value:[2]},{frame:7,value:[11]},{frame:19,value:[-4]}],segments:[{mode:'auto'},{mode:'auto'}]};
  const result=apply(source,{op:'stretch',numerator:2,denominator:1,origin:3},{op:'reverse'});
  const a=compileKeyframeGraph(source),b=compileKeyframeGraph(result);
  for(let f=3;f<=19;f+=.25){const x=a.sample(f,'left'),y=b.sample(35-2*(f-3),'right');vec(y.value,x.value);vec(y.velocity!,x.velocity!.map(v=>-v/2));}
  const hold:KeyframeGraph={version:1,keys:[{frame:0,value:[0]},{frame:10,value:[5]}],segments:[{mode:'hold'}]};
  const h=compileKeyframeGraph(apply(hold,{op:'stretch',numerator:2,denominator:1,origin:0}));
  vec(h.sample(19.9).value,[0]);assert.equal(h.sample(20).discontinuous,true);
  for(const [velocity,n,d] of [[1e9,1,2],[Number.MIN_VALUE,2,1]]){
    const extreme:KeyframeGraph={version:1,keys:[{frame:0,value:[0],velocity:[velocity]},{frame:10,value:[1],velocity:[0]}],segments:[{mode:'continuous'}]};
    assert.throws(()=>apply(extreme,{op:'stretch',numerator:n,denominator:d,origin:0}),RangeError);
  }
});
