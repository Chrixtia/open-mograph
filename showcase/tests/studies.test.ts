import assert from 'node:assert/strict';
import test from 'node:test';
import {validateStoryboard, type StoryboardDoc} from '@open-mograph/storyboard';
import {evalTrackWithVelocity} from '@open-mograph/math';
import briefs from '../src/studies/briefs.json';
import rail from '../src/studies/Nightjar.json';
import water from '../src/studies/Freshwater.json';
import hardware from '../src/studies/Cadence.json';
import {expose, size, type Pen} from '../src/studies/drawing';
import {featured, units} from '../src/studies/Freshwater';
import {Freshwater} from '../src/studies/references/tokens.json';
import {strikes} from '../src/studies/rhythm';
import {pads} from '../src/studies/score.json';
import {
  cadence,
  duration,
  fps,
  freshwater,
  hardwareCurves,
  nightjar,
  railCurves,
  waterCurves,
} from '../src/studies/timing';

// scoreMarkers describe beats in the existing music. audioCues would request additional SFX.
const boards = [rail, water, hardware];
const frames = Array.from({length: duration}, (_, f) => f);

test('all three fixed briefs have a valid board with the same delivery settings', () => {
  assert.deepEqual(
    boards.map((b) => b.title),
    briefs.map((b) => b.id)
  );
  for (const [i, b] of boards.entries()) {
    const result = validateStoryboard(b as StoryboardDoc);
    assert.deepEqual(result.errors, []);
    assert.equal(b.production.objective, briefs[i].prompt);
    assert.deepEqual([b.width, b.height, b.fps, b.durationInFrames], [size, size, fps, duration]);
    assert.equal(
      b.scenes.reduce((sum, s) => sum + s.durationInFrames, 0),
      duration
    );
  }
});

test('the comparison keeps every key, value and influence and varies only speed', () => {
  for (const family of [railCurves, waterCurves, hardwareCurves]) {
    let changed = false;
    for (const curve of Object.values(family)) {
      for (const [i, k] of curve.keys.entries()) {
        assert.deepEqual(curve.matched[i], {...k, velocity: 0, inVelocity: 0, outVelocity: 0});
        assert.ok(Math.abs(curve(k.frame, true) - k.value) < 1e-8);
        assert.ok(Math.abs(curve(k.frame, false) - k.value) < 1e-8);
      }
      if (frames.some((f) => Math.abs(curve(f, true) - curve(f, false)) > 0.01)) changed = true;
    }
    assert.equal(changed, true);
  }
});

test('the train carries speed through moonlight and the type settles before each read', () => {
  const {keys, matched} = railCurves.distance;
  for (const t of [215.999, 216, 216.001]) {
    assert.ok(evalTrackWithVelocity(t, keys).velocity > 3.79);
    assert.ok(Math.abs(evalTrackWithVelocity(t, matched).velocity) < 0.001);
  }
  let previous = -1;
  for (const f of frames) {
    const p = nightjar(f);
    assert.ok(p.distance > previous && p.zoom >= 0.97);
    previous = p.distance;
    for (const scene of rail.scenes) {
      if (!scene.readableFrames) continue;
      const [start, end] = scene.readableFrames;
      if (f >= start && f < end) assert.equal(p.reveal, 1);
    }
  }
});

test('the wave covers the entire card swap, and the denominator stays constant', () => {
  assert.equal(units, 40);
  assert.equal(100 / units, Freshwater.freshPercent);
  assert.ok(featured >= 0 && featured < units);
  for (const control of [false, true]) {
    const swap = frames.find((f) => !freshwater(f, control).question)!;
    for (const f of [swap - 1, swap]) assert.ok(freshwater(f, control).waterline + 52 + 26 < 0);
    const settled = freshwater(260, control);
    assert.equal(settled.drops.length, units);
    for (const f of frames.slice(260)) {
      const p = freshwater(f, control);
      assert.deepEqual(p.drops, settled.drops);
      if (f >= 326) assert.deepEqual([p.answer, p.accent], [1, 1]);
    }
  }
});

test('every pad makes contact on its scored frame and stays inside the chassis travel', () => {
  assert.equal(strikes.length, 45);
  const cues = hardware.scenes.find((s) => s.id === 'rhythm')!.scoreMarkers;
  assert.equal(cues.length, 6);
  for (const cue of cues) {
    assert.ok(strikes.some((s) => s.frame === cue.anchorFrame && pads[s.pad] === cue.type));
  }
  assert.deepEqual([...new Set(strikes.map((hit) => hit.pad))].sort(), [0, 1, 2, 3]);
  for (const control of [false, true]) {
    for (const {frame, pad} of strikes) assert.equal(cadence(frame, control).keys[pad], 1);
    for (const f of frames) {
      const p = cadence(f, control);
      assert.ok(p.keys.every((v) => v >= 0 && v <= 1));
      if (f >= 383) assert.equal(p.title, 1);
    }
  }
});

test('subframe exposure is centered and preserves a constant opaque color', () => {
  for (const [samples, angle] of [
    [5, 160],
    [9, 80],
  ]) {
    const times: number[] = [];
    let color = 0;
    const ctx = {
      globalAlpha: 1,
      globalCompositeOperation: '',
      save() {},
      restore() {},
      clearRect() {},
      drawImage() {
        // Model a single opaque channel with 8-bit rounding at each draw.
        const base = this.globalCompositeOperation === 'source-over' ? 1 - this.globalAlpha : 1;
        color = Math.round(103 * this.globalAlpha + base * color);
      },
    };
    expose(ctx as unknown as Pen, 115, angle, samples, (t) => {
      times.push(t);
      return {} as HTMLCanvasElement;
    });
    assert.equal(color, 103);
    assert.equal(times.length, samples);
    assert.ok(Math.abs(times[0] + times[samples - 1] - 230) < 1e-9);
    assert.ok(times.every((t) => Math.abs(t - 115) < angle / 720));
  }
});
