import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {compileTransformHierarchy, mapHierarchyPoint} from '../src/transform-hierarchy.js';
import {transformCompositionPoint2D} from '../src/composition-space.js';
import {inspectRenderer} from '../src/renderer-contract.js';
import type {CompositionDocument, CompositionLayer, CompositionProperty} from '../src/composition.js';
const fixture=()=>JSON.parse(readFileSync(new URL('../../../skills/open-mograph/references/transform-hierarchy-example.json',import.meta.url),'utf8')) as CompositionDocument;
const near=(actual:readonly number[],expected:readonly number[])=>{
  assert.equal(actual.length,expected.length);
  actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-9,`${v} != ${expected[i]}`));
};
const vector3=(id:string,value:[number,number,number]):CompositionProperty<'vector3'>=>({id,valueType:'vector3',value});
const scalar=(id:string,value:number):CompositionProperty<'number'>=>({id,valueType:'number',value});
const vec=(id:string,value:[number,number]):CompositionProperty<'vector2'>=>({id,valueType:'vector2',value});
test('anchor maps to position and parent null rotates scaled child in authored sample pixels',()=>{
  const d=fixture(), h=compileTransformHierarchy(d), s=h.sample('root','title',5);
  near(mapHierarchyPoint(s.local,[2,3,0]),[20,10,0]);
  near(mapHierarchyPoint(s.world,[2,3,0]),[90,90,0]);
  near(mapHierarchyPoint(s.world,[4,5,0]),[88,94,0]);
  const expected=transformCompositionPoint2D([4,5],{anchor:[2,3],position:[20,10],scale:[100,100],rotation:0});
  near(mapHierarchyPoint(s.local,[4,5,0]),[...expected,0]);
  assert.equal(s.opacity,70);assert.equal(s.active,true);
  assert.equal(h.sample('root','rig',5).active,false);
  assert.equal(inspectRenderer(d,'canvas').valid,true);
  const r=inspectRenderer(d,'canvas');
  if(r.valid) assert.ok(r.diagnostics.some(x=>x.code==='hierarchy'));
});
test('linear subframes, outgoing hold, exact keys and endpoint clamps',()=>{
  const h=compileTransformHierarchy(fixture());
  for(const [f,x] of [[-1,10],[2.5,15],[5,20],[9.5,29],[10,30],[14.5,30],[20,50],[100,50]]){
    near(mapHierarchyPoint(h.sample('root','title',f).local,[2,3,0]),[x,10,0]);
  }
  assert.equal(h.sample('root','title',-1).active,false);
  assert.equal(h.sample('root','title',60).active,false);
});
test('nested instances have distinct placement, source clock and opacity; no parenting opacity inheritance',()=>{
  const h=compileTransformHierarchy(fixture());
  const a=h.sampleInstance(['instance-a'],'child',12), b=h.sampleInstance(['instance-b'],'child',12);
  assert.equal(a.frame,4);assert.equal(b.frame,6);
  near(mapHierarchyPoint(a.world,[0,0,0]),[108,20,0]);
  near(mapHierarchyPoint(b.world,[0,0,0]),[212,30,0]);
  assert.equal(a.opacity,80);assert.equal(a.instances[0].opacity,60);
  assert.equal(b.instances[0].opacity,40);assert.equal(a.active,true);
  assert.equal(h.sampleInstance(['instance-a'],'child',3).active,false);
  assert.equal(h.sampleInstance(['instance-a'],'child',46).active,false);
  assert.throws(()=>h.sampleInstance(['title'],'child',12),/Not a precomp/);
  assert.throws(()=>h.sampleInstance(['instance-a'],'missing',12),/Unknown layer/);
});
test('nested multiple levels apply each instance clock, anchor and parent transform',()=>{
  const d=fixture(), sub=d.compositions[1];
  sub.layers.push({id:'inner',name:'inner',kind:'precomp',source:{kind:'composition',id:'third'},inFrame:0,outFrame:20,startFrame:1,parentId:'child',transform:{position:vec('p',[4,5]),anchorPoint:vec('a',[1,2])},properties:[]});
  d.compositions.push({id:'third',name:'third',fps:30,width:50,height:50,durationInFrames:50,layers:[{id:'leaf',name:'leaf',kind:'shape',inFrame:0,outFrame:50,properties:[]}]});
  const r=compileTransformHierarchy(d).sampleInstance(['instance-a','inner'],'leaf',12);
  assert.equal(r.frame,6);near(mapHierarchyPoint(r.world,[0,0,0]),[111,23,0]);
  assert.equal(r.instances.length,2);
});
test('fixed-axis 3D rotations apply X then Y then Z; mirrors and singular forward transforms',()=>{
  const d=fixture(), layers=d.compositions[0].layers;
  const parent:CompositionLayer={id:'3d-parent',name:'3d parent',kind:'null',inFrame:0,outFrame:60,properties:[],transform:{position:vector3('p',[10,20,30]),rotation:vector3('r',[90,90,90])}};
  const child:CompositionLayer={id:'3d-child',name:'3d child',kind:'shape',inFrame:0,outFrame:60,parentId:parent.id,properties:[],transform:{anchorPoint:vector3('a',[1,2,3]),position:vector3('p',[1,0,0]),scale:vector3('s',[-100,200,0])}};
  layers.push(child,parent);
  const s=compileTransformHierarchy(d).sample('root',child.id,0);
  assert.equal(s.dimension,3);
  near(mapHierarchyPoint(s.world,[1,2,3]),[10,20,29]);
  // Local offset (-1,4,0); Rx -> (-1,0,4), Ry -> (4,0,1), Rz -> (0,4,1).
  near(mapHierarchyPoint(s.world,[2,4,99]),[10,24,30]);
});
test('detached validated input, independent outputs, cycle and malformed input rejected',()=>{
  const d=fixture(), h=compileTransformHierarchy(d);
  d.compositions[0].layers[1].parentId='missing';
  assert.throws(()=>compileTransformHierarchy(d),/Invalid composition/);
  const s=h.sample('root','title',5);
  (s.world as number[])[3]=999;
  near(mapHierarchyPoint(h.sample('root','title',5).world,[2,3,0]),[90,90,0]);
  const c=fixture();c.compositions[0].layers[0].parentId='title';
  assert.throws(()=>compileTransformHierarchy(c),/cycle/);
  assert.throws(()=>h.sample('root','title',Infinity),/Non-finite/);
});
test('unsupported transform features refuse evaluation without silently substituting values',()=>{
  const d=fixture(), layer=d.compositions[0].layers[1];
  layer.transform!.scale=vector3('mixed',[100,100,100]);
  assert.throws(()=>compileTransformHierarchy(d).sample('root','title',5),/Mixed transform/);
  delete layer.transform!.scale;
  layer.transform!.position!.keyframes![0].interpolation='bezier';
  assert.throws(()=>compileTransformHierarchy(d).sample('root','title',5),/Bézier/);
  layer.transform!.position!.keyframes![0].interpolation='linear';
  layer.transform!.opacity=scalar('o',101);
  assert.throws(()=>compileTransformHierarchy(d).sample('root','title',5),/opacity/);
  layer.transform!.opacity={...scalar('o',70),expression:{language:'after-effects',source:'time',enabled:true}};
  assert.throws(()=>compileTransformHierarchy(d).sample('root','title',5),/expression/);
  d.compositions[1].pixelAspectRatio=2;
  assert.throws(()=>compileTransformHierarchy(d).sampleInstance(['instance-a'],'child',12),/square-pixel/);
});
test('mixed parent dimensions and overflow fail; ancestor opacity does not block geometry',()=>{
  const d=fixture(), rig=d.compositions[0].layers[0];
  rig.transform!.opacity={...scalar('o',70),expression:{language:'after-effects',source:'time',enabled:true}};
  assert.equal(compileTransformHierarchy(d).sample('root','title',5).opacity,70);
  rig.transform={position:vector3('p',[0,0,0])};
  assert.throws(()=>compileTransformHierarchy(d).sample('root','title',5),/Mixed parent/);
  assert.throws(()=>mapHierarchyPoint([1e308,0,0,0,0,1,0,0,0,0,1,0],[10,0,0]),/Non-finite/);
});
