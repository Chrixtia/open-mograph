import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Group, Vector3} from 'three';
import {inspectRenderer, rendererCapability, RENDERER_IDS, type RendererId} from '../src/renderer-contract.js';
import {transformCompositionPoint2D, compositionToCentered3D} from '../src/composition-space.js';
import type {CompositionDocument} from '../src/composition.js';
const fixture = (name='renderer-example') => JSON.parse(readFileSync(new URL(
  '../../../skills/open-mograph/references/'+name+'.json',import.meta.url),'utf8')) as CompositionDocument;
const report = (doc:unknown, renderer:RendererId) => {
  const r=inspectRenderer(doc,renderer);
  if(!r.valid) throw Error(r.errors.join('; '));
  return r;
};
const near = (a:number,b:number) => assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);

test('five backends declare mapping-only capability and return independent declarations',()=>{
  for(const id of RENDERER_IDS){
    const c=rendererCapability(id);
    assert.equal(c.evidence,'numeric-mapping-only');
    assert.deepEqual(c.interpolation,['hold','linear']);
    assert.ok(c.transformSlots.position);
    assert.equal(c.timeUnit,id==='remotion'?'frame':'second');
    assert.equal(c.squarePixelsOnly,!['ae','aep'].includes(id));
  }
  const c=rendererCapability('ae');
  (c.transformSlots.position as {target:string}).target='tamper';
  assert.equal(rendererCapability('ae').transformSlots.position?.target,'ADBE Transform Group/ADBE Position');
  assert.throws(()=>rendererCapability('unknown' as RendererId),/Unknown renderer/);
});

test('AE and native AEP map explicit match-name paths, percent, degrees and fractional seconds',()=>{
  const doc=fixture();
  for(const id of ['ae','aep'] as const){
    const r=report(doc,id), l=r.compositions[0].layers[0];
    assert.equal(r.rendered,false);
    assert.deepEqual(r.diagnostics,[]);
    assert.deepEqual(l.timing,{in:-1/30,out:3,start:0.5/30});
    const p=l.properties.find(p=>p.propertyId==='position')!;
    assert.equal(p.target,'ADBE Transform Group/ADBE Position');
    assert.deepEqual(p.value,[460,140]);
    assert.deepEqual(p.keys,[{time:0.5/30,value:[460,140],interpolation:'hold'},{time:1,value:[560,140],interpolation:'linear'}]);
    assert.equal(l.properties.find(p=>p.propertyId==='rotation')!.target,'ADBE Transform Group/ADBE Rotate Z');
    assert.deepEqual(l.properties.find(p=>p.propertyId==='scale')!.value,[125,-50]);
  }
});

test('Remotion and Canvas map local anchor offset, scale, clockwise angle and clock without quantization',()=>{
  const d=fixture();
  for(const id of ['remotion','canvas'] as const){
    const l=report(d,id).compositions[0].layers[0], v=(p:string)=>l.properties.find(k=>k.propertyId===p)!;
    assert.deepEqual(v('anchor').value,[-10,-20]);
    assert.deepEqual(v('scale').value,[1.25,-0.5]);
    assert.equal(v('rotation').value,id==='canvas'?Math.PI/2:90);
    assert.equal(v('position').keys[0].time,id==='canvas'?0.5/30:0.5);
    const point=[12,24] as const;
    const [x,y]=v('anchor').value as number[], [sx,sy]=v('scale').value as number[];
    const [px,py]=v('position').value as number[];
    const a=id==='canvas'?v('rotation').value as number:(v('rotation').value as number)*Math.PI/180;
    const u=(point[0]+x)*sx,w=(point[1]+y)*sy;
    const expected=transformCompositionPoint2D(point,{anchor:[10,20],position:[460,140],scale:[125,-50],rotation:90});
    near(px+Math.cos(a)*u-Math.sin(a)*w,expected[0]);near(py+Math.sin(a)*u+Math.cos(a)*w,expected[1]);
  }
});

test('Three pivot/child transform matches composition-space point in actual Three math',()=>{
  const doc=fixture(), r=report(doc,'three'), comp=doc.compositions[0];
  const p=r.compositions[0].layers[0].properties, value=(id:string)=>p.find(x=>x.propertyId===id)!.value;
  const pivot=new Group(), content=new Group();
  pivot.position.fromArray(value('position') as number[]);
  pivot.scale.fromArray(value('scale') as number[]);
  pivot.rotation.z=value('rotation') as number;
  content.position.fromArray(value('anchor') as number[]);
  pivot.add(content);pivot.updateMatrixWorld(true);
  const mapped=content.localToWorld(new Vector3(0.12,-0.24,0));
  const [x,y]=transformCompositionPoint2D([12,24],{anchor:[10,20],position:[460,140],scale:[125,-50],rotation:90});
  const expected=compositionToCentered3D([x,y,0],comp);
  mapped.toArray().forEach((n,i)=>near(n,expected[i]));
});

test('source retains all unsupported hierarchy, generic props, masks, matte, effects, controllers and expressions',()=>{
  const doc=fixture('composition-example'), original=structuredClone(doc);
  const r=report(doc,'canvas');
  const codes=new Set(r.diagnostics.map(d=>d.code));
  for(const code of ['hierarchy','effect','mask','matte','controller','property','layer-content','layer-kind']) assert.ok(codes.has(code as never),code);
  assert.equal(r.compositions[0].layers[0].properties.length,0);
  assert.deepEqual(doc,original);assert.deepEqual(r.source,original);
  r.source.compositions[0].layers[0].name='change';
  assert.deepEqual(doc,original);
  for(const d of r.diagnostics) {
    let v:unknown=original;
    for(const p of d.path.split('/').slice(1)) v=(v as Record<string,unknown>)[p];
    assert.notEqual(v,undefined,d.path);
  }
});

