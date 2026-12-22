import {execFileSync, spawn, type ChildProcess} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {encodeRgba, keyScreen, type ScreenKey} from '@open-mograph/engine/vfx';

export type KeyOptions = Pick<ScreenKey, 'screen' | 'black' | 'white' | 'balance' | 'despill'> & {
  /** Required for a directory of numbered PNGs. Movies keep their original time samples. */
  fps?: string;
  clean?: string;
  inside?: string;
  outside?: string;
};

type Sample = {width: number; height: number; best_effort_timestamp_time?: string};
type Video = {
  width: number; height: number; sample_aspect_ratio?: string; avg_frame_rate?: string; time_base?: string;
  color_transfer?: string; color_primaries?: string; side_data_list?: {rotation?: number}[];
};

const local = ['-protocol_whitelist', 'file,pipe', '-threads', '2'];
const ffmpeg = ['-nostdin', '-v', 'error', '-xerror'];

function source(input: string, rate?: string) {
  const file = path.resolve(input);
  const stat = fs.statSync(file);
  if (stat.isFile()) {
    if (rate) throw new Error('Use --fps for numbered PNG directories. A movie supplies its own timing.');
    return {args: [...local, '-i', file]};
  }
  if (!stat.isDirectory()) throw new Error('Expected a local file or a numbered PNG directory.');
  if (!rate || !/^(?:\d+(?:\.\d+)?|\d+\/\d+)$/.test(rate) ||
      !rate.split('/').every(v => Number.isFinite(Number(v)) && Number(v) > 0)) {
    throw new Error('Supply --fps for the PNG sequence, e.g. 60 or 24000/1001.');
  }
  const names = fs.readdirSync(file).filter(n => /^\d+\.png$/i.test(n)).sort();
  if (!names.length) throw new Error('Expected numbered PNG files such as 0000.png.');
  const digits = names[0].length - 4;
  const first = parseInt(names[0], 10);
  const ext = names[0].slice(-4);
  if (!Number.isSafeInteger(first) || names.some((name, i) => name !== String(first+i).padStart(digits,'0') + ext)) {
    throw new Error('Use consecutive, consistently padded PNG names without gaps.');
  }
  const pattern = path.join(file.replaceAll('%', '%%'), '%0' + digits + 'd' + ext);
  return {args: [...local, '-f', 'image2', '-framerate', rate, '-start_number', String(first), '-i', pattern],
    count: names.length, first};
}

function probe(args: string[], frames: boolean): {streams: Video[]; frames?: Sample[]} {
  const entries = 'stream=width,height,avg_frame_rate,time_base,sample_aspect_ratio,color_transfer,color_primaries' +
    ':stream_side_data=rotation' + (frames ? ':frame=width,height,best_effort_timestamp_time' : '');
  const data = execFileSync('ffprobe',
    ['-v', 'error', '-select_streams', 'v:0', '-show_entries', entries, '-of', 'json', ...args],
    {encoding: 'utf8', maxBuffer: 128 * 1024 * 1024});
  return JSON.parse(data);
}

function complete(child: ChildProcess, stage: string) {
  return new Promise<void>((resolve, reject) => {
    let log = '';
    child.stderr!.setEncoding('utf8').on('data', chunk => { log = (log + chunk).slice(-4096); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error(stage + ' failed. ' + log.trim())));
  });
}

// PNG sequences do not store per-frame timestamps. Recommend an import
// rate only if the measured time samples agree with a uniform grid.
function timing(format: Video, frames: Sample[], sequenceRate?: string) {
  const seconds = frames.map(f => f.best_effort_timestamp_time === undefined ? null : Number(f.best_effort_timestamp_time));
  const fraction = (s = '') => {
    const [a, b = 1] = s.split('/').map(Number);
    return b ? a / b : 0;
  };
  const fps = sequenceRate ?? format.avg_frame_rate;
  const rate = fraction(fps);
  const start = seconds[0];
  const tick = fraction(format.time_base);
  const tolerance = Math.max(2e-6, Math.min(tick + 1e-6, .1 / rate));
  const cadence = sequenceRate ? 'constant' : seconds.length === 1 ? 'still' :
    !rate || start === null || seconds.includes(null) ? 'unknown' :
      seconds.every((s, i) => Math.abs((s! - start) - i/rate) <= tolerance) ? 'constant' : 'nonuniform';
  return {cadence, fps: cadence === 'constant' ? fps : null, sourceTimesSec: seconds};
}

