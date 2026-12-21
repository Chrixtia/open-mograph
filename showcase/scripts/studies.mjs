// Run with npm --workspace=showcase run studies -- <stage> [film ...]
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, join, resolve} from 'node:path';
import {buildTimingReview} from '../../skills/open-mograph/scripts/compare.mjs';
import {parseBrief} from '../../skills/open-mograph/scripts/brief.mjs';

process.chdir(resolve(import.meta.dirname, '..'));
const src = 'src/studies';
const out = 'out/studies';
const cli = '../packages/cli/dist/cli.js';
const remotion = join(
  dirname(createRequire(import.meta.url).resolve('@remotion/cli/package.json')),
  'remotion-cli.js'
);
const file = (name) => readFileSync(name, 'utf8');
const json = (name, data) => writeFileSync(name, JSON.stringify(data, null, 2) + '\n');
const run = (cmd, ...args) => execFileSync(cmd, args, {stdio: 'inherit'});
const ffmpeg = (...args) => run('ffmpeg', '-y', '-v', 'error', '-xerror', ...args);
const briefs = JSON.parse(file(src + '/briefs.json'));
const [task, ...ids] = process.argv.slice(2);
const films = briefs.filter(({id}) => !ids.length || ids.includes(id));
const tasks = [
  'stills',
  'audio',
  'draft',
  'preview',
  'control',
  'compare',
  'final',
  'qa',
  'samples',
  'report',
];
if (
  !tasks.includes(task) ||
  ids.some((id) => !films.some((f) => f.id === id)) ||
  (ids.length && ['compare', 'stills', 'report'].includes(task))
) {
  throw Error('Use one of ' + tasks.join(' | ') + '. Stills, compare and report require all films.');
}
for (const name of [
  'boards',
  'audio',
  'preview',
  'draft',
  'control',
  'pairs',
  'final',
  'reports',
  'samples',
]) {
  mkdirSync(out + '/' + name, {recursive: true});
}

function preflight({id, prompt}) {
  const board = JSON.parse(file(src + '/' + id + '.json'));
  const route = parseBrief(prompt);
  json(out + '/boards/' + id + '-brief.json', route);
  if (
    route.aesthetic.length ||
    route.requestedMotion.length ||
    route.questions.length ||
    board.production.objective !== prompt ||
    board.styleId !== route.locks[0].styleId
  ) {
    throw Error(id + ' brief or route changed. Inspect the saved report.');
  }
  run(process.execPath, cli, 'validate-storyboard', src + '/' + id + '.json');
}

function render(comp, path, ...options) {
  const browser = process.env.REMOTION_BROWSER_EXECUTABLE;
  run(
    process.execPath,
    remotion,
    'render',
    src + '/index.tsx',
    comp,
    path,
    '--image-format=png',
    '--gl=swangle',
    '--concurrency=2',
    '--overwrite',
    ...(browser ? ['--browser-executable=' + browser] : []),
    ...options
  );
}

function check(path, w, h, withAudio = false) {
  const {streams} = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', path])
  );
  const [video, audio] = streams;
  if (
    video.codec_name !== 'h264' ||
    video.width !== w ||
    video.height !== h ||
    video.pix_fmt !== 'yuv420p' ||
    video.avg_frame_rate !== '60/1' ||
    Number(video.nb_read_frames) !== 480 ||
    Number(video.duration) !== 8 ||
    streams.length !== (withAudio ? 2 : 1) ||
    Number(video.start_time) !== 0 ||
    (withAudio &&
      (audio.codec_name !== 'aac' ||
        Number(audio.sample_rate) !== 48000 ||
        audio.channels !== 2 ||
        Number(audio.start_time) !== 0 ||
        Math.abs(Number(audio.duration) - 8) > 1 / 60))
  ) {
    throw Error('Unexpected delivery format in ' + path);
  }
}

function mux(id, master) {
  const mp4 = '/' + id + '.mp4';
  const source = out + (master ? '/final' : '/draft') + mp4;
  const audio = out + '/audio/' + id + '.wav';
  const dest = out + (master ? '' : '/preview') + mp4;
  if (!existsSync(audio)) run('python3', 'scripts/study-sound.py', id);
  ffmpeg(
    '-i',
    source,
    '-i',
    audio,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    dest
  );
  check(dest, master ? 1080 : 540, master ? 1080 : 540, true);
}

