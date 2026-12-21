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

test('CLI preproduction check rejects a starter until creative direction is recorded', async (t) => {
  const {spawnSync} = await import('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'direction-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  scaffoldProject(dir, 'premium-morph');
  const file = path.join(dir, 'storyboard.json');
  const cli = path.resolve(import.meta.dirname, '../dist/cli.js');
  const check = () => spawnSync('node', [cli, 'validate-storyboard', '--require-direction', file, '--json'], {encoding: 'utf8'});
  const missing = check();
  assert.equal(missing.status, 1);
  assert.match(missing.stdout, /direction/);
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  doc.direction = {
    prompt: 'Slide a glass bead down a spiral and stop at the focus.',
    visual: 'Thin line, clear silhouette and a single colored bead.',
    sound: 'One ping on contact.', typography: null,
  };
  fs.writeFileSync(file, JSON.stringify(doc));
  assert.equal(check().status, 0);
  const compared = spawnSync('node', [cli, 'validate-storyboard', file, '--compare-with', file, '--json'], {encoding: 'utf8'});
  assert.equal(compared.status, 0);
  assert.match(JSON.parse(compared.stdout).warnings.join(' '), /Repeated choices.*palette.*action/);
  const noReference = spawnSync('node', [cli, 'validate-storyboard', file, '--compare-with'], {encoding: 'utf8'});
  assert.equal(noReference.status, 1);
});

test('every template accepts a completed direction without repairing the scaffold first', async (t) => {
  const {validateStoryboard} = await import('@open-mograph/engine/storyboard');
  const {TEMPLATE_STYLE_ID} = await import('../src/media');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'director-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  for (const id of Object.keys(TEMPLATE_STYLE_ID)) {
    const dir = path.join(root, id);
    scaffoldProject(dir, id as keyof typeof TEMPLATE_STYLE_ID);
    const doc = JSON.parse(fs.readFileSync(path.join(dir, 'storyboard.json'), 'utf8'));
    doc.direction = {
      prompt: 'A parcel moves through a sorting office and stops on its destination.',
      visual: 'Tabular postcodes align on a single rail. Use a dark stamp against pale cardboard.',
      sound: 'One damped stop as the parcel lands.', typography: {family: 'Postal', weight: 700},
    };
    assert.deepEqual(validateStoryboard(doc, {requireDirection: true}).errors, [], id);
  }
});

test('an overlapping effect ducks under the lead instead of compressing the lead track', async (t) => {
  const {spawnSync} = await import('node:child_process');
  const {encodeWav16Stereo} = await import('@open-mograph/engine/sfx');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mix-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const file = (name: string) => path.join(dir, name);
  // Separate channels let us measure the lead and effect independently after AAC.
  const music = new Float32Array(96000), effect = new Float32Array(96000);
  for (let i = 0; i < 48000; i++) {
    if (i < 24000) music[i * 2] = 0.25 * Math.sin(2 * Math.PI * i / 120);
    effect[i * 2 + 1] = 0.4 * Math.sin(2 * Math.PI * i / 60);
  }
  fs.writeFileSync(file('music.wav'), encodeWav16Stereo(music));
  fs.writeFileSync(file('fx.wav'), encodeWav16Stereo(effect));
  fs.writeFileSync(file('cues.json'), JSON.stringify([{type: 'wood', samplePath: 'fx.wav', timeSec: 0, durationSec: 1, gain: 1}]));
  const result = generateSfxFile(file('cues.json'), file('out.wav'), {mixMusicPath: file('music.wav'), durationSec: 1});
  const decoded = spawnSync('ffmpeg', ['-v', 'error', '-i', result.mixedPath!, '-f', 'f32le', 'pipe:1']);
  assert.equal(decoded.status, 0);
  const rms = (start: number, channel: number) => {
    let power = 0;
    for (let i = start; i < start + 4800; i++) power += decoded.stdout.readFloatLE((i * 2 + channel) * 4) ** 2;
    return Math.sqrt(power / 4800);
  };
  const lead = rms(12000, 0), ducked = rms(12000, 1), clear = rms(42000, 1);
  assert.ok(Math.abs(lead - 0.25 / Math.sqrt(2)) < 0.015, 'lead RMS ' + lead);
  assert.ok(ducked < clear * 0.65, 'effect RMS during/after speech ' + [ducked, clear]);
  assert.ok(ducked > 0.01);
});

test('standalone SFX mastering preserves the timeline and audible sparse contacts', async t => {
  const {spawnSync} = await import('node:child_process');
  const {TACTILE_MASTER} = await import('../src/media');
  const {parseLoudnormJson} = await import('../src/qa');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sparse-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const cues = path.join(dir, 'cues.json'), wav = path.join(dir, 'sparse.wav');
  fs.writeFileSync(cues, JSON.stringify([
    {type: 'water', timeSec: 1, durationSec: 0.33, pitchHz: 374, seed: 7979, gain: 0.5},
    {type: 'water', timeSec: 1.7, durationSec: 0.27, pitchHz: 612, seed: 15939, gain: 0.37},
  ]));
  generateSfxFile(cues, wav, {durationSec: 6});
  const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', wav, '-af', TACTILE_MASTER, '-f', 'f32le', '-ac', '1', '-'],
    {maxBuffer: 4 * 1024 * 1024});
  assert.equal(pcm.status, 0, pcm.stderr.toString());
  const audio = new Float32Array(pcm.stdout.buffer, pcm.stdout.byteOffset, pcm.stdout.length / 4);
  assert.equal(audio.length, 6 * 48000);
  const first = audio.findIndex(v => Math.abs(v) > 0.001);
  assert.ok(Math.abs(first - 48000) < 48, String(first));
  const checked = spawnSync('ffmpeg', ['-hide_banner', '-i', wav, '-af',
    TACTILE_MASTER + ',loudnorm=print_format=json', '-f', 'null', '-'], {encoding: 'utf8'});
  const report = parseLoudnormJson(checked.stderr);
  assert.ok(report && report.integratedLufs > -16 && report.truePeakDbtp <= -1, JSON.stringify(report));
});
