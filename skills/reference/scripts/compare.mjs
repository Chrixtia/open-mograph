// Build a self-contained, local timing review. No viewer choices leave the page.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

function inspect(path) {
  const {streams, frames} = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-protocol_whitelist',
        'file,pipe',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height,sample_aspect_ratio,avg_frame_rate:stream_side_data=rotation:frame=best_effort_timestamp_time',
        '-of',
        'json',
        path,
      ],
      {maxBuffer: 32 * 1024 * 1024}
    )
  );
  const stream = streams?.[0];
  if (!stream || !frames?.length) throw Error('No playable video in ' + path);
  const {width, height, avg_frame_rate: rate} = stream;
  const [n, d] = rate.split('/').map(Number);
  const fps = n / d;
  if (
    !Number.isFinite(fps) ||
    fps <= 0 ||
    width % 2 ||
    height % 2 ||
    ![undefined, '1:1', 'N/A'].includes(stream.sample_aspect_ratio) ||
    stream.side_data_list?.some((data) => data.rotation)
  ) {
    throw Error('Use upright square-pixel clips with even dimensions and a known frame rate: ' + path);
  }
  // Checking only average fps can silently match different presentation times.
  if (frames.some((f, i) => !(Math.abs(Number(f.best_effort_timestamp_time) - i / fps) < 0.0006))) {
    throw Error('Use constant-rate clips starting at time zero: ' + path);
  }
  return {width, height, fps, frames: frames.length};
}

function joinPair({id, question, authored, control}, path) {
  if (![id, question, authored, control].every((s) => typeof s === 'string' && s.trim())) {
    throw Error('Each pair needs id, question, authored and control strings.');
  }
  const files = [authored, control].map((input) => resolve(input));
  if (files[0] === files[1]) throw Error(id + ' needs two distinct inputs.');
  const [a, b] = files.map(inspect);
  if (Object.keys(a).some((key) => a[key] !== b[key])) {
    throw Error(id + ' needs matching frame counts, rates and dimensions.');
  }
  // A single presentation timestamp drives both sides. Drop audio and metadata.
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-xerror',
    ...files.flatMap((f) => ['-protocol_whitelist', 'file,pipe', '-i', f]),
    '-filter_complex',
    '[0:v:0][1:v:0]hstack=inputs=2[v]',
    '-map',
    '[v]',
    '-an',
    '-map_metadata',
    '-1',
    '-c:v',
    'libx264',
    '-crf',
    '13',
    '-preset',
    'medium',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    path,
  ]);
  const out = inspect(path);
  if (out.width !== 2 * a.width || out.height !== a.height || out.fps !== a.fps || out.frames !== a.frames) {
    throw Error(id + ' changed during encoding.');
  }
  return {id, question, ...a, src: 'data:video/mp4;base64,' + readFileSync(path).toString('base64')};
}

// The optional hook lets a production audit the joined file before packaging.
export function buildTimingReview(pairs, destination, inspectPair) {
  if (!Array.isArray(pairs) || !pairs.length || new Set(pairs.map((p) => p.id)).size !== pairs.length) {
    throw Error('Supply a nonempty array of pairs with unique film IDs.');
  }
  if (!/\.html$/i.test(destination)) throw Error('Specify an HTML output file.');
  const templatePath = fileURLToPath(new URL('review.html', import.meta.url));
  if (resolve(destination) === templatePath) throw Error('Choose an output outside the viewer template.');
  const folder = mkdtempSync(join(tmpdir(), 'mograph-review-'));
  try {
    const clips = pairs.map((pair, i) => {
      const path = join(folder, i + '.mp4');
      const clip = joinPair(pair, path);
      inspectPair?.(path, clip.id);
      return clip;
    });
    const template = readFileSync(templatePath, 'utf8');
    if (!template.includes('/* PAIRS */ []')) throw Error('Missing timing review template marker.');
    const data = JSON.stringify(clips).replaceAll('<', '\\u003c');
    writeFileSync(
      destination,
      template.replace('/* PAIRS */ []', () => data)
    );
  } finally {
    rmSync(folder, {recursive: true, force: true});
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , manifest, destination] = process.argv;
  if (!manifest || !destination) throw Error('Usage: node scripts/compare.mjs pairs.json review.html');
  const pairs = JSON.parse(readFileSync(manifest, 'utf8'));
  buildTimingReview(
    pairs.map((p) => ({
      ...p,
      authored: resolve(dirname(manifest), p.authored),
      control: resolve(dirname(manifest), p.control),
    })),
    destination
  );
  console.log('Open ' + resolve(destination) + ' in a browser with H.264 support.');
}