function qa(id) {
  const path = out + '/' + id + '.mp4';
  check(path, 1080, 1080, true);
  const sha256 = createHash('sha256').update(readFileSync(path)).digest('hex');
  // Check normal delivery and every decoded frame. Each uses the same 0.4 s run limit.
  for (const rate of [15, 60]) {
    const report = JSON.parse(
      execFileSync(process.execPath, [
        cli,
        'qa',
        path,
        '--storyboard',
        src + '/' + id + '.json',
        '--fps',
        String(rate),
        '--max-static-run',
        String(0.4 * rate),
        '--json',
      ])
    );
    const suffix = rate === 60 ? '-60' : '';
    json(out + '/reports/' + id + suffix + '.json', {...report, sha256});
    console.log(id, rate, report.status, report.loudness, sha256);
    if (report.status !== 'PASS' || report.loudness?.status !== 'pass' || report.samples !== rate * 8) {
      throw Error('Review reports/' + id + suffix + '.json before delivery.');
    }
  }
  run('python3', 'scripts/check-studies.py', id);
}

// Two halves of one decoded frame always share one presentation timestamp.
// Both sources were rendered by the same composition at the same settings.
function auditPair(joined, id) {
  copyFileSync(joined, out + '/pairs/' + id + '.mp4');
  check(joined, 1080, 540);
  // Check decoded pictures for an accidentally duplicated side. This is
  // evidence of a difference, never a direction of preference.
  const frames = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', joined, '-vf', 'scale=320:160', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    {maxBuffer: 32 * 1024 * 1024}
  );
  const differences = [];
  for (let f = 0; f < 480; f++) {
    let sum = 0;
    for (let row = 0; row < 160; row++) {
      const start = (f * 160 + row) * 320;
      for (let x = start; x < start + 160; x++) sum += Math.abs(frames[x] - frames[x + 160]);
    }
    differences.push(sum / (160 * 160));
  }
  if (frames.length !== 480 * 320 * 160 || Math.max(...differences) < 1)
    throw Error(id + ' has no measurable comparison');
  json(out + '/reports/' + id + '-difference.json', {meanAbsoluteLumaByFrame: differences});
}

films.forEach(preflight);
if (task === 'stills') {
  render('StudyStills', out + '/stills', '--sequence');
} else if (task === 'compare') {
  const pairs = films.map(({id, check: question}) => ({
    id,
    question,
    authored: out + '/draft/' + id + '.mp4',
    control: out + '/control/' + id + '.mp4',
  }));
  buildTimingReview(pairs, out + '/compare.html', auditPair);
  console.log('Open ' + resolve(out + '/compare.html') + ' offline.');
} else if (task === 'report') {
  run(process.execPath, '--import', 'tsx', 'scripts/study-report.ts');
} else if (task === 'audio') {
  run('python3', 'scripts/study-sound.py', ...films.map((f) => f.id));
} else
  for (const {id} of films) {
    if (['draft', 'control', 'final'].includes(task)) {
      const path = out + '/' + task + '/' + id + '.mp4';
      render(
        id,
        path,
        '--codec=h264',
        '--crf=14',
        '--x264-preset=medium',
        '--pixel-format=yuv420p',
        task === 'final' ? '--scale=1' : '--scale=0.5',
        ...(task === 'control' ? ['--props={"control":true}'] : [])
      );
      const size = task === 'final' ? 1080 : 540;
      check(path, size, size);
    }
    if (task === 'preview' || task === 'draft' || task === 'final') mux(id, task === 'final');
    if (task === 'final' || task === 'qa') qa(id);
    if (task === 'samples')
      ffmpeg(
        '-i',
        out + '/' + id + '.mp4',
        '-vf',
        'fps=20,scale=320:320:flags=lanczos',
        '-an',
        '-c:v',
        'libwebp_anim',
        '-quality',
        '78',
        '-loop',
        '0',
        out + '/samples/' + id + '.webp'
      );
  }
