import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {designSfx, generateSfxFile, scaffoldProject} from '../src/media';
test('scaffold includes a real renderer and reproducible cues', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'premium-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  scaffoldProject(dir, 'premium-morph');
  assert.ok(fs.existsSync(path.join(dir, 'src/kit/premium.tsx')));
  const target = path.join(dir, 'cues.json');
  const report = designSfx(path.join(dir, 'storyboard.json'), target);
  assert.ok(report.cues > 14);
  assert.deepEqual(fs.readFileSync(target), fs.readFileSync(path.join(dir, 'src/sfx-cues.json')));
});
test('standalone renderer respects anchor, actual fps, tail and local sample', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audio-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const target = path.join(dir, 'cues.json'),
    wav = path.join(dir, 'out.wav');
  fs.writeFileSync(target, JSON.stringify([{type: 'snap', anchorFrame: 60, timeSec: 0, durationSec: 0.15}]));
  const out = generateSfxFile(target, wav, {fps: 30});
  assert.ok(out.durationSec >= 2.15);
  const samples = fs.readFileSync(wav).subarray(44);
  assert.ok(samples.subarray(0, 48000 * 2 * 4).every((v) => v === 0));
  assert.ok(samples.subarray(48000 * 2 * 4, 48000 * 2 * 4 + 100).some((v) => v !== 0));
  fs.writeFileSync(
    target,
    JSON.stringify([{type: 'ui_tap', timeSec: 0, durationSec: 2.3, samplePath: 'out.wav'}]),
  );
  const sample = path.join(dir, 'sample.wav');
  generateSfxFile(target, sample);
  assert.ok(
    fs
      .readFileSync(sample)
      .subarray(44 + 48000 * 2 * 4)
      .some((v) => v !== 0),
  );
});
