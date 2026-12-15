import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createDeterministicZip} from '../src/adapters.js';
import {generateSfxFile, scaffoldProject} from '../src/media.js';
import {computeMotionStatsFromDiffs} from '../src/qa.js';

const cliBin = path.resolve(import.meta.dirname, '../dist/cli.js');

test('CLI validate-storyboard catches invalid duplicate heroSurface and passes valid docs', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-cli-test-'));
  try {
    const validPath = path.join(tmp, 'valid.json');
    fs.writeFileSync(
      validPath,
      JSON.stringify({
        title: 'Valid Edit',
        fps: 60,
        width: 1280,
        height: 720,
        durationInFrames: 120,
        styleId: '02-kinetic-type-lyric',
        palette: {core: ['#F5F2EB', '#0A0A0C'], accent: '#FF3B1D'},
        scenes: [
          {id: 'a', startFrame: 0, durationInFrames: 60, heroSurface: 'title-card', interactionMechanic: 'slam'},
          {id: 'b', startFrame: 60, durationInFrames: 60, heroSurface: 'logo-portal', interactionMechanic: 'zoom'},
        ],
      })
    );
    const ok = spawnSync('node', [cliBin, 'validate-storyboard', validPath], {encoding: 'utf8'});
    assert.equal(ok.status, 0, ok.stderr);

    const invalidPath = path.join(tmp, 'invalid.json');
    fs.writeFileSync(
      invalidPath,
      JSON.stringify({
        title: 'Dup Edit',
        fps: 60,
        width: 1280,
        height: 720,
        durationInFrames: 120,
        styleId: '02-kinetic-type-lyric',
        palette: {core: ['#F5F2EB', '#0A0A0C'], accent: '#FF3B1D'},
        scenes: [
          {id: 'a', startFrame: 0, durationInFrames: 60, heroSurface: 'same-card', interactionMechanic: 'slam'},
          {id: 'b', startFrame: 60, durationInFrames: 60, heroSurface: 'same-card', interactionMechanic: 'zoom'},
        ],
      })
    );
    const bad = spawnSync('node', [cliBin, 'validate-storyboard', invalidPath], {encoding: 'utf8'});
    assert.equal(bad.status, 1);
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('CLI sfx + scaffoldProject generate clean WAV and project templates', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-sfx-test-'));
  try {
    const cues = path.join(tmp, 'cues.json');
    const wav = path.join(tmp, 'out.wav');
    fs.writeFileSync(
      cues,
      JSON.stringify([
        {type: 'whoosh', timeSec: 0.1, durationSec: 0.3, gain: 0.7},
        {type: 'impact', timeSec: 0.6, gain: 0.8},
      ])
    );
    const sfxRes = generateSfxFile(cues, wav, {durationSec: 1.2});
    assert.equal(sfxRes.cuesCount, 2);
    assert.equal(fs.existsSync(wav), true);
    assert.ok(sfxRes.bytes > 100000);

    const appDir = path.join(tmp, 'demo-app');
    const sc = scaffoldProject(appDir, 'shorts');
    assert.equal(sc.template, 'shorts');
    assert.equal(fs.existsSync(path.join(appDir, 'storyboard.json')), true);
    assert.equal(fs.existsSync(path.join(appDir, 'src', 'MainComp.tsx')), true);
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('Motion stats calculator separates smooth kinetic motion from static holds', () => {
  const staticStats = computeMotionStatsFromDiffs([0.01, 0.02, 0.01, 0.03], 0.15);
  assert.equal(staticStats.near_static_pct, 100);
  const kineticStats = computeMotionStatsFromDiffs([4.2, 5.1, 6.0, 4.8, 3.9], 0.15);
  assert.equal(kineticStats.near_static_pct, 0);
  assert.ok(kineticStats.mean_diff > 4.0);
});

test('createDeterministicZip produces byte-for-byte identical archives across calls', () => {
  const z1 = createDeterministicZip([
    {archivePath: 'b.txt', data: Buffer.from('beta', 'utf8')},
    {archivePath: 'a.txt', data: Buffer.from('alpha', 'utf8')},
  ]);
  const z2 = createDeterministicZip([
    {archivePath: 'a.txt', data: Buffer.from('alpha', 'utf8')},
    {archivePath: 'b.txt', data: Buffer.from('beta', 'utf8')},
  ]);
  assert.equal(Buffer.compare(z1, z2), 0);
  assert.equal(Buffer.from(z1.slice(0, 2)).toString('ascii'), 'PK');
});

test('CLI --help outputs render --cwd and all supported v2 commands', () => {
  const res = spawnSync('node', [cliBin, '--help'], {encoding: 'utf8'});
  assert.equal(res.status, 0);
  assert.ok(res.stdout.includes('validate-storyboard'));
  assert.ok(res.stdout.includes('build-adapters'));
  assert.ok(res.stdout.includes('--cwd'));
});
