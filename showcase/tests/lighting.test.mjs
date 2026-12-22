import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {FloatType} from 'three';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {lightMap} from '../../skills/open-mograph/scripts/light-map.mjs';

const base = new URL('../../skills/open-mograph/scripts/', import.meta.url);
const key = {position:[2,0,0], size:[2,2], power:4*Math.PI};
function decode(buf) {
  const map = new RGBELoader().setDataType(FloatType).parse(Uint8Array.from(buf).buffer);
  const rgb = (x,y) => Array.from(map.data.slice((y*map.width+x)*4, (y*map.width+x)*4+3));
  return {...map,rgb};
}
const render = (lights, ambient) => decode(lightMap({lights,ambient},256));

test('rectangular HDR light subtends the expected solid angle and conserves its radiance across the seam', () => {
  // A 2 x 2 rectangle at distance 2. A pixel row's area on the unit sphere
  // is the difference of cosines of its top and bottom inclinations.
  const expected = 4*Math.atan(1/(2*Math.sqrt(6)));
  for (const dir of [1,-1]) {
    const image = render([{...key,position:[2*dir,0,0]}]);
    const {width,height,data,rgb} = image;
    assert.equal(width,256);
    assert.equal(height,128);
    let solidAngle = 0;
    for (let j = 0; j < height; j++) {
      const area = 2*Math.PI/width * (Math.cos(Math.PI*j/height)-Math.cos(Math.PI*(j+1)/height));
      for (let i = 0; i < width; i++) solidAngle += area*data[(j*width+i)*4];
    }
    assert.ok(Math.abs(solidAngle-expected) < .01, 'Measured '+solidAngle);
    assert.deepEqual(rgb(0,64),rgb(255,64));
    assert.equal(rgb(128,64)[0]>0,dir===1);
    assert.equal(rgb(0,64)[0]>0,dir===-1);
  }
});

test('lighting respects roll, vertical sources, color and additive overlap above display white', () => {
  const bar = {...key,size:[2,.3],color:'#00ff00'};
  assert.ok(render([bar]).rgb(141,64)[1]>6);
  const turned=render([{...bar,rollDegrees:90}]);
  assert.equal(turned.rgb(141,64)[1],0);
  assert.ok(turned.rgb(128,51)[1]>6);
  const sky=render([{...key,position:[0,2,0],color:'#ff0000'}]);
  assert.ok(sky.rgb(1,0)[0]>.99);
  assert.equal(sky.rgb(1,127)[0],0);
  const mixed=render([key,key],[.5,0,0]).rgb(128,64);
  assert.ok(Math.abs(mixed[0]-2.5)<.02 && Math.abs(mixed[1]-2)<.02 && mixed[1]===mixed[2]);
  assert.deepEqual(render([]).rgb(0,0),[0,0,0]);
});

test('invalid lights and dimensions fail before the HDR map is written', () => {
  const bad = fill => () => render([{...key,...fill}]);
  assert.throws(bad({size:[0,1]}),/positive/);
  assert.throws(bad({position:[0,0,0]}),/direction/);
  assert.throws(bad({target:[3,0,0]}),/emitting side/);
  assert.throws(bad({color:'#0ff'}),/tint/);
  assert.throws(bad({power:Infinity}),/positive/);
  assert.throws(()=>render([],[-1,0,0]),/ambient/);
  assert.throws(()=>lightMap({lights:[]},257),/width/);
});

test('packaged light map command produces readable RGBE data and refuses to overwrite it', t => {
  const folder=mkdtempSync(join(tmpdir(),'om-light-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const target=join(folder,'light.hdr');
  const file=name=>fileURLToPath(new URL(name,base));
  const run=()=>spawnSync(process.execPath,[file('light-map.mjs'),file('studio-lights.json'),target,'512'],{encoding:'utf8'});
  const first=run();
  assert.equal(first.status,0,first.stderr);
  const bytes=readFileSync(target);
  const {width,height,data}=decode(bytes);
  assert.deepEqual([width,height],[512,256]);
  assert.ok(data.every(Number.isFinite));
  assert.ok(data.some(v=>v>20));
  assert.notEqual(run().status,0);
  assert.deepEqual(bytes,readFileSync(target));
});
