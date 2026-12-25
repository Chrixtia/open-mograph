import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, {type TestContext} from 'node:test';
import {validateStoryboard} from '@open-mograph/engine/storyboard';
import {scaffoldProject} from '../src/media.js';

function workspace(t: TestContext) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-style-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}

function read(dir: string, file = 'references/tokens.json') {
  return JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
}

test('style descriptions change the look without changing the action or clock', t => {
  const root = workspace(t);
  for (const template of ['repo-launch', 'lyric-video', 'poster-short', 'dataviz'] as const) {
    const initial = scaffoldProject(path.join(root, template), template);
    const base = read(initial.dir, 'storyboard.json');
    if (template === 'repo-launch') assert.equal(read(initial.dir).preset, 'studio');
    for (const [style, preset, layout, pace, camera] of [
      ['quiet magazine', 'editorial', 'split', 'calm', 'fixed'],
      ['cinematic, no zoom', 'studio', 'center', 'normal', 'fixed'],
      ['bold kinetic poster', 'signal', 'poster', 'punchy', 'push'],
      ['no zooms but fast developer console', 'terminal', 'split', 'punchy', 'fixed'],
      ['cinematic, avoid zooming', 'studio', 'center', 'normal', 'fixed'],
      ['no neon, developer console', 'terminal', 'split', 'normal', 'fixed'],
    ]) {
      const {dir} = scaffoldProject(path.join(root, template + preset), template, undefined, {style});
      const board = read(dir, 'storyboard.json');
      const tokens = read(dir);
      assert.deepEqual([tokens.preset, tokens.layout, tokens.motion.pace, tokens.motion.camera], [preset, layout, pace, camera]);
      assert.deepEqual(board.direction.typography, tokens.type);
      assert.deepEqual(board.palette, {core: [tokens.colors.ink, tokens.colors.background], accent: tokens.colors.accent});
      assert.deepEqual(board.scenes, base.scenes);
      assert.deepEqual(validateStoryboard(board, {requireDirection: true}).errors, []);
      if (template === 'lyric-video') assert.deepEqual(read(dir, 'word-cues.json'), read(initial.dir, 'word-cues.json'));
    }
  }
});

test('portable CLI mixes cues and uses explicit reference fields before inferred choices', t => {
  const root = workspace(t);
  const run = (dir: string, ...args: string[]) => spawnSync(process.execPath, [
    path.resolve(import.meta.dirname, '../dist/open-mograph.mjs'), 'init', dir, '--template=repo-launch', ...args,
  ], {encoding: 'utf8'});
  const a = path.join(root, 'a');
  const b = path.join(root, 'b');
  const result = run(a, '--style', 'terminal, centered serif, fast push, navy background, peach accent');
  assert.equal(result.status, 0, result.stderr);
  const first = read(a);
  assert.equal(first.colors.background, '#0B1936');
  assert.equal(first.colors.accent, '#FFB48F');
  assert.equal(first.layout, 'center');
  assert.deepEqual(first.type, {family: 'Instrument Serif', weight: 400});
  assert.deepEqual(first.motion, {pace: 'punchy', camera: 'push'});
  const reference = path.join(a, 'references/tokens.json');
  assert.equal(run(b, '--style=editorial, locked camera', '--style-ref', reference).status, 0);
  const next = read(b);
  assert.equal(next.preset, 'terminal');
  assert.deepEqual(next.colors, first.colors);
  assert.equal(next.layout, 'center');
  assert.deepEqual(next.motion, {pace: 'punchy', camera: 'fixed'});
  assert.match(fs.readFileSync(path.join(b, 'references/SOURCES.md'), 'utf8'), /tokens.json/);
  assert.notEqual(run(b, '--style-ref').status, 0);
  assert.equal(run(path.join(root, 'mid'), '--style=studio, #797979 background').status, 0);
  assert.equal(read(path.join(root, 'mid')).colors.ink, '#000000');
});

test('PNG palette sampling keeps the dominant field, contrasting ink and distinct accent', t => {
  if (spawnSync('ffmpeg', ['-version']).error) return t.skip('Needs FFmpeg');
  const root = workspace(t);
  const styleRef = path.join(root, 'palette.png');
  const input = Buffer.from(('2b132b'.repeat(40) + 'fff1da'.repeat(16) + 'ff7293'.repeat(8)).repeat(64), 'hex');
  const png = spawnSync('ffmpeg', ['-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '64x64', '-i', 'pipe:0', '-frames:v', '1', styleRef], {input});
  assert.equal(png.status, 0, png.stderr.toString());
  const {dir} = scaffoldProject(path.join(root, 'launch'), 'repo-launch', undefined, {style: 'quiet paper', styleRef});
  assert.deepEqual(read(dir).colors, {background: '#2b132b', ink: '#fff1da', accent: '#ff7293', surface: '#FFFFFF'});
  assert.equal(read(dir).type.family, 'Instrument Serif');
});

test('unsupported templates, poor contrast and invalid tokens fail before creating a project', t => {
  const root = workspace(t);
  const dir = path.join(root, 'target');
  const styleRef = path.join(root, 'brand.json');
  assert.throws(() => scaffoldProject(dir, 'blank', undefined, {style: 'studio'}), /Style options/);
  const colors = {background: '#123456', ink: '#FFFFFF', accent: '#FFDD77'};
  for (const ref of [{}, {colors: {...colors, ink: colors.background}}, {colors, layout: 'left'},
    {colors, type: {family: 'Unavailable'}}, {colors, motion: {pace: 'invalid'}}, {colors, type: {weight: 9999}}]) {
    fs.writeFileSync(styleRef, JSON.stringify(ref));
    assert.throws(() => scaffoldProject(dir, 'repo-launch', undefined, {styleRef}));
    assert.equal(fs.existsSync(dir), false);
  }
});
