import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {alignMorphBeats, compileMotion, editions, premiumBoard, validateStoryboard} from '../src/storyboard';
import {MorphShape, SplitMerge, PremiumStage, revealPath} from '../src/premium';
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

test('incoming optical moves scale by ratio and keep the original clock and cues', () => {
  const doc = premiumBoard('ProductPulse');
  const key = doc.motion!.keys.find((k) => k.transition === 'optical')!;
  const frame = key.frame - key.duration / 2;
  const optical = compileMotion(doc);
  const p = optical.at(frame);
  assert.equal(p.w, p.a.w * (p.b.w / p.a.w) ** p.t);
  assert.equal(p.h, p.a.h * (p.b.h / p.a.h) ** p.t);
  assert.equal(optical.at(key.frame - key.duration).w, p.a.w);
  delete key.transition;
  const legacy = compileMotion(doc);
  assert.ok(legacy.at(frame).w > p.w);
  assert.deepEqual(legacy.cues, optical.cues);
  Object.assign(key, {transition: 'unknown'});
  assert.equal(validateStoryboard(doc).valid, false);
  assert.throws(() => compileMotion(doc));
});

test('iris, split and wipe clip both faces to complementary paths only during travel', () => {
  for (const transition of ['iris', 'split', 'wipe'] as const) {
    const doc = premiumBoard(transition === 'wipe' ? 'Velocity' : 'FluidInterface');
    const key = doc.motion!.keys.find((k) => k.transition === transition)!;
    const frame = key.frame - key.duration / 2;
    const render = (frame: number) => renderToStaticMarkup(createElement(PremiumStage, {doc, frame}));
    const markup = render(frame);
    assert.match(markup, /clip-rule="evenodd"/);
    assert.match(markup, /clip-path="url\(#portal\w+-in\)"/);
    assert.match(markup, /clip-path="url\(#portal\w+-out\)"/);
    assert.doesNotMatch(markup, /NaN|Infinity/);
    assert.doesNotMatch(render(key.frame - key.duration), /-in"/);
    assert.doesNotMatch(render(key.frame), /-in"/);
    const pose = {...compileMotion(doc).at(frame), w: 80, h: 60, t: 0.5};
    assert.equal(revealPath(pose), {
      iris: 'M-25 0a25 25 0 1 0 50 0a25 25 0 1 0 -50 0Z',
      split: 'M-20 -30h40v60h-40Z',
      wipe: 'M-40 -30h40v60h-40Z',
    }[transition]);
  }
});