/** Pull a key with bounded frame memory. Output is straight sRGB RGBA and linear coverage data. */
export async function keyFootage(input: string, output: string, options: KeyOptions) {
  const {screen, black = 0, white = 1, balance = 1, despill = 1} = options;
  const settings = {screen: Uint8Array.from(screen), black, white, balance, despill};
  // Validate the original numbers before conversion to bytes or creating output.
  keyScreen(new Uint8Array(), {...settings, screen});
  const dest = path.resolve(output);
  if (fs.existsSync(dest)) throw new Error('Choose a new output directory. Already exists: ' + dest);
  const src = source(input, options.fps);
  const {streams, frames} = probe(src.args, true);
  if (!streams.length || !frames?.length) throw new Error('The source has no video frames.');
  const format = streams[0];
  const {width, height} = format;
  if ((src.count && frames.length !== src.count) ||
      frames.some(f => f.width !== width || f.height !== height)) {
    throw new Error('Check for missing frames or changing dimensions.');
  }
  const frameBytes = width * height * 4;

  function still(name: string | undefined, pixelFormat: 'rgba' | 'gray') {
    if (!name) return;
    if (!fs.statSync(name).isFile()) throw new Error('Expected a single registered image for ' + name);
    const args = source(name).args;
    const meta = probe(args, false).streams[0];
    if (meta?.width !== width || meta.height !== height) {
      throw new Error('Image must match the stored source dimensions: ' + name);
    }
    const bytes = execFileSync('ffmpeg', [...ffmpeg, '-noautorotate', ...args, '-map', '0:v:0',
      '-frames:v', '1', '-pix_fmt', pixelFormat, '-threads:v', '1', '-f', 'rawvideo', 'pipe:1'],
      {maxBuffer: frameBytes + 1024});
    if (bytes.length !== (pixelFormat === 'gray' ? frameBytes / 4 : frameBytes)) {
      throw new Error('Incomplete image: ' + name);
    }
    return bytes;
  }

  const config = {...settings, cleanPlate: still(options.clean, 'rgba'),
    inside: still(options.inside, 'gray'), outside: still(options.outside, 'gray')};
  if (config.cleanPlate) keyScreen(config.cleanPlate, config);

  fs.mkdirSync(path.dirname(dest), {recursive: true});
  fs.mkdirSync(dest);
  const png = (dir: string, pad: string) => {
    const folder = path.join(dest, dir);
    fs.mkdirSync(folder);
    return ['-map', pad, '-c:v', 'png', '-threads:v', '1', '-fps_mode', 'passthrough',
      '-start_number', '0', path.join(folder.replaceAll('%', '%%'), '%06d.png')];
  };
  const files = [...png('cutout', '[rgb]'), ...png('matte', '[alpha]')];
  const decoder = spawn('ffmpeg', [...ffmpeg, '-noautorotate', ...src.args, '-map', '0:v:0',
    '-fps_mode', 'passthrough', '-pix_fmt', 'rgba', '-threads:v', '1', '-f', 'rawvideo', 'pipe:1']);
  const encoder = spawn('ffmpeg', [...ffmpeg, '-n', '-f', 'rawvideo', '-pix_fmt', 'rgba',
    '-video_size', width + 'x' + height, '-i', 'pipe:0', '-filter_complex_threads', '1',
    '-filter_complex', '[0:v]split[rgb][mask];[mask]alphaextract[alpha]', ...files]);
  let total = 0;
  async function* key(chunks: AsyncIterable<Buffer>) {
    const frame = Buffer.allocUnsafe(frameBytes);
    let used = 0;
    for await (const chunk of chunks) {
      let pos = 0;
      while (pos < chunk.length) {
        const n = Math.min(chunk.length - pos, frameBytes - used);
        chunk.copy(frame, used, pos, pos + n);
        used += n;
        pos += n;
        if (used !== frameBytes) continue;
        const bytes = encodeRgba(keyScreen(frame, config));
        yield Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        total++;
        used = 0;
      }
    }
    if (used) throw new Error('Incomplete final frame from FFmpeg.');
  }
  try {
    await Promise.all([complete(decoder, 'Decode'), complete(encoder, 'Encode'),
      pipeline(decoder.stdout, key, encoder.stdin)]);
  } catch (err) {
    decoder.kill();
    encoder.kill();
    throw err;
  }
  if (total !== frames.length || ['cutout','matte'].some(dir => fs.readdirSync(path.join(dest,dir)).length !== total)) {
    throw new Error('Frame count mismatch. Check the source and partial export.');
  }

  const report = {
    frames: total, width, height, firstInputNumber: src.first ?? 0,
    source: format, ...timing(format, frames, options.fps),
    cutout: 'straight sRGB RGBA8', matte: 'grayscale coverage, 0 clear to 255 opaque',
    settings: {...settings, screen: Array.from(screen), cleanPlate: !!config.cleanPlate,
      inside: !!config.inside, outside: !!config.outside},
  };
  fs.writeFileSync(path.join(dest, 'key.json'), JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
  return report;
}
