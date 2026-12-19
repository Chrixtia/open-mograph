import test from 'node:test';
import assert from 'node:assert/strict';
import {alignMorphBeats, compileMotion, editions, premiumBoard, validateStoryboard} from '../src/storyboard';
import {MorphShape, SplitMerge} from '../src/premium';
import {synthesizeSfxBuffer} from '../src/sfx';

test('all premium timelines land on authored geometry and sync at 24/30/60 fps', () => {
  for (const id of editions)
    for (const fps of [24, 30, 60]) {
      const doc = premiumBoard(id, fps);
      assert.deepEqual(validateStoryboard(doc).errors, []);
      const {at, cues} = compileMotion(doc);
      const keys = doc.motion!.keys;
      for (const k of keys) {
        const pose = at(k.frame);
        for (const field of ['x', 'y', 'angle', 'r', 'w', 'h', 'fill'] as const)
          assert.equal(pose[field], k[field]);
        if (k.frame) assert.ok(cues.some((c) => c.anchorFrame === k.frame));
      }
      const hits = cues.filter((c) => c.type === 'impact');
      hits.slice(1).forEach((c, i) => assert.ok(c.anchorFrame! - hits[i].anchorFrame! >= 4.5 * fps));
      const output = () => synthesizeSfxBuffer(cues, 1, 48000, 42, fps);
      assert.deepEqual(output(), output());
    }
});
test('retiming keeps picture and contact together without mutating source', () => {
  const doc = premiumBoard('FluidInterface');
  const f = doc.motion!.keys[1].frame;
  const copy = alignMorphBeats(doc, {fps: 60, strongBeatFrames: [f + 2]});
  assert.equal(compileMotion(copy).cues[0].anchorFrame, f + 2);
  assert.equal(doc.motion!.keys[1].frame, f);
  doc.motion!.sound = 'off';
  assert.deepEqual(compileMotion(doc).cues, []);
  doc.motion!.keys[1].duration = f + 1;
  assert.equal(validateStoryboard(doc).valid, false);
  assert.throws(() => compileMotion(doc));
});
test('closed silhouettes resample to a stable point count, split rejoins at origin', () => {
  assert.equal(
    MorphShape(
      [
        [0, 0],
        [10, 0],
        [0, 10],
      ],
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
      0.5,
    ).split(' ').length,
    64,
  );
  assert.ok(SplitMerge(5, 500, 0).every((v) => v === 0));
  assert.deepEqual(SplitMerge(3, 300, 1).map(Math.round), [-100, 0, 100]);
});
