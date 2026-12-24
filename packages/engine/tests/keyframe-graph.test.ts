import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {compileKeyframeGraph, validateKeyframeGraph, type GraphSegment, type KeyframeGraph} from '../src/keyframe-graph.js';

const close = (actual: number, expected: number, tolerance = 1e-7) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const vec = (actual: number[] | null, expected: number[], tolerance = 1e-7) => {
  assert.ok(actual); assert.equal(actual.length, expected.length);
  actual.forEach((v, i) => close(v, expected[i], tolerance));
};
const two = (segment: GraphSegment): KeyframeGraph => ({
  version: 1, keys: [{frame: 0, value: [0]}, {frame: 10, value: [100]}], segments: [segment],
});

test('linear and hold segments provide signed velocity, step semantics and clamped exterior', () => {
  const linear = compileKeyframeGraph({version: 1, keys: [{frame: 0, value: [10, 20]}, {frame: 10, value: [40, -20]}], segments: [{mode: 'linear'}]});
  vec(linear.sample(5).value, [25, 0]); vec(linear.sample(5).velocity, [3, -4]); close(linear.sample(5).speed!, 5);
  vec(linear.sample(-1).value, [10, 20]); vec(linear.sample(11).velocity, [0, 0]);
  const hold = compileKeyframeGraph(two({mode: 'hold'}));
  vec(hold.sample(9.999).value, [0]); close(hold.sample(9.999).speed!, 0);
  for (const side of ['left', 'right'] as const) {
    assert.deepEqual(hold.sample(10, side), {frame: 10, value: [100], velocity: null, speed: null, discontinuous: true});
  }
  close(hold.sample(11).speed!, 0);
  const constant = compileKeyframeGraph({version: 1, keys: [{frame: 4, value: [30]}], segments: []});
  vec(constant.sample(44).value, [30]); close(constant.sample(4).speed!, 0);
});

test('named ease modes match independent polynomial samples and endpoint speeds', () => {
  for (const [mode, value, velocity, start, end] of [
    ['ease-in', 6.25, 5, 0, 20], ['ease-out', 43.75, 15, 20, 0], ['ease-in-out', 15.625, 11.25, 0, 0],
  ] as const) {
    const g = compileKeyframeGraph(two({mode}));
    close(g.sample(2.5).value[0], value); close(g.sample(2.5).velocity![0], velocity);
    close(g.sample(0).speed!, start); close(g.sample(10).speed!, end);
  }
});

test('temporal Bézier reproduces independent cubic time/value and signed handle slopes', () => {
  const g = compileKeyframeGraph(two({mode: 'temporal-bezier', outVelocity: [2], inVelocity: [-4], outInfluence: 25, inInfluence: 50}));
  // Cubic time controls [0,2.5,5,10], value controls [0,5,120,100].
  const cubic = (v: number[], t: number) => (1-t)**3*v[0]+3*(1-t)**2*t*v[1]+3*(1-t)*t*t*v[2]+t**3*v[3];
  const derivative = (v: number[], t: number) => 3*((1-t)**2*(v[1]-v[0])+2*(1-t)*t*(v[2]-v[1])+t*t*(v[3]-v[2]));
  for (const t of [0, .1, .25, .5, .75, .9, 1]) {
    const time = [0,2.5,5,10], value = [0,5,120,100];
    const p = g.sample(cubic(time, t));
    close(p.value[0], cubic(value, t));
    close(p.velocity![0], derivative(value, t)/derivative(time, t));
  }
  close(g.sample(0).velocity![0], 2); close(g.sample(10).velocity![0], -4);
  assert.ok(g.sample(9).value[0] > 100, 'authored overshoot must not be clipped');
});

test('auto and continuous reuse shared tangent math across uneven key spacing and expose side derivatives', () => {
  const keys = [{frame: 0, value: [0]}, {frame: 10, value: [20]}, {frame: 30, value: [100]}];
  const auto = compileKeyframeGraph({version: 1, keys, segments: [{mode: 'auto'}, {mode: 'auto'}]});
  close(auto.sample(10, 'left').speed!, 3); close(auto.sample(10, 'right').speed!, 3);
  close(auto.sample(5).value[0], 8.75); close(auto.sample(5).velocity![0], 1.75);
  const continuous = compileKeyframeGraph({version: 1, keys: keys.map((k, i) => ({...k, velocity: [[0], [5], [0]][i]})), segments: [{mode: 'continuous'}, {mode: 'continuous'}]});
  close(continuous.sample(10, 'left').speed!, 5); close(continuous.sample(10).speed!, 5);
  close(continuous.sample(0).speed!, 0); close(continuous.sample(30).speed!, 0);
  const mixed = compileKeyframeGraph({version: 1, keys, segments: [{mode: 'linear'}, {mode: 'linear'}]});
  close(mixed.sample(10, 'left').speed!, 2); close(mixed.sample(10).speed!, 4);
  assert.throws(() => compileKeyframeGraph({version: 1, keys, segments: [{mode: 'continuous'}, {mode: 'continuous'}]}), /velocity/);
});

