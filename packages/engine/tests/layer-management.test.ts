import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import Ajv from 'ajv';
import {compositionSchema,validateComposition,type CompositionDocument,type CompositionLayer} from '../src/composition.js';
import {editCompositionDocument,inspectLayerStack,type CompositionEdit} from '../src/layer-management.js';
import {compileTransformHierarchy} from '../src/transform-hierarchy.js';
import {inspectRenderer} from '../src/renderer-contract.js';
import {migrateComposition} from '../src/composition-versioning.js';
const fixture=()=>JSON.parse(readFileSync(new URL('../../../skills/open-mograph/references/layer-management-example.json',import.meta.url),'utf8')) as CompositionDocument;
const layer=(id:string,kind:CompositionLayer['kind']='null'):CompositionLayer=>({id,name:id,kind,inFrame:0,outFrame:60,properties:[]});
const main=(d:CompositionDocument)=>d.compositions[0];
const edit=(d:CompositionDocument,...edits:CompositionEdit[])=>editCompositionDocument(d,edits);

test('additive schema, unique marker IDs and stable editorial group semantics',()=>{
  const d=fixture(), ajv=new Ajv({strict:true}).compile(compositionSchema);
  assert.equal(ajv(d),true);assert.equal(validateComposition(d).valid,true);
  const legacy=JSON.parse(readFileSync(new URL('../../../skills/open-mograph/references/composition-example.json',import.meta.url),'utf8'));
  assert.equal(validateComposition(legacy).valid,true);
  main(d).markers!.push({...main(d).markers![0]});
  assert.match(validateComposition(d).errors.join(' '),/duplicate id intro/);
  main(d).markers!.pop();main(d).layers[1].markers![0].durationInFrames=-1;
  assert.equal(ajv(d),false);
});
test('atomic structural edits add composition, media and layer types in explicit front-to-back order',()=>{
  const d=fixture(), before=structuredClone(d);
  const comp={...d.compositions[1],id:'scene',name:'Scene',layers:[]};
  const newLayer={...layer('new','precomp'),source:{kind:'composition' as const,id:'scene'}};
  const out=edit(d,{op:'add-composition',composition:comp},{op:'add-asset',asset:{id:'track',kind:'audio',uri:'track.wav'}},
    {op:'add-layer',compositionId:'scene',index:0,layer:{...layer('sound','audio'),source:{kind:'asset',id:'track'}}},
    {op:'add-layer',compositionId:'main',layer:newLayer,index:0},{op:'move-layer',compositionId:'main',layerId:'background',index:1});
  assert.deepEqual(main(out).layers.map(l=>l.id),['new','background','folder','title','shape','grade','instance','plate','clip']);
  assert.equal(out.compositions[2].layers[0].source?.id,'track');
  assert.deepEqual(d,before);
  newLayer.source.id='changed';assert.equal(main(out).layers[0].source?.id,'scene');
});
test('edits preserve transforms and keyframes, exact trim/start offsets, markers, source and editorial flags',()=>{
  const d=fixture(), title=main(d).layers[1];
  title.transform={opacity:{id:'op',valueType:'number',value:100,keyframes:[{frame:12,value:80,interpolation:'linear'}]}};
  const out=edit(d,{op:'set-layer',compositionId:'main',layerId:'title',patch:{inFrame:-2.5,outFrame:48.5,startFrame:-5,solo:null,shy:true,markers:[{id:'cue',frame:-1,durationInFrames:0.5}]}},
    {op:'set-composition',compositionId:'main',patch:{name:'Changed',markers:null}});
  const t=main(out).layers[1];assert.deepEqual(t.transform,title.transform);
  assert.deepEqual([t.inFrame,t.outFrame,t.startFrame],[-2.5,48.5,-5]);
  assert.equal(t.solo,undefined);assert.equal(t.shy,true);assert.equal(t.markers![0].frame,-1);
  assert.equal(main(out).markers,undefined);assert.equal(main(out).name,'Changed');
  assert.equal(title.solo,true);
});
test('stack timing, local solo and shy listing are independent; group membership does not inherit',()=>{
  const d=fixture();const list=inspectLayerStack(d,'main',12,true);
  assert.deepEqual(list.filter(l=>l.previewCandidate).map(l=>l.id),['title']);
  assert.deepEqual(list.filter(l=>!l.listed).map(l=>l.id),['folder','shape']);
  assert.equal(list.find(l=>l.id==='title')!.listed,true);
  assert.equal(list.find(l=>l.id==='plate')!.locked,true);
  assert.equal(inspectLayerStack(d,'nested',12).filter(l=>l.previewCandidate).length,1);
  assert.equal(inspectLayerStack(d,'main',60).some(l=>l.previewCandidate),false);
  const disabled=edit(d,{op:'set-layer',compositionId:'main',layerId:'title',patch:{enabled:false}});
  assert.equal(inspectLayerStack(disabled,'main',12).some(l=>l.previewCandidate),false);
  const noSolo=edit(d,{op:'set-layer',compositionId:'main',layerId:'title',patch:{solo:false}});
  assert.equal(inspectLayerStack(noSolo,'main',12,true).find(l=>l.id==='shape')!.previewCandidate,true);
});
test('locked layers require explicit unlock; deletions refuse unresolved dependencies and are atomic',()=>{
  const d=fixture(), before=structuredClone(d);
  assert.throws(()=>edit(d,{op:'remove-layer',compositionId:'main',layerId:'plate'}),/Locked layer/);
  assert.throws(()=>edit(d,{op:'set-layer',compositionId:'main',layerId:'plate',patch:{locked:false,name:'x'}}),/Locked layer/);
  assert.throws(()=>edit(d,{op:'remove-composition',compositionId:'nested'}),/existing composition source/);
  assert.throws(()=>edit(d,{op:'remove-layer',compositionId:'main',layerId:'folder'}),/groupId/);
  assert.throws(()=>edit(d,{op:'remove-asset',assetId:'plate'}),/asset source/);
  assert.throws(()=>edit(d,{op:'set-composition',compositionId:'main',patch:{name:'changed'}},{op:'remove-layer',compositionId:'main',layerId:'nonexistent'}),/Unknown ID/);
  assert.deepEqual(d,before);
  const out=edit(d,{op:'set-layer',compositionId:'main',layerId:'plate',patch:{locked:false}},
    {op:'remove-layer',compositionId:'main',layerId:'plate'},{op:'remove-asset',assetId:'plate'});
  assert.equal(out.assets.some(x=>x.id==='plate'),false);
  assert.equal(main(out).layers.some(x=>x.id==='plate'),false);
});
test('group references are same-comp editorial only and cannot cycle or be render parents',()=>{
  const d=fixture();
  assert.throws(()=>edit(d,{op:'set-layer',compositionId:'main',layerId:'folder',patch:{groupId:'folder'}}),/editorial groups.*cycle/);
  assert.throws(()=>edit(d,{op:'set-layer',compositionId:'main',layerId:'shape',patch:{groupId:'title'}}),/groupId/);
  assert.throws(()=>edit(d,{op:'set-layer',compositionId:'main',layerId:'shape',patch:{parentId:'folder'}}),/editorial group cannot be/);
  assert.throws(()=>compileTransformHierarchy(d).sample('main','folder',0),/no transform/);
  const r=inspectRenderer(d,'canvas');assert.equal(r.valid,true);
  if (r.valid) {
    assert.ok(r.diagnostics.some(x=>x.code==='layer-metadata'));
    assert.ok(r.diagnostics.some(x=>x.code==='layer-kind'));
    assert.deepEqual(r.source,d);
  }
});
test('reject invalid or ambiguous plans, accessor execution, references, IDs and indices',()=>{
  const d=fixture();
  const invoke=(v:unknown)=>editCompositionDocument(d,v as CompositionEdit[]);
  for(const plan of [[],[{op:'bogus'}],[{op:'move-layer',compositionId:'main',layerId:'title',index:8}],
    [{op:'move-layer',compositionId:'main',layerId:'title',index:1.5}],
    [{op:'set-layer',compositionId:'main',layerId:'title',patch:{id:'other'}}],
    [{op:'set-layer',compositionId:'main',layerId:'title',patch:{outFrame:0}}],
    [{op:'add-layer',compositionId:'main',layer:layer('title'),index:0}],
    [{op:'set-root',compositionId:'missing'}],
    [{op:'set-root',compositionId:'main',other:true}]]) assert.throws(()=>invoke(plan));
  let touched=false;const malicious={get op(){touched=true;return 'set-root';},compositionId:'main'};
  assert.throws(()=>invoke([malicious]),/non-JSON property/);assert.equal(touched,false);
});
test('dependency references survive reordering; root changes and safe source removal are explicit',()=>{
  const d=fixture(), t=main(d).layers[1];
  t.parentId='shape';t.properties=[{id:'v',valueType:'number',value:1,expression:{language:'open-mograph',source:'n',enabled:true,bindings:[{name:'n',layerId:'shape',propertyId:'n'}]}}];
  main(d).layers[2].properties=[{id:'n',valueType:'number',value:1}];
  assert.throws(()=>edit(d,{op:'remove-layer',compositionId:'main',layerId:'shape'}),/missing parent\/matte|binding/);
  const out=edit(d,{op:'move-layer',compositionId:'main',layerId:'shape',index:0},{op:'set-root',compositionId:'nested'},
    {op:'remove-layer',compositionId:'main',layerId:'instance'});
  assert.equal(out.rootCompositionId,'nested');assert.equal(main(out).layers.find(l=>l.id==='title')!.parentId,'shape');
  assert.equal(migrateComposition(out).valid,true);
});
