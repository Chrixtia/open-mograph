import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {buildTimingReview} from '../../skills/open-mograph/scripts/compare.mjs';

const cli = fileURLToPath(new URL('../../skills/open-mograph/scripts/compare.mjs', import.meta.url));

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'timing-pair-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  function clip(name, color, size = '96x54', fps = 24, frames = 6) {
    const path = join(dir, name + '.mp4');
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'color=' + color + ':s=' + size + ':r=' + fps,
      '-f',
      'lavfi',
      '-i',
      'sine',
      '-frames:v',
      String(frames),
      '-c:v',
      'libx264',
      '-c:a',
      'aac',
      path,
    ]);
    return path;
  }
  return {dir, clip, out: join(dir, 'review.html')};
}

test('the standalone review embeds one silent stream, keeps paths private and escapes prompts', (t) => {
  const {dir, clip, out} = fixture(t);
  clip('a', 'yellow');
  clip('b', 'blue');
  const pair = {
    id: 'Example',
    question: 'When does </script> appear? $&',
    authored: 'a.mp4',
    control: 'b.mp4',
  };
  const manifest = join(dir, 'pairs.json');
  writeFileSync(manifest, JSON.stringify([pair]));
  execFileSync(process.execPath, [cli, manifest, out]);
  const html = readFileSync(out, 'utf8');
  assert.equal(html.includes(dir), false);
  assert.doesNotMatch(html, /[ab]\.mp4|<script src=/);
  assert.equal(html.match(/<\/script>/g).length, 1);
  const [{src, ...metadata}] = JSON.parse(html.match(/const clips = (.+);/)[1]);
  assert.deepEqual(metadata, {
    id: pair.id,
    question: pair.question,
    width: 96,
    height: 54,
    fps: 24,
    frames: 6,
  });
  assert.match(src, /^data:video\/mp4;base64,/);
  const path = join(dir, 'joined.mp4');
  writeFileSync(path, Buffer.from(src.split(',')[1], 'base64'));
  const {streams} = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_name,width,height,nb_frames',
      '-of',
      'json',
      path,
    ])
  );
  assert.deepEqual(streams, [{codec_name: 'h264', width: 192, height: 54, nb_frames: '6'}]);
});

test('the comparison rejects unmatched clips and ambiguous IDs before writing', (t) => {
  const {clip, out} = fixture(t);
  const authored = clip('a', 'green');
  const pair = {id: 'Test', question: 'What changes?', authored, control: authored};
  assert.throws(() => buildTimingReview([], out), /nonempty/);
  assert.throws(() => buildTimingReview([pair, pair], out), /unique/);
  assert.throws(() => buildTimingReview([pair], out), /distinct/);
  for (const control of [
    clip('different-size', 'blue', '98x54'),
    clip('different-rate', 'blue', '96x54', 30),
    clip('different-frames', 'blue', '96x54', 24, 5),
  ]) {
    assert.throws(() => buildTimingReview([{...pair, control}], out), /matching/);
  }
  assert.throws(() => readFileSync(out), {code: 'ENOENT'});
});