test('original 2D spatial fixture matches analytical coordinates and speed in shuffled frame order', () => {
  const fixture = JSON.parse(fs.readFileSync(new URL('../../../skills/open-mograph/references/keyframe-graph-example.json', import.meta.url), 'utf8'));
  const graph = compileKeyframeGraph(fixture);
  for (const [frame, value, velocity, speed] of [
    [5,[50,75],[15,0],15], [0,[0,0],[0,30],30], [10,[100,0],[0,-30],30],
    [2.5,[15.625,56.25],[11.25,15],18.75], [7.5,[84.375,56.25],[11.25,-15],18.75], [5,[50,75],[15,0],15],
  ] as [number,number[],number[],number][]) {
    const p = graph.sample(frame); vec(p.value,value); vec(p.velocity,velocity); close(p.speed!,speed);
  }
  fixture.segments[0].timing = 'ease-in';
  const eased = compileKeyframeGraph(fixture);
  // At frame 5, easing makes path parameter .25 and d(parameter)/d(frame) = .1.
  vec(eased.sample(5).value, [15.625,56.25]); vec(eased.sample(5).velocity, [11.25,15]);
  close(eased.sample(0).speed!, 0);
  const spatial3d = compileKeyframeGraph({version:1,keys:[{frame:0,value:[0,0,0]},{frame:10,value:[0,0,100]}],
    segments:[{mode:'spatial-bezier',outOffset:[0,0,100/3],inOffset:[0,0,-100/3],timing:'linear'}]});
  vec(spatial3d.sample(5).value,[0,0,50]); close(spatial3d.sample(5).speed!,10);
});

test('scalar derivative agrees with finite differences between keys and detached sampling is deterministic', () => {
  const input = two({mode: 'temporal-bezier', outVelocity: [-3], inVelocity: [8], outInfluence: 80, inInfluence: 65});
  const g = compileKeyframeGraph(input);
  for (const frame of [1, 2.5, 5, 7.5, 9]) {
    const h = 1e-4;
    close(g.sample(frame).velocity![0], (g.sample(frame+h).value[0]-g.sample(frame-h).value[0])/(2*h), 1e-5);
  }
  const reference = g.sample(5);
  input.keys[1].value[0] = -999;
  reference.value[0] = 999; reference.velocity![0] = 999;
  assert.notEqual(g.sample(5).value[0], 999);
  assert.notEqual(g.sample(5).velocity![0], 999);
  assert.deepEqual(g.sample(0).value, [0]); assert.deepEqual(g.sample(10).value, [100]);
});

test('malformed, ambiguous and accessor inputs fail closed without invoking getters', () => {
  const base = two({mode:'linear'});
  for (const invalid of [
    {...base,version:2}, {...base,segments:[]}, {...base,segments:[{mode:'spring'}]}, {...base,unknown:true},
    {...base,keys:[]}, {...base,keys:[base.keys[1],base.keys[0]]},
    {...base,keys:[base.keys[0],{frame:0,value:[1]}]}, {...base,keys:[base.keys[0],{frame:1.5,value:[1]}]},
    {...base,keys:[base.keys[0],{frame:10,value:[1,2]}]}, {...base,keys:[base.keys[0],{frame:10,value:[NaN]}]},
    {...base,keys:[base.keys[0],{frame:10,value:[Infinity]}]},
    {...base,segments:[{mode:'temporal-bezier',outVelocity:[1],inVelocity:[1],outInfluence:0,inInfluence:30}]},
    {...base,segments:[{mode:'spatial-bezier',outOffset:[1],inOffset:[1],timing:'linear'}]},
    {...base,segments:[{mode:'hold',timing:'linear'}]}, {...base,keys:[{frame:0,value:[0],velocity:[1]},base.keys[1]]}, {...base,keys:new Array(2)},
  ]) assert.throws(() => validateKeyframeGraph(invalid), RangeError);
  let accessed = false;
  const bad = {...base, get keys() {accessed=true; return base.keys;}};
  assert.throws(() => compileKeyframeGraph(bad), RangeError); assert.equal(accessed,false);
  const keyed = {...base,keys:[{frame:0,value:[0]},{frame:10,value:[100]}]};
  Object.defineProperty(keyed.keys[0].value, '0', {get(){accessed=true;return 0;},enumerable:true});
  assert.throws(() => compileKeyframeGraph(keyed), RangeError); assert.equal(accessed,false);
  const g = compileKeyframeGraph(base); assert.throws(() => g.sample(NaN), RangeError);
  assert.throws(() => g.sample(1, 'middle' as never), RangeError);
});
