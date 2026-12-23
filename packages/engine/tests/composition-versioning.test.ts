import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {migrateComposition, migrateCompositionJson, SUPPORTED_COMPOSITION_VERSIONS} from '../src/composition-versioning.js';
import {validateComposition, type CompositionDocument} from '../src/composition.js';

const fixtureText = readFileSync(new URL('../../../skills/open-mograph/references/composition-example.json', import.meta.url),'utf8');
const fixture = () => JSON.parse(fixtureText) as CompositionDocument;
const reorder = (v: any): any => Array.isArray(v) ? v.map(reorder) : v !== null && typeof v === 'object'
  ? Object.fromEntries(Object.entries(v).reverse().map(([k,x]) => [k,reorder(x)])) : v;

test('v1 canonical migration preserves all authored fields, identities, references, expressions and array order', () => {
  const doc = fixture();
  const before = JSON.stringify(doc);
  const result = migrateComposition(doc);
  assert.equal(result.valid,true);
  if (!result.valid) return;
  assert.deepEqual(SUPPORTED_COMPOSITION_VERSIONS,[1]);
  assert.equal(result.sourceVersion,1);
  assert.equal(result.targetVersion,1);
  assert.deepEqual(result.steps,[]);
  assert.deepEqual(result.document,doc);
  assert.deepEqual(JSON.parse(result.canonicalJson),doc);
  assert.equal(validateComposition(result.document).valid,true);
  assert.equal(JSON.stringify(doc),before);
  result.document.compositions[0].layers.reverse();
  assert.equal(JSON.stringify(doc),before);
});

test('canonical bytes are deterministic across object key ordering and repeated roundtrips', () => {
  const doc = fixture();
  const a = migrateComposition(doc);
  const b = migrateComposition(reorder(doc));
  assert.ok(a.valid && b.valid);
  assert.equal(a.canonicalJson,b.canonicalJson);
  assert.equal(a.canonicalJson.at(-1),'\n');
  const again = migrateCompositionJson(a.canonicalJson);
  assert.ok(again.valid);
  assert.equal(again.canonicalJson,a.canonicalJson);
  // Layer order itself is not canonicalized.
  doc.compositions[0].layers.reverse();
  const reordered = migrateComposition(doc);
  assert.ok(reordered.valid);
  assert.notEqual(reordered.canonicalJson,a.canonicalJson);
});

test('preserves signed zero, fractional frame timing, multi-turn values and Unicode text', () => {
  const doc = fixture();
  doc.title = '日本語 🌿 " : { } \\';
  const layer = doc.compositions[0].layers[0];
  layer.inFrame = -0;
  layer.transform!.opacity!.keyframes![0].frame = -0.125;
  layer.transform!.rotation = {id:'rotation',valueType:'number',value:1170};
  const result = migrateComposition(doc);
  assert.ok(result.valid);
  const again = migrateCompositionJson(result.canonicalJson);
  assert.ok(again.valid);
  assert.deepEqual(again.document,doc);
  assert.ok(Object.is(again.document.compositions[0].layers[0].inFrame,-0));
});

test('rejects unsupported formats and versions, absent version and invalid target without emitting a copy', () => {
  const doc = fixture();
  for (const input of [null, {...doc,format:'storyboard'}, {...doc,version:0}, {...doc,version:2}, {...doc,version:'1'}, {...doc,version:undefined}]) {
    const result = migrateComposition(input);
    assert.equal(result.valid,false);
    assert.ok(!('document' in result) && !('canonicalJson' in result));
  }
  for (const target of [0,2,1.5,NaN,Infinity]) {
    const result = migrateComposition(doc,target);
    assert.equal(result.valid,false);
    assert.ok(!('canonicalJson' in result));
  }
});

test('rejects invalid references, duplicate IDs, unknown properties and non-JSON input', () => {
  const doc = fixture();
  const broken = fixture();
  broken.compositions[0].layers[0].parentId = 'missing';
  const duplicate = fixture();
  duplicate.assets.push(duplicate.assets[0]);
  for (const input of [broken,duplicate,{...doc,extra:'preserve me'},{...doc,title:NaN},{...doc,title:new Date()}]) {
    assert.equal(migrateComposition(input).valid,false);
  }
  const cyclic: any = fixture();
  cyclic.cycle = cyclic;
  assert.equal(migrateComposition(cyclic).valid,false);
  const sparse = fixture();
  delete sparse.assets[0];
  assert.equal(migrateComposition(sparse).valid,false);
  const hidden = fixture();
  Object.defineProperty(hidden,'hidden',{value:123});
  assert.equal(migrateComposition(hidden).valid,false);
  const symbol = fixture();
  Object.defineProperty(symbol,Symbol('extra'),{value:123,enumerable:true});
  assert.equal(migrateComposition(symbol).valid,false);
  const getter = fixture();
  let called = false;
  Object.defineProperty(getter,'title',{get(){called=true; return 'changed';},enumerable:true});
  assert.equal(migrateComposition(getter).valid,false);
  assert.equal(called,false);
});

test('JSON text migration rejects malformed and duplicate member names rather than discarding data', () => {
  const direct = fixtureText.replace('"version": 1','"version": 1, "version": 1');
  const escaped = fixtureText.replace('"version": 1','"version": 1, "vers\\u0069on": 1');
  assert.notEqual(direct,fixtureText);
  assert.notEqual(escaped,fixtureText);
  for(const input of [direct,escaped,'{"nested":{"x":1,"x":2}}']) {
    const result=migrateCompositionJson(input);
    assert.ok(!result.valid);
    assert.match(result.errors.join(' '),/Duplicate JSON member/);
  }
  assert.equal(migrateCompositionJson('{bad').valid,false);
  assert.ok(migrateCompositionJson(fixtureText).valid);
});

test('JSON scanner walks long escaped strings and rejects nested escaped duplicate names', () => {
  const doc = fixture();
  doc.title = ('"\\:{},[]\u2028').repeat(20);
  const result = migrateCompositionJson(JSON.stringify(doc));
  assert.ok(result.valid);
  assert.equal(result.document.title, doc.title);
  assert.equal(migrateCompositionJson(result.canonicalJson).valid, true);
  const escaped = JSON.stringify(doc.title.repeat(1000));
  const duplicate = '{"array":[{"' + 'x'.repeat(10000) + '":' + escaped
    + ',"' + 'x'.repeat(9999) + '\\u0078":0}]}';
  const rejected = migrateCompositionJson(duplicate);
  assert.ok(!rejected.valid);
  assert.match(rejected.errors.join(' '), /Duplicate JSON member/);
  assert.equal(migrateCompositionJson('{"title":' + escaped.slice(0, -1)).valid, false);
});
