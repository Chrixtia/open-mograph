// Run after npm run build. Render silent compositions separately with Remotion.
import {mkdirSync, writeFileSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve, join} from 'node:path';
import {premiumBoard, editions} from '@open-mograph/engine/storyboard';
import {designSfx, generateSfxFile, TACTILE_MASTER} from '@open-mograph/cli';

const dir = resolve(process.argv[2] ?? 'out/premium');
const rendered = resolve(process.argv[3] ?? 'out');
for (const id of editions) {
  const doc = premiumBoard(id);
  const base = join(dir, id);
  mkdirSync(base, {recursive: true});
  const board = join(base, 'storyboard.json'),
    cues = join(base, 'sfx-cues.json'),
    wav = join(base, 'sfx.wav');
  writeFileSync(board, JSON.stringify(doc, null, 2));
  designSfx(board, cues);
  generateSfxFile(cues, wav, {fps: doc.fps, durationSec: doc.durationInFrames / doc.fps});
  const raw = join(rendered, id + '.mp4');
  if (!existsSync(raw)) continue;
  const ffmpeg = (...args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);
  ffmpeg(
    '-i',
    raw,
    '-i',
    wav,
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-af',
    TACTILE_MASTER,
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    join(dir, id + '.mp4'),
  );
  const picks = doc.motion.keys.slice(1).flatMap((k) => [k.frame - Math.round(k.duration * 0.6), k.frame]);
  ffmpeg(
    '-i',
    raw,
    '-vf',
    "select='" +
      picks.map((f) => 'eq(n,' + f + ')').join('+') +
      "',scale=180:-2,tile=6x5:padding=3:color=white",
    '-frames:v',
    '1',
    join(base, 'transitions.png'),
  );
}
