import assert from 'node:assert/strict';
import test from 'node:test';
import {aeSpeedBezier, evalTrack, evalTrackWithVelocity, type Keyframe} from '../src/math.js';

const close = (actual: number, expected: number, tolerance = 1e-7) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test('Bézier keys preserve a signed through-speed between unequal segments', () => {
  const keys = [
    {frame: 0, value: 200, outInfluence: 21},
    {frame: 23, value: 120, inInfluence: 35, velocity: -4, outInfluence: 15},
    {frame: 64, value: 0, inInfluence: 64},
  ];
  close(evalTrackWithVelocity(0, keys).velocity, 0);
  close(evalTrackWithVelocity(64, keys).velocity, 0);
  close(evalTrackWithVelocity(23, keys).value, 120);
  for (const f of [23 - 1e-7, 23, 23 + 1e-7]) close(evalTrackWithVelocity(f, keys).velocity, -4, 1e-6);
  const at = 36.5, h = 0.001;
  const {velocity, acceleration} = evalTrackWithVelocity(at, keys);
  close(velocity, (evalTrack(at + h, keys) - evalTrack(at - h, keys)) / (2 * h));
  close(acceleration, (evalTrackWithVelocity(at + h, keys).velocity -
    evalTrackWithVelocity(at - h, keys).velocity) / (2 * h));
});

test('Independent speed handles express an impact and can return to the same value', () => {
  const keys = [
    {frame: 0, value: 0, outVelocity: 0},
    {frame: 10, value: 100, inVelocity: 15, outVelocity: -6, outInfluence: 100 / 3},
    {frame: 20, value: 100, inVelocity: 6, inInfluence: 100 / 3},
  ];
  close(evalTrackWithVelocity(10, keys).velocity, 15);
  close(evalTrackWithVelocity(10.000001, keys).velocity, -6, 1e-5);
  close(evalTrack(15, keys), 85);
  close(evalTrackWithVelocity(15, keys).velocity, 0);
  close(evalTrackWithVelocity(20, keys).velocity, 6);
  close(evalTrackWithVelocity(21, keys).velocity, 0);
});

test('Influence-only values match the zero-speed curve, including collapsed handles', () => {
  for (const [outInfluence, inInfluence] of [[0, 0], [0, 100], [100, 0], [85, 85], [33.33, 33.33], [42, 56]]) {
    const ease = aeSpeedBezier(outInfluence, inInfluence);
    for (let f = 0; f <= 20; f += 0.25) {
      const r = evalTrackWithVelocity(f, [{frame: 0, value: -23, outInfluence}, {frame: 20, value: 51, inInfluence}]);
      close(r.value, -23 + 74 * ease(f / 20));
      assert.ok(Number.isFinite(r.velocity) && Number.isFinite(r.acceleration));
    }
  }
});

test('Hold and explicit easing keep priority and do not inherit a neighbouring speed', () => {
  const keys: Keyframe[] = [
    {frame: 0, value: 20, mode: 'hold'},
    {frame: 12, value: 5, inVelocity: 20, easing: t => t, outVelocity: 5},
    {frame: 22, value: 0, inVelocity: 1},
  ];
  assert.equal(evalTrack(11.99, keys), 20);
  assert.equal(evalTrack(12, keys), 5);
  assert.equal(evalTrack(17, keys), 2.5);
});
