import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import Ajv from 'ajv';
import {compositionSchema, validateComposition, type CompositionDocument, type CompositionProperty} from '../src/composition.js';

const example = () => JSON.parse(readFileSync(new URL('../../../skills/open-mograph/references/composition-example.json', import.meta.url),'utf8')) as CompositionDocument;
const check = (edit: (d: CompositionDocument) => void, pattern?: RegExp) => {
  const doc = example();
  edit(doc);
  const res = validateComposition(doc);
  assert.equal(res.valid, false, JSON.stringify(doc));
  assert.ok(res.errors.length);
  if (pattern) assert.match(res.errors.join('\n'), pattern);
};

test('composition fixture validates with JSON Schema and semantic checks, is not modified', () => {
  const doc = example();
  const before = JSON.stringify(doc);
  const schemaValidate = new Ajv({strict: true}).compile(compositionSchema);
  assert.equal(schemaValidate(doc), true, JSON.stringify(schemaValidate.errors));
  assert.deepEqual(validateComposition(doc), {valid:true, errors:[]});
  assert.equal(JSON.stringify(doc), before);
  assert.deepEqual(validateComposition(JSON.parse(before)), {valid:true, errors:[]});
});

test('rejects unrecognized versions, shapes, invalid values, non-JSON input and wrong transform types', () => {
  for (const input of [null, {}, [], {version:1}, {...example(),version:2}, {...example(),unknown:true}])
    assert.equal(validateComposition(input).valid, false);
  check(d => {d.compositions[0].fps = Infinity;}, /finite/);
  check(d => {d.compositions[0].layers[0].transform!.position = {id:'position',valueType:'vector2',value:[1,2,3] as never};});
  check(d => {d.compositions[0].layers[0].transform!.position = {id:'position',valueType:'text',value:'x'} as never;});
  check(d => {d.compositions[0].layers[0].transform!.opacity!.keyframes![0].value='bad' as never;});
  check(d => {d.compositions[0].layers[5].properties[0].value=[1,-1,1,1] as never;});
  const circular: any = example();
  circular.assets.push(circular);
  assert.match(validateComposition(circular).errors[0], /circular/);
  assert.equal(validateComposition({...example(),title:undefined}).valid,false);
  assert.equal(validateComposition({...example(),title:new Date()}).valid,false);
});

test('rejects duplicate IDs, missing root, incompatible sources and dangling references', () => {
  check(d => {d.rootCompositionId='missing';}, /missing composition/);
  check(d => {d.assets.push(d.assets[0]);}, /duplicate id/);
  check(d => {d.compositions.push(d.compositions[0]);}, /duplicate id/);
  check(d => {d.compositions[0].layers.push(d.compositions[0].layers[0]);}, /duplicate id/);
  check(d => {d.compositions[0].layers[0].properties.push(d.compositions[0].layers[0].transform!.position!);}, /duplicate id/);
  check(d => {d.compositions[0].layers[6].source!.id='image';}, /incompatible asset/);
  check(d => {d.compositions[0].layers[2].source!.id='missing';}, /precomp needs/);
  check(d => {d.compositions[0].layers[0].parentId='missing';}, /missing parent/);
  check(d => {d.compositions[0].layers[2].matte!.layerId='missing';}, /missing parent\/matte/);
  check(d => {d.compositions[0].layers[0].source={kind:'asset',id:'image'};}, /unexpected source/);
});

test('rejects invalid key ordering, layer bounds, paths and nested IDs', () => {
  check(d => {d.compositions[0].layers[0].transform!.opacity!.keyframes![1].frame=0;}, /strictly increasing/);
  check(d => {d.compositions[0].layers[0].outFrame=0;}, /outFrame/);
  check(d => {d.compositions[0].layers[3].masks![0].path.value.outTangents.pop();}, /tangent counts/);
  check(d => {d.compositions[0].layers[0].effects!.push(d.compositions[0].layers[0].effects![0]);}, /duplicate id/);
  check(d => {d.compositions[0].layers[3].masks!.push(d.compositions[0].layers[3].masks![0]);}, /duplicate id/);
  const d=example();
  d.compositions[0].layers[0].transform!.opacity!.keyframes![0].frame=-0.5;
  d.compositions[0].layers[0].inFrame=-10;
  assert.equal(validateComposition(d).valid,true);
});

test('rejects parent/matte and precomp cycles, including self and mixed relations', () => {
  check(d => {d.compositions[0].layers[0].parentId='title';}, /parent\/matte.*cycle/);
  check(d => {d.compositions[0].layers[1].matte={layerId:'title',mode:'alpha'};}, /parent\/matte.*cycle/);
  check(d => {d.compositions[0].layers[2].source!.id='main';}, /precompositions.*cycle/);
  check(d => {d.compositions[1].layers[0].kind='precomp'; d.compositions[1].layers[0].source={kind:'composition',id:'main'};}, /precompositions.*cycle/);
});

test('stores expression source without evaluating; checks declared bindings and cycles', () => {
  const prop = (d: CompositionDocument) => d.compositions[0].layers[0].effects![0].parameters[0];
  check(d => {prop(d).expression!.bindings![0].propertyId='missing';}, /missing expression binding target/);
  check(d => {prop(d).expression!.bindings!.push(prop(d).expression!.bindings![0]);}, /duplicate expression binding/);
  check(d => {prop(d).expression!.enabled=true; prop(d).expression!.source=' ';}, /enabled expression is empty/);
  check(d => {prop(d).expression!.enabled=true; prop(d).expression!.bindings=[{name:'self',layerId:'title',propertyId:'strength'}];}, /expression bindings.*cycle/);
  const d=example();
  prop(d).expression!.enabled=true;
  prop(d).expression!.source='throw new Error("never evaluate this")';
  assert.equal(validateComposition(d).valid,true);
  // Property IDs are local to layers, not global.
  const p: CompositionProperty={id:'opacity',valueType:'number',value:1};
  d.compositions[0].layers[1].properties.push(p);
  assert.equal(validateComposition(d).valid,true);
});
