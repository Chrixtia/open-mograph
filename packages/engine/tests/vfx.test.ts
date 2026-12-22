import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeRgba, depthFog, encodeRgba, keyScreen, overLinear, trackMatte} from '../src/vfx';

const frame = (...values: number[]) => new Float32Array(values);
const bytes = (...values: number[]) => new Uint8ClampedArray(values);
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const green = [12, 220, 12] as const;

test('straight -> linear, associated -> straight round-trip and safe zero', () => {
  const source = bytes(21, 77, 238, 1, 189, 10, 234, 128, 234, 5, 6, 255);
  const decoded = decodeRgba(source);
  near(decoded[3], 1 / 255);
  assert.deepEqual(encodeRgba(decoded), source);
  assert.deepEqual(encodeRgba(frame(1, 0, 0, 0)), bytes(0, 0, 0, 0));
  assert.deepEqual(decodeRgba(bytes(255, 255, 255, 0)), frame(0, 0, 0, 0));
});

test('source-over blends in linear light and preserves HDR, emission and background alpha', () => {
  const front = frame(0.5, 0.5, 0.5, 0.5);
  const back = frame(0, 0, 0, 1);
  assert.deepEqual(encodeRgba(overLinear(front, back)), bytes(188, 188, 188, 255));
  assert.deepEqual(overLinear(front, frame(0.5, 0, 0, 0.5)), frame(0.75, 0.5, 0.5, 0.75));
  assert.deepEqual(overLinear(frame(1.5, 0, 0, 0), front), frame(2, 0.5, 0.5, 0.5));
  assert.deepEqual(front, frame(0.5, 0.5, 0.5, 0.5));
});

test('equivalent green, blue and red screens preserve soft coverage on a neutral edge', () => {
  for (const screen of [green, [12, 12, 220], [220, 12, 12]] as const) {
    const bg = decodeRgba(bytes(...screen, 255));
    for (let i = 0; i <= 20; i++) {
      const a = i / 20;
      const fg = frame(0.21*a, 0.21*a, 0.21*a, a);
      const plate = encodeRgba(overLinear(fg, bg));
      const keyed = keyScreen(plate, {screen});
      const raw = keyScreen(plate, {screen, despill: 0});
      near(keyed[3], a, 0.009);
      near(raw[3], keyed[3]);
      for (let c = 0; c < 3; c++) near(keyed[c], fg[c], 0.004);
      if (i === 10) assert.ok(Math.max(...raw.slice(0, 3)) > Math.max(...keyed.slice(0, 3)) + 0.05);
    }
  }
});

test('a registered empty screen corrects uneven light and balance controls warm edges', () => {
  const cleanPlate = bytes(...green, 255, 12, 170, 12, 255);
  const clear = keyScreen(cleanPlate, {screen: green, cleanPlate});
  assert.deepEqual(clear, frame(0, 0, 0, 0, 0, 0, 0, 0));
  assert.ok(keyScreen(cleanPlate, {screen: green})[7] > 0.4);
  const warm = encodeRgba(overLinear(frame(.35, .05, .025, .5), decodeRgba(cleanPlate.slice(4))));
  const key = keyScreen(warm, {screen: green, cleanPlate: cleanPlate.slice(4), balance: 1/13});
  near(key[3], .5, .008);
  near(key[0], .35, .005);
  near(key[1], .05, .005);
  assert.ok(keyScreen(warm, {screen: green, cleanPlate: cleanPlate.slice(4)})[3] > .9);
});

test('sampling a color directly from image bytes keeps its precision and leaves the input unchanged', () => {
  const source = bytes(27, 168, 49, 255, 135, 169, 140, 255);
  const copy = source.slice();
  const screen = source.subarray(0, 3);
  const keyed = keyScreen(source, {screen, cleanPlate: bytes(27, 168, 49, 255, 25, 164, 41, 255)});
  assert.equal(keyed[3], 0);
  assert.deepEqual(keyScreen(source, {screen}), keyScreen(source, {screen: [27, 168, 49]}));
  assert.deepEqual(depthFog(keyed, 3, 0.25, screen), depthFog(keyed, 3, 0.25, [27, 168, 49]));
  assert.deepEqual(source, copy);
  assert.throws(() => keyScreen(source, {screen: source.subarray(0, 4)}), /three sRGB/);
});

test('inside restores legitimate screen colors including input alpha, outside wins', () => {
  const plate = bytes(...green, 128, ...green, 255, 255, 0, 0, 255);
  const key = keyScreen(plate, {screen: green, inside: bytes(255, 255, 0), outside: bytes(0, 255, 127)});
  assert.deepEqual(encodeRgba(key), bytes(...green, 128, 0, 0, 0, 0, 255, 0, 0, 128));
  assert.deepEqual(keyScreen(bytes(...green, 255), {screen: green}), frame(0, 0, 0, 0));
  const low = bytes(12, 216, 12, 255);
  assert.ok(keyScreen(low, {screen: green})[3] > 0);
  assert.equal(keyScreen(low, {screen: green, black: 0.1})[3], 0);
});

test('matte variants multiply all channels and weight luma by coverage', () => {
  const fg = frame(0.5, 0.25, 0, 0.5);
  const mask = frame(0.25, 0, 0, 0.25);
  assert.deepEqual(trackMatte(fg, mask), frame(0.125, 0.0625, 0, 0.125));
  assert.deepEqual(trackMatte(fg, mask, 'alpha', true), frame(0.375, 0.1875, 0, 0.375));
  near(trackMatte(fg, mask, 'luma')[3], 0.125 * 0.2126);
  near(trackMatte(fg, mask, 'luma', true)[0], 0.5 - 0.125 * 0.2126);
});

test('fog attenuates by distance without painting over transparent space', () => {
  const fg = frame(0.5, 0, 0, 0.5, 0, 0, 0, 0, 1, 0, 0, 1);
  assert.deepEqual(depthFog(fg, 10, 0, [255, 255, 255]), fg);
  assert.deepEqual(depthFog(fg, frame(1, 7, 0), Math.LN2, [0, 0, 255]),
    frame(0.25, 0, 0.25, 0.5, 0, 0, 0, 0, 1, 0, 0, 1));
});

test('invalid buffers and settings fail early', () => {
  const rgba = frame(0, 1, 0, 1), plate = bytes(0, 255, 0, 255);
  assert.throws(() => decodeRgba(bytes(1, 2, 3)), /RGBA/);
  assert.throws(() => overLinear(rgba, frame()), /matching/);
  assert.throws(() => trackMatte(rgba, frame()), /matching/);
  assert.throws(() => keyScreen(plate, {screen: [255, 255, 255]}), /primary/);
  assert.throws(() => keyScreen(plate, {screen: [-1, 255, 0]}), /sRGB/);
  assert.throws(() => keyScreen(plate, {screen: green, black: 1}), /black/);
  assert.throws(() => keyScreen(plate, {screen: green, despill: NaN}), /despill/);
  assert.throws(() => keyScreen(plate, {screen: green, balance: -1}), /balance/);
  assert.throws(() => keyScreen(plate, {screen: green, cleanPlate: bytes()}), /RGBA/);
  assert.throws(() => keyScreen(plate, {screen: green, cleanPlate: bytes(0, 0, 255, 255)}), /primary/);
  assert.throws(() => keyScreen(plate, {screen: green, outside: bytes()}), /mask/);
  assert.throws(() => depthFog(rgba, frame(1, 2), 1, green), /distance/);
  assert.throws(() => depthFog(rgba, NaN, 0, green), /distance/);
  assert.throws(() => depthFog(rgba, 3, -1, green), /density/);
});