test('unsupported Bezier, enabled expressions, 3D, PAR, opacity and Three material opacity fail closed',()=>{
  const doc=fixture(), layer=doc.compositions[0].layers[0], t=layer.transform!;
  t.position!.keyframes![0].interpolation='bezier';
  t.scale!.expression={language:'open-mograph',source:'2',enabled:true};
  t.opacity={id:'opacity',valueType:'number',value:50};
  let r=report(doc,'three');
  assert.deepEqual(r.compositions[0].layers[0].properties.map(p=>p.propertyId),['anchor','rotation']);
  for(const code of ['interpolation','expression','transform-slot']) assert.ok(r.diagnostics.some(x=>x.code===code),code);
  t.opacity.value=101;
  r=report(doc,'ae');assert.ok(r.diagnostics.some(x=>x.code==='range'));
  t.scale!.expression!.enabled=false;
  r=report(doc,'canvas');assert.ok(r.compositions[0].layers[0].properties.some(p=>p.propertyId==='scale'));
  assert.ok(r.diagnostics.some(x=>x.code==='expression'));
  doc.compositions[0].pixelAspectRatio=2;
  r=report(doc,'remotion');assert.ok(r.diagnostics.some(x=>x.code==='pixel-aspect'));
  assert.deepEqual(r.compositions[0].layers[0].properties,[]);
  t.position={id:'position',valueType:'vector3',value:[1,2,3]};
  r=report(doc,'ae');assert.ok(r.diagnostics.some(x=>x.code==='transform-dimension'));
  assert.deepEqual(r.compositions[0].layers[0].properties,[]);
});

test('invalid input produces no mapping; mapped keys that lose time identity or overflow are withheld',()=>{
  assert.equal(inspectRenderer({version:2},'ae').valid,false);
  const doc=fixture(), t=doc.compositions[0].layers[0].transform!;
  // At extreme values, distinct finite frames can produce non-finite seconds.
  doc.compositions[0].fps=0.5;
  t.rotation!.keyframes=[{frame:Number.MAX_VALUE,value:90,interpolation:'linear'}];
  const r=report(doc,'ae');
  assert.ok(r.diagnostics.some(x=>x.path.endsWith('/rotation')));
  assert.equal(r.compositions[0].layers[0].properties.some(p=>p.propertyId==='rotation'),false);
  assert.ok(report(doc,'remotion').compositions[0].layers[0].properties.some(p=>p.propertyId==='rotation'));
  doc.compositions[0].fps=24;
  t.rotation!.keyframes=[{frame:7,value:90,interpolation:'linear'},
    {frame:7.000000000000001,value:100,interpolation:'linear'}];
  assert.equal(7/24,7.000000000000001/24);
  const collapsed=report(doc,'aep');
  assert.ok(collapsed.diagnostics.some(x=>x.code==='time' && x.path.endsWith('/rotation/keyframes')));
  assert.equal(collapsed.compositions[0].layers[0].properties.some(p=>p.propertyId==='rotation'),false);
  assert.equal(report(doc,'remotion').compositions[0].layers[0].properties.find(p=>p.propertyId==='rotation')!.keys.length,2);
});

test('support for opacity is numeric percent or unit coverage, not inferred from a material or generic property',()=>{
  const doc=fixture(), t=doc.compositions[0].layers[0].transform!;
  t.opacity={id:'opacity',valueType:'number',value:85,keyframes:[{frame:1,value:50,interpolation:'linear'}]};
  for(const id of ['ae','aep','remotion','canvas'] as const){
    const p=report(doc,id).compositions[0].layers[0].properties.find(p=>p.propertyId==='opacity')!;
    assert.equal(p.value,id==='ae'||id==='aep'?85:0.85);
    assert.equal(p.keys[0].value,id==='ae'||id==='aep'?50:0.5);
  }
  assert.ok(report(doc,'three').diagnostics.some(d=>d.code==='transform-slot'));
});

test('radian mapping rejects phase-unsafe rotations without discarding authored turns',()=>{
  const doc=fixture(), rotation=doc.compositions[0].layers[0].transform!.rotation!;
  rotation.value=1080+90;
  for(const target of ['canvas','three'] as const){
    const r=report(doc,target);
    const mapped=r.compositions[0].layers[0].properties.find(p=>p.propertyId==='rotation')!;
    near(mapped.value as number,(target==='three'?-1:1)*1170*(Math.PI/180));
  }
  rotation.keyframes=[{frame:1,value:1e18,interpolation:'linear'}];
  for(const target of ['canvas','three'] as const){
    const r=report(doc,target);
    assert.ok(r.diagnostics.some(d=>d.code==='range' && d.path.endsWith('/rotation')));
    assert.ok(!r.compositions[0].layers[0].properties.some(p=>p.propertyId==='rotation'));
    assert.deepEqual(r.source,doc);
  }
  assert.ok(report(doc,'ae').compositions[0].layers[0].properties.some(p=>p.propertyId==='rotation'));
});
