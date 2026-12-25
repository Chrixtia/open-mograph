import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  encodeWav16Stereo, cueDurationSec, cueStartSec,
  synthesizeSfxBuffer,
  type SfxCue,
} from '@open-mograph/engine/sfx';
import {compileMotion, premiumBoard, validateStoryboard, type StoryboardDoc} from '@open-mograph/engine/storyboard';
import {analyzeAudioBeats} from './audio.js';
import {runQaAudit} from './qa.js';
import {resolveStarterStyle, type StyleOptions} from './starter-style.js';
import {repoLaunchSource} from './repo-launch-template.js';
import {datavizSource} from './dataviz-template.js';
import {shortsSource} from './shorts-template.js';
import {lyricVideoSource} from './lyric-video-template.js';

export type SfxCliResult = {
  wavPath: string;
  mixedPath?: string;
  cuesCount: number;
  durationSec: number;
  bytes: number;
};

export function designSfx(boardPath: string, outPath: string) {
  const board: StoryboardDoc = JSON.parse(fs.readFileSync(boardPath, 'utf8'));
  const report = validateStoryboard(board);
  if (!report.valid) throw Error(report.errors.join('\n'));
  const {cues} = compileMotion(board);
  fs.mkdirSync(path.dirname(outPath), {recursive: true});
  fs.writeFileSync(outPath, JSON.stringify(cues, null, 2));
  return {fps: board.fps, cues: cues.length, outPath};
}

export const generateSfxFile = (
  cuesPath: string,
  outWavPath: string,
  opts: {fps?: number; durationSec?: number; mixMusicPath?: string; outMixedPath?: string} = {},
): SfxCliResult => {
  const cues = JSON.parse(fs.readFileSync(cuesPath, 'utf8')) as SfxCue[];
  const fps = opts.fps ?? 60;
  if (!Number.isFinite(fps) || fps <= 0) throw Error('Invalid SFX fps');
  const maxCueEnd = cues.reduce((m, c) => Math.max(m, cueStartSec(c, fps) + cueDurationSec(c)), 1);
  const durationSec = Math.max(opts.durationSec ?? maxCueEnd + 0.25, 0.5);
  const stereo = synthesizeSfxBuffer(
    cues.filter((c) => !c.samplePath),
    durationSec,
    48000,
    undefined,
    fps,
  );
  for (const cue of cues) {
    if (!cue.samplePath) continue;
    const file = path.resolve(path.dirname(cuesPath), cue.samplePath);
    if (!fs.statSync(file).isFile()) throw Error('Expected a local audio sample');
    const decoded = spawnSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-protocol_whitelist',
        'file,pipe',
        '-i',
        file,
        '-t',
        String(cueDurationSec(cue)),
        '-ar',
        '48000',
        '-ac',
        '2',
        '-f',
        'f32le',
        'pipe:1',
      ],
      {maxBuffer: 64 * 1024 * 1024},
    );
    if (decoded.status !== 0) throw Error('Cannot decode sample ' + file);
    const start = Math.round(cueStartSec(cue, fps) * 48000) * 2;
    for (let i = 0; i < decoded.stdout.length / 4 && start + i < stereo.length; i++) {
      const pan = (cue.pan ?? 0) * (i % 2 ? 1 : -1);
      stereo[start + i] = Math.tanh(
        stereo[start + i] + decoded.stdout.readFloatLE(i * 4) * (cue.gain ?? 0.7) * Math.min(1, 1 + pan),
      );
    }
  }
  const wav = encodeWav16Stereo(stereo, 48000);

  fs.mkdirSync(path.dirname(path.resolve(outWavPath)), {recursive: true});
  fs.writeFileSync(outWavPath, wav);

  let mixedPath: string | undefined;
  if (opts.mixMusicPath) {
    mixedPath = opts.outMixedPath ?? outWavPath.replace(/\.wav$/i, '-mixed.m4a');
    fs.mkdirSync(path.dirname(path.resolve(mixedPath)), {recursive: true});
    const mix = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        opts.mixMusicPath,
        '-i',
        outWavPath,
        '-filter_complex',
        // The first compressor input is attenuated. Let the lead key the
        // effects, and disable the limiter's automatic make-up gain.
        // Match packet sizes as well as rates. FFmpeg 7 can otherwise
        // discard the last partial blocks of the compressed input.
        '[0:a]aresample=48000,asetnsamples=n=480:p=0,asplit=2[m][sc];' +
        '[1:a]asetnsamples=n=480:p=0,volume=0.5[s];' +
        '[s][sc]sidechaincompress=threshold=0.09:ratio=4:attack=5:release=180:link=maximum[fx];' +
        '[m][fx]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89:level=0:latency=1[out]',
        '-map',
        '[out]',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        mixedPath,
      ],
      {stdio: 'pipe'},
    );
    if (mix.status !== 0) {
      throw new Error(`ffmpeg audio+SFX mix failed: ${mix.stderr?.toString('utf8') ?? ''}`);
    }
  }

  return {
    wavPath: outWavPath,
    mixedPath,
    cuesCount: cues.length,
    durationSec,
    bytes: wav.byteLength,
  };
};

// Standalone Foley has brief peaks separated by silence. Catch transient
// peaks before loudness normalization, compensate latency and leave AAC headroom.
// Never apply this chain to the supplied lead or a music + effects mix.
export const TACTILE_MASTER = [
  'acompressor=threshold=0.015:ratio=5:attack=0.05:release=5:makeup=8:detection=peak',
  'alimiter=limit=0.21:attack=1:release=12:level=0:latency=1',
  'loudnorm=I=-14:TP=-2.6:LRA=7',
  'aresample=48000',
].join(',');

export const muxAudio = (videoIn: string, audioIn: string, outMp4: string, master=false): void => {
  fs.mkdirSync(path.dirname(path.resolve(outMp4)), {recursive: true});
  const res = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      videoIn,
      '-i',
      audioIn,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      ...(master?['-af',TACTILE_MASTER]:[]),
      '-shortest',
      outMp4,
    ],
    {stdio: 'pipe'}
  );
  if (res.status !== 0) {
    throw new Error(`ffmpeg mux failed: ${res.stderr?.toString('utf8') ?? ''}`);
  }
};

export const generateContactSheet = (
  videoPath: string,
  outPng: string,
  opts: {fps?: number; cols?: number; rows?: number; start?: number; duration?: number} = {}
): void => {
  const fps = opts.fps ?? 2;
  const cols = opts.cols ?? 8;
  const rows = opts.rows ?? 6;
  fs.mkdirSync(path.dirname(path.resolve(outPng)), {recursive: true});

  const filters = [`fps=${fps}`, 'scale=320:-1'];
  const fCheck = spawnSync('ffmpeg', ['-filters'], {encoding: 'utf8'});
  if (fCheck.stdout?.includes('drawtext')) {
    filters.push(
      "drawtext=text='%{pts\\:hms} | f=%{n}':x=6:y=6:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.65"
    );
  }
  filters.push(`tile=${cols}x${rows}`);

  const args = ['-y'];
  if (opts.start && opts.start > 0) args.push('-ss', opts.start.toFixed(3));
  if (opts.duration && opts.duration > 0) args.push('-t', opts.duration.toFixed(3));
  args.push('-i', videoPath, '-vf', filters.join(','), '-frames:v', '1', outPng);

  const res = spawnSync('ffmpeg', args, {stdio: 'pipe'});
  if (res.status !== 0) {
    throw new Error(`ffmpeg sheet failed: ${res.stderr?.toString('utf8') ?? ''}`);
  }
};

export const exportGif = (
  videoIn: string,
  outGif: string,
  opts: {width?: number; fps?: number; maxMb?: number} = {}
): {width: number; fps: number; sizeMb: number} => {
  fs.mkdirSync(path.dirname(path.resolve(outGif)), {recursive: true});
  let width = opts.width ?? 800;
  let fps = opts.fps ?? 24;
  const maxMb = opts.maxMb ?? 8;
  const palette = `${outGif}.palette.png`;

  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const p1 = spawnSync(
        'ffmpeg',
        ['-y', '-i', videoIn, '-vf', `fps=${fps},scale=${width}:-1:flags=lanczos,palettegen=stats_mode=diff`, palette],
        {stdio: 'pipe'}
      );
      if (p1.status !== 0) {
        throw new Error(`ffmpeg palettegen failed: ${p1.stderr?.toString('utf8') ?? ''}`);
      }
      const p2 = spawnSync(
        'ffmpeg',
        ['-y', '-i', videoIn, '-i', palette, '-lavfi', `fps=${fps},scale=${width}:-1:flags=lanczos [x]; [x][1:v] paletteuse=dither=sierra2_4a`, '-loop', '0', outGif],
        {stdio: 'pipe'}
      );
      if (p2.status !== 0) {
        throw new Error(`ffmpeg paletteuse failed: ${p2.stderr?.toString('utf8') ?? ''}`);
      }
      const sizeMb = fs.statSync(outGif).size / (1024 * 1024);
      if (sizeMb <= maxMb || attempt === 3) {
        return {width, fps, sizeMb: Math.round(sizeMb * 100) / 100};
      }
      width = Math.max(480, Math.round(width * 0.85));
      fps = Math.max(15, Math.round(fps * 0.85));
    }
  } finally {
    if (fs.existsSync(palette)) fs.rmSync(palette, {force: true});
  }
  return {width, fps, sizeMb: 0};
};

export const detectBestGlBackend = (): 'vulkan' | 'angle' | 'swangle' => {
  if (fs.existsSync('/dev/dri')) {
    const dri = fs.readdirSync('/dev/dri');
    if (dri.some((f) => f.startsWith('renderD'))) {
      return os.platform() === 'linux' ? 'angle' : 'vulkan';
    }
  }
  return 'swangle';
};

export const probeCompositionDuration = (
  entry: string,
  compId: string,
  cwd = process.cwd(),
): {durationInFrames: number; fps: number; width: number; height: number} => {
  const res = spawnSync('npx', ['remotion', 'compositions', entry], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 16,
  });
  const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
  for (const line of out.split(/\r?\n/)) {
    const cols = line.trim().split(/\s+/);
    if (cols[0] === compId && /^\d+x\d+$/.test(cols[2]) && +cols[1] > 0 && +cols[3] > 0)
      return {
        durationInFrames: +cols[3],
        fps: +cols[1],
        width: Number(cols[2].split('x')[0]),
        height: Number(cols[2].split('x')[1]),
      };
  }
  throw Error('Unable to probe composition ' + compId + ': ' + out.slice(-500));
};

/**
 * Draft = half-scale, FULL fps. Halving fps (the old --every-nth-frame=2)
 * cannot judge 60fps smoothness, 1-2 frame flashes, or beat hits, so draft
 * only quarters the pixels and keeps every frame.
 */
export const draftRenderFlags = (draft: boolean): string[] => (draft ? ['--scale=0.5'] : []);

export const resolveDraftDimensions = (
  width: number,
  height: number,
  draft: boolean
): {width: number; height: number} =>
  draft
    ? {width: Math.max(2, Math.round(width / 2)), height: Math.max(2, Math.round(height / 2))}
    : {width, height};

export type RenderCostEstimate = {
  frames: number;
  width: number;
  height: number;
  draft: boolean;
  estSeconds: number;
  estMinutes: number;
  basis: string;
};

/**
 * Render-cost estimate before committing to a final. Basis: cloud benchmark
 * ~2.4s/frame at 1080x1080, scaled by pixel count (draft = quarter pixels,
 * same frame count). Pass secPerFrame from preflight still timing to refine.
 */
export const estimateRenderCost = (opts: {
  durationInFrames: number;
  width?: number;
  height?: number;
  draft?: boolean;
  secPerFrame?: number;
}): RenderCostEstimate => {
  const width = opts.width ?? 1080;
  const height = opts.height ?? 1080;
  const dims = resolveDraftDimensions(width, height, opts.draft ?? false);
  const pixelRatio = (dims.width * dims.height) / (1080 * 1080);
  const secPerFrame = opts.secPerFrame ?? 2.4 * pixelRatio;
  const estSeconds = Math.round(opts.durationInFrames * secPerFrame);
  return {
    frames: opts.durationInFrames,
    width: dims.width,
    height: dims.height,
    draft: opts.draft ?? false,
    estSeconds,
    estMinutes: Math.round((estSeconds / 60) * 10) / 10,
    basis: opts.secPerFrame
      ? `preflight-measured ${secPerFrame.toFixed(2)}s/frame`
      : `cloud benchmark 2.4s/frame @1080x1080 scaled by pixels (x${pixelRatio.toFixed(2)})`,
  };
};

export type SmartRenderOptions = {
  cwd?: string;
  gl?: 'auto' | 'vulkan' | 'angle' | 'swangle';
  chunks?: 'auto' | number;
  chunkSize?: number;
  draft?: boolean;
  resume?: boolean;
  concurrency?: number;
  totalFrames?: number;
  audioPath?: string;
  sfxCuesPath?: string;
  masterSfx?: boolean;
};

/**
 * Smart Remotion video renderer supporting:
 * - `--gl=auto` GPU vs CPU SwANGLE detection
 * - `--chunks=auto` frame chunking with `--resume` crash recovery
 * - `--draft` half-scale FULL-fps review render (never fps-halved)
 * - Optional automatic procedural WAV SFX synthesis + FFmpeg muxing
 * Prints a render-cost estimate before rendering; returns it too.
 */
export const renderVideoSmart = (
  entry: string,
  compId: string,
  outMp4: string,
  opts: SmartRenderOptions = {}
): {
  outMp4: string;
  gl: string;
  chunks: number;
  durationInFrames: number;
  draft: boolean;
  estimate: RenderCostEstimate;
} => {
  const cwd = path.resolve(opts.cwd ?? process.cwd());
  const absOut = path.resolve(cwd, outMp4);
  fs.mkdirSync(path.dirname(absOut), {recursive: true});

  const gl = opts.gl && opts.gl !== 'auto' ? opts.gl : detectBestGlBackend();
  const concurrency = Math.max(
    1,
    Math.min(4, opts.concurrency ?? Math.min(2, os.cpus().length))
  );
  const probed = probeCompositionDuration(entry, compId, cwd);
  const totalFrames = opts.totalFrames ?? probed.durationInFrames;
  if (!Number.isInteger(totalFrames) || totalFrames < 1 || totalFrames > probed.durationInFrames)
    throw Error('Frame count must be within the composition');
  const chunkSize = opts.chunkSize ?? 360;

  let chunkCount = 1;
  if (opts.chunks === 'auto') {
    chunkCount = totalFrames > chunkSize ? Math.ceil(totalFrames / chunkSize) : 1;
  } else if (typeof opts.chunks === 'number' && opts.chunks > 1) {
    chunkCount = opts.chunks;
  }

  const estimate = estimateRenderCost({width:probed.width,height:probed.height,durationInFrames: totalFrames, draft: opts.draft});
  console.log(
    `[open-mograph] render estimate: ${totalFrames} frames @${estimate.width}x${estimate.height}` +
      `${opts.draft ? ' (draft half-scale, full fps)' : ''} ≈ ${estimate.estMinutes} min (${estimate.basis})`
  );

  const rawSilentMp4 = absOut.replace(/\.mp4$/i, '.silent.mp4');
  const tmpDir = path.join(path.dirname(absOut), `.om-chunks-${compId}`);
  const commonFlags = [
    `--concurrency=${concurrency}`,
    `--gl=${gl}`,
    '--codec=h264',
    ...draftRenderFlags(opts.draft ?? false),
  ];

  if (chunkCount <= 1) {
    const r = spawnSync(
      'npx',
      ['remotion', 'render', entry, compId, rawSilentMp4, ...commonFlags,...(opts.totalFrames?['--frames=0-'+(totalFrames-1)]:[])],
      {cwd, stdio: 'inherit'}
    );
    if (r.status !== 0) {
      throw new Error(`remotion render exited with status ${r.status}`);
    }
  } else {
    fs.mkdirSync(tmpDir, {recursive: true});
    const chunkFiles: string[] = [];
    const span = Math.ceil(totalFrames / chunkCount);
    for (let c = 0; c < chunkCount; c++) {
      const s = c * span;
      const e = Math.min(totalFrames - 1, (c + 1) * span - 1);
      if (s > e) break;
      const cPath = path.join(tmpDir, `chunk-${String(c).padStart(3, '0')}.mp4`);
      chunkFiles.push(cPath);
      if (opts.resume && fs.existsSync(cPath) && fs.statSync(cPath).size > 8192) {
        continue;
      }
      const r = spawnSync(
        'npx',
        ['remotion', 'render', entry, compId, cPath, `--frames=${s}-${e}`, ...commonFlags],
        {cwd, stdio: 'inherit'}
      );
      if (r.status !== 0) {
        throw new Error(`Chunk ${c} (${s}-${e}) failed with status ${r.status}`);
      }
    }
    const listFile = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(
      listFile,
      chunkFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8'
    );
    const cat = spawnSync(
      'ffmpeg',
      ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', rawSilentMp4],
      {stdio: 'pipe'}
    );
    if (cat.status !== 0) {
      throw new Error(`ffmpeg concat failed: ${cat.stderr?.toString('utf8') ?? ''}`);
    }
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }

  // Optional audio + procedural SFX muxing
  // A silent storyboard compiles to an empty sheet. Preserve a video-only
  // export or the untouched lead, even with the scaffold's --sfx flag.
  const sheet = opts.sfxCuesPath ? path.resolve(cwd, opts.sfxCuesPath) : undefined;
  const absSfxCues = sheet && JSON.parse(fs.readFileSync(sheet, 'utf8')).length !== 0 ? sheet : undefined;
  if (opts.audioPath || absSfxCues) {
    const absAudio = opts.audioPath ? path.resolve(cwd, opts.audioPath) : undefined;
    const sfxWav = absOut.replace(/\.mp4$/i, '.sfx.wav');
    const mixedAudio = absOut.replace(/\.mp4$/i, '.mixed.m4a');

    if (absSfxCues && absAudio) {
      generateSfxFile(absSfxCues, sfxWav, {
        fps: probed.fps, durationSec: totalFrames / Math.max(1, probed.fps),
        mixMusicPath: absAudio,
        outMixedPath: mixedAudio,
      });
      muxAudio(rawSilentMp4, mixedAudio, absOut);
      fs.rmSync(sfxWav, {force: true});
      fs.rmSync(mixedAudio, {force: true});
      fs.rmSync(rawSilentMp4, {force: true});
    } else if (absSfxCues) {
      generateSfxFile(absSfxCues, sfxWav, {
        fps: probed.fps, durationSec: totalFrames / Math.max(1, probed.fps),
      });
      muxAudio(rawSilentMp4, sfxWav, absOut,opts.masterSfx);
      fs.rmSync(sfxWav, {force: true});
      fs.rmSync(rawSilentMp4, {force: true});
    } else if (absAudio) {
      muxAudio(rawSilentMp4, absAudio, absOut);
      fs.rmSync(rawSilentMp4, {force: true});
    }
  } else {
    fs.renameSync(rawSilentMp4, absOut);
  }

  return {
    outMp4: absOut,
    gl,
    chunks: chunkCount,
    durationInFrames: totalFrames,
    draft: opts.draft ?? false,
    estimate,
  };
};

export type PreflightFrame = {sceneId: string; tag: string; frame: number};

/**
 * Gate-1 stills plan: per scene early + transition-midpoint (where morphs,
 * blur and overshoot fail) + settle + late, plus the loop-seam pair
 * (frame 0 / last frame). Defensive against storyboard v2 optional blocks.
 */
export const preflightFramePlan = (sb: {
  durationInFrames?: number;
  fps?: number;
  scenes?: Array<{id?: string; startFrame?: number; durationInFrames?: number}>;
}): PreflightFrame[] => {
  const total = Math.max(1, sb.durationInFrames ?? 1);
  const fps = sb.fps ?? 60;
  const clampFrame = (f: number): number => Math.max(0, Math.min(total - 1, Math.round(f)));
  const plan: PreflightFrame[] = [];
  const seen = new Set<string>();
  const push = (sceneId: string, tag: string, frame: number): void => {
    const f = clampFrame(frame);
    const key = `${sceneId}:${f}`;
    if (seen.has(key) && !tag.startsWith('loop-seam')) return;
    seen.add(key);
    plan.push({sceneId, tag, frame: f});
  };
  const scenes = sb.scenes ?? [];
  scenes.forEach((s, idx) => {
    const id = s.id ?? `scene-${idx + 1}`;
    const start = s.startFrame ?? 0;
    const dur = Math.max(1, s.durationInFrames ?? total);
    if (idx > 0) {
      // Midpoint of the ~200-400ms transition into this scene.
      push(id, 'transition-midpoint', start + Math.round(fps * 0.15));
    }
    push(id, 'early', start + Math.min(28, Math.floor(dur * 0.2)));
    // Settle: after the 220-500ms UI settle window, before the hold reads.
    push(id, 'settle', start + Math.min(Math.round(fps * 0.6), Math.floor(dur * 0.45)));
    push(id, 'late', Math.max(start + 4, start + dur - Math.min(36, Math.floor(dur * 0.25))));
  });
  push('loop', 'loop-seam-start', 0);
  push('loop', 'loop-seam-end', total - 1);
  return plan;
};

export const renderPreflightStills = (
  entry: string,
  compId: string,
  storyboardPath: string,
  outDir: string,
  cwd = process.cwd()
): {stills: string[]; gridPath: string; plan: PreflightFrame[]; estimate: RenderCostEstimate} => {
  const sb = JSON.parse(fs.readFileSync(path.resolve(cwd, storyboardPath), 'utf8')) as StoryboardDoc;
  const absOut = path.resolve(cwd, outDir);
  fs.mkdirSync(absOut, {recursive: true});
  const gl = detectBestGlBackend();
  const stills: string[] = [];
  const plan = preflightFramePlan(sb);
  const startedAt = Date.now();

  for (const {sceneId, tag, frame} of plan) {
    const p = path.join(absOut, `${sceneId}_${tag}_f${frame}.png`);
    const r = spawnSync(
      'npx',
      ['remotion', 'still', entry, compId, p, `--frame=${frame}`, `--gl=${gl}`],
      {cwd, stdio: 'pipe'}
    );
    if (r.status === 0 && fs.existsSync(p)) {
      stills.push(p);
    }
  }
  // Still timing includes process startup, so this overestimates per-frame
  // cost; it is a ceiling for the final-render decision, not a promise.
  const secPerStill = stills.length ? (Date.now() - startedAt) / 1000 / stills.length : undefined;
  const estimate = estimateRenderCost({
    durationInFrames: sb.durationInFrames,
    width: sb.width,
    height: sb.height,
    secPerFrame: secPerStill,
  });

  const gridPath = path.join(absOut, 'preflight-grid.png');
  if (stills.length > 0) {
    const list = path.join(absOut, 'stills.txt');
    fs.writeFileSync(list, stills.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
    const cols = Math.min(4, stills.length);
    const rows = Math.ceil(stills.length / cols);
    spawnSync(
      'ffmpeg',
      ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=360:-1,tile=${cols}x${rows}`, gridPath],
      {stdio: 'pipe'}
    );
    fs.rmSync(list, {force: true});
  }
  return {stills, gridPath, plan, estimate};
};

export const dissectVideo = (refVideo: string, outDir: string, fps = 60): Record<string, unknown> => {
  fs.mkdirSync(outDir, {recursive: true});
  const sheetPath = path.join(outDir, 'sheet_2fps.png');
  const audioMp3 = path.join(outDir, 'audio.mp3');
  const beatJson = path.join(outDir, 'beat-sync.json');

  generateContactSheet(refVideo, sheetPath, {fps: 2, cols: 8, rows: 6});

  let beatInfo: Record<string, unknown> | null = null;
  const probeAudio = spawnSync(
    'ffprobe',
    ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', refVideo],
    {encoding: 'utf8'}
  );
  if (probeAudio.stdout?.trim().includes('audio')) {
    const bs = analyzeAudioBeats(refVideo, audioMp3, beatJson, fps);
    beatInfo = {bpm: bs.bpm, onsetCount: bs.onsetFrames.length, strongBeatCount: bs.strongBeatFrames.length};
  }

  const qa = runQaAudit(refVideo, {sampleFps: 15, beatSyncPath: beatInfo ? beatJson : undefined});
  const summary = {reference: refVideo, beat: beatInfo, qa, contact_sheet: sheetPath};
  fs.writeFileSync(path.join(outDir, 'dissect_summary.json'), JSON.stringify(summary, null, 2), 'utf8');
  return summary;
};

export type ScaffoldTemplate = 'blank' | 'premium-morph' | 'commercial' | 'os-macro' | 'shorts' | 'poster-short' | 'dataviz' | 'repo-launch' | 'lyric-video';

/** Correct blueprint per template (os-macro/commercial were wrongly 02). */
export const TEMPLATE_STYLE_ID: Record<ScaffoldTemplate, string> = {
  blank: 'hybrid',
  'premium-morph':'01-os-bento-ui',
  commercial: '03-3d-commercial-product',
  'os-macro': '01-os-bento-ui',
  'poster-short': '07-vertical-shorts-reels',
  shorts: '07-vertical-shorts-reels',
  dataviz: '05-data-viz-vox-maps',
  'repo-launch': '06-saas-repo-launch',
  'lyric-video': '02-kinetic-type-lyric',
};

type TemplateBrief = {
  motionBudget: 'continuous' | 'burst-hold';
  register: 'clean-ui' | 'expressive-pop';
  stagingMode: 'fullBleed' | 'void';
  revealLevel: 'word' | 'char' | 'letter';
  /** Lyric-ish templates get a word-cues.json placeholder. */
  lyricish: boolean;
  scenes: Array<{id: string; heroSurface: string; interactionMechanic: string; headline: string}>;
};

export const TEMPLATE_BRIEF: Record<ScaffoldTemplate, TemplateBrief> = {
  blank: {
    motionBudget: 'burst-hold', register: 'clean-ui', stagingMode: 'fullBleed',
    revealLevel: 'word', lyricish: false, scenes: [],
  },
  'premium-morph': {motionBudget:'continuous',register:'clean-ui',stagingMode:'fullBleed',revealLevel:'word',lyricish:false,scenes:[]},
  commercial: {
    motionBudget: 'continuous',
    register: 'clean-ui',
    stagingMode: 'void',
    revealLevel: 'word',
    lyricish: false,
    scenes: [
      {id: 'act1-hero', heroSurface: 'product-hero-turntable', interactionMechanic: 'locked optical zoom push-in', headline: 'Built with open-mograph.'},
      {id: 'act2-resolve', heroSurface: 'final-logo-portal', interactionMechanic: 'portal closure + settle', headline: 'open-mograph'},
    ],
  },
  'os-macro': {
    motionBudget: 'burst-hold',
    register: 'clean-ui',
    stagingMode: 'fullBleed',
    revealLevel: 'word',
    lyricish: true,
    scenes: [
      {id: 'act1-app', heroSurface: 'full-bleed-app-ui', interactionMechanic: 'macro follow-camera typing track', headline: 'Built with open-mograph.'},
      {id: 'act2-resolve', heroSurface: 'notification-pill-resolve', interactionMechanic: 'container morph + 4% settle', headline: 'open-mograph'},
    ],
  },
  shorts: {
    motionBudget: 'burst-hold',
    register: 'expressive-pop',
    stagingMode: 'fullBleed',
    revealLevel: 'word',
    lyricish: true,
    scenes: [
      {id: 'act1-hook', heroSurface: 'vertical-lyric-stage', interactionMechanic: 'word reveal on vocal onsets', headline: 'Built with open-mograph.'},
      {id: 'act2-resolve', heroSurface: 'final-logo-portal', interactionMechanic: 'locked optical zoom + portal closure', headline: 'open-mograph'},
    ],
  },
  'poster-short': {
    motionBudget: 'burst-hold',
    register: 'expressive-pop',
    stagingMode: 'fullBleed',
    revealLevel: 'word',
    lyricish: false,
    scenes: [
      {id: 'day', heroSurface: 'sun', interactionMechanic: 'establish the sun above the horizon', headline: 'Chase the sun'},
      {id: 'night', heroSurface: 'moon', interactionMechanic: 'turn daylight into moonlight', headline: 'Catch the moon'},
    ],
  },
  dataviz: {
    motionBudget: 'burst-hold',
    register: 'clean-ui',
    stagingMode: 'fullBleed',
    revealLevel: 'word',
    lyricish: false,
    scenes: [
      {id: 'act1-chart', heroSurface: 'animated-chart-stage', interactionMechanic: 'establish a five-hour baseline', headline: 'Where the hours go'},
      {id: 'act2-resolve', heroSurface: 'takeaway-callout', interactionMechanic: 'compare three hours on the same scale', headline: 'Two hours back'},
    ],
  },
  'repo-launch': {
    motionBudget: 'burst-hold',
    register: 'clean-ui',
    stagingMode: 'fullBleed',
    revealLevel: 'word',
    lyricish: false,
    scenes: [
      {id: 'inbox', heroSurface: 'request-inbox', interactionMechanic: 'establish the unassigned request', headline: 'Work starts in the inbox'},
      {id: 'assign', heroSurface: 'owner-picker-and-assigned-row', interactionMechanic: 'pointer selects an owner on the same request', headline: 'Give every request an owner'},
      {id: 'resolve', heroSurface: 'relay-wordmark', interactionMechanic: 'resolve to a brand lockup', headline: 'Keep requests moving'},
    ],
  },
  'lyric-video': {
    motionBudget: 'burst-hold',
    register: 'expressive-pop',
    stagingMode: 'fullBleed',
    revealLevel: 'word',
    lyricish: true,
    scenes: [
      {id: 'quiet', heroSurface: 'quiet-phrase', interactionMechanic: 'word-synced emphasis and matte arrival', headline: 'The room goes quiet'},
      {id: 'light', heroSurface: 'light-phrase', interactionMechanic: 'accent leads the focus across the phrase', headline: 'I follow the light'},
      {id: 'home', heroSurface: 'home-phrase', interactionMechanic: 'resolve the accent into a held line', headline: 'It leads me home'},
    ],
  },
};

const visualStarters = {
  'poster-short': {
    source: shortsSource,
    sceneFrames: 150,
    readingHolds: [0, 0],
    subject: 'Original geometric day and night illustration.',
    direction: {
      prompt: 'Turn a sun poster into a moon poster for a phone screen.',
      visual: 'Keep the silhouette and headline readable through the change in light and clear of platform controls.',
      sound: 'Silent by design.',
    },
  },
  dataviz: {
    source: datavizSource,
    sceneFrames: 150,
    readingHolds: [1.2, 1.3],
    subject: 'Illustrative data only. Replace both hour values and the takeaway with sourced figures before publishing.',
    direction: {
      prompt: 'Compare five hours with three and show the two hours saved.',
      visual: 'Hold the baseline steady and keep units beside the values throughout the comparison.',
      sound: 'Silent by design.',
    },
  },
  'repo-launch': {
    source: repoLaunchSource,
    sceneFrames: 160,
    readingHolds: [2.3, 0, 0],
    subject: 'Relay is an original fictional product. Its request names, labels and interface are demonstration data.',
    direction: {
      prompt: 'Follow a request from the Relay inbox through assignment and resolve to the brand.',
      visual: 'Keep the request recognizable across the pointer action and the resulting owner state. Hold the result at reading scale.',
      sound: 'Silent by design.',
    },
  },
  'lyric-video': {
    source: lyricVideoSource,
    sceneFrames: 120,
    readingHolds: [1.2, 1.2, 0],
    subject: 'The three phrases and their cue times are original sample copy on a silent rehearsal timeline.',
    direction: {
      prompt: 'Make three short phrases move from quiet to light to home with word-level emphasis.',
      visual: 'Use local mattes and keep the baseline stable so the emphasized word reads as the phrase changes.',
      sound: 'Silent cue rehearsal. No recording is bundled.',
    },
  },
};

export const scaffoldProject = (
  targetDir: string,
  template: ScaffoldTemplate = 'commercial',
  repoRoot = path.resolve(import.meta.dirname, '../../..'),
  options: StyleOptions = {},
): {dir: string; template: ScaffoldTemplate; files: string[]; estimate: RenderCostEstimate; style?: string} => {
  if (!Object.hasOwn(TEMPLATE_STYLE_ID, template)) throw Error('Unknown template: ' + template);
  const visualKey = Object.hasOwn(visualStarters, template) ? template as keyof typeof visualStarters : undefined;
  const visual = visualKey && visualStarters[visualKey];
  if (!visual && (options.style !== undefined || options.styleRef !== undefined)) {
    throw Error('Style options require repo-launch, lyric-video, dataviz or poster-short.');
  }
  const style = visualKey && resolveStarterStyle(visualKey, options);
  const abs = path.resolve(targetDir);
  const srcDir = path.join(abs, 'src');
  const kitDst = path.join(srcDir, 'kit');
  fs.mkdirSync(kitDst, {recursive: true});

  const workspaceKit = path.join(repoRoot, 'skills', 'open-mograph', 'scripts', 'kit');
  const kitSrc = fs.existsSync(workspaceKit)?workspaceKit:path.join(import.meta.dirname,'kit');
  if (fs.existsSync(kitSrc)) {
    fs.cpSync(kitSrc, kitDst, {recursive: true});
  }

  const blank = template === 'blank';
  const premium = ['premium-morph', 'commercial', 'shorts'].includes(template);
  const isVertical = template === 'shorts' || template === 'poster-short';
  // Match the brief's widescreen fallback; Shorts has an explicit vertical preset.
  const width = isVertical ? 1080 : 1920;
  const height = isVertical ? 1920 : 1080;

  const pkg = {
    name: path.basename(abs),
    version: '1.0.0',
    private: true,
    scripts: {
      studio: 'npx remotion studio src/index.ts',
      typecheck: 'npx tsc --noEmit',
      render: 'open-mograph render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=auto',
      qa: 'open-mograph qa out/final.mp4 --storyboard storyboard.json --strict',
    },
    dependencies: {
      ajv: '^8.20.0',
      '@fontsource-variable/inter': '^5.3.2',
      '@fontsource-variable/jetbrains-mono': '^5.3.1',
      '@fontsource-variable/roboto-flex': '^5.3.2',
      '@fontsource/instrument-serif': '^5.3.1',
      '@remotion/cli': '^4.0.0',
      '@remotion/motion-blur': '^4.0.0',
      react: '^19.0.0',
      'react-dom': '^19.0.0',
      remotion: '^4.0.0',
    },
  };

  const hasKit = fs.existsSync(path.join(kitDst, 'premium.tsx'));
  if (premium && !hasKit) Object.assign(pkg.dependencies, {'@open-mograph/engine': '^2.0.0'});
  if (visual) {
    pkg.scripts.render = 'open-mograph render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=1';
    pkg.scripts.qa += ' --no-loudness';
  }
  if (premium)
    pkg.scripts.render =
      'open-mograph design-sfx storyboard.json --out src/sfx-cues.json && ' +
      pkg.scripts.render +
      ' --sfx src/sfx-cues.json --master-sfx';
  const cliBundle = path.join(import.meta.dirname, 'open-mograph.mjs');
  const portable = fs.existsSync(cliBundle);
  if (portable) {
    fs.copyFileSync(cliBundle, path.join(abs, 'open-mograph.mjs'));
    pkg.scripts.render = pkg.scripts.render.replaceAll('open-mograph ', 'node open-mograph.mjs ');
    pkg.scripts.qa = pkg.scripts.qa.replace('open-mograph ', 'node open-mograph.mjs ');
  }
  const indexTs = `// These imports support the demonstration. Replace them with the licensed
// files for direction.typography before authoring project-specific copy.
import '@fontsource-variable/roboto-flex/full.css';
import '@fontsource-variable/inter/index.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import {registerRoot} from 'remotion';
import {RemotionRoot} from './Root';

registerRoot(RemotionRoot);
`;

  const rootTsx = `import React from 'react';
import board from '../storyboard.json';
import {Composition} from 'remotion';
import {MainComp} from './MainComp';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="MainComp"
    component={MainComp}
    durationInFrames={board.durationInFrames}
    fps={board.fps}
    width={board.width}
    height={board.height}
  />
);
`;

  const mainTsx = visual?.source ?? (blank ? `import React from 'react';
import {AbsoluteFill} from 'remotion';
import tokens from '../references/tokens.json';

// Set the board and references first. Add frame-driven artwork here.
// The empty stage intentionally has no preset movement, camera or soundtrack.
export const MainComp = () => <AbsoluteFill style={{backgroundColor: tokens.colors.background}}/>;
` : premium ? `import React from 'react';
import {useCurrentFrame} from 'remotion';
import {PremiumStage} from '${hasKit?'./kit/premium':'@open-mograph/engine'}';
import type {StoryboardDoc} from '${hasKit?'./kit/storyboard':'@open-mograph/engine/storyboard'}';
import board from '../storyboard.json';
export const MainComp = () => <PremiumStage frame={useCurrentFrame()} doc={board as StoryboardDoc}/>;
` : `import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {AE_EASE, AutoFitText, Layer3D, Stage3D, evalCameraRig3D, useWaitForFonts, validateStoryboard, type StoryboardDoc} from './kit';
import storyboard from '../storyboard.json';

// This placeholder reads the board. Replace the artwork and verify the
// selected family is bundled in index.ts before measuring any copy.
// A JSON import widens tuples (such as camera.zoomRange) to arrays.
const board = storyboard as unknown as StoryboardDoc;
const check = validateStoryboard(board);
if (!check.valid) throw Error(check.errors.join('\\n'));
const type = board.direction?.typography;
const [ink, field] = board.palette.core;
const specs = type ? [[type.style ?? 'normal', type.weight, '100px', JSON.stringify(type.family)].join(' ')]
  : type === null ? [] : undefined;
const sample = board.scenes.map(s => s.lyricOrHeadline).join(' ');

export const MainComp: React.FC = () => {
  const f = useCurrentFrame();
  const ready = useWaitForFonts(specs, {sample, strict: Boolean(type)});
  if (!ready) return <AbsoluteFill style={{backgroundColor: field}} />;
  const scene = board.scenes.find(s => f >= s.startFrame && f < s.startFrame + s.durationInFrames);
  const cam = evalCameraRig3D(f, [
    {s: 0, e: 120, dx: 90, dy: -24, zoomFactor: 1.08, ez: AE_EASE.aeFlowTail},
    {s: 95, e: 240, dx: -120, dy: 28, zoomFactor: 1.12, ez: AE_EASE.aeFlowMid},
    {s: 210, e: 360, dx: 30, dy: -4, zoomFactor: 0.92, ez: AE_EASE.aeFlowSmooth},
  ], {}, {autoBank: true});

  return (
    <Stage3D camera={cam} background={field}>
      {type !== null && scene?.lyricOrHeadline && (
        <Layer3D x={0} y={0} z={0}>
          <AutoFitText text={scene.lyricOrHeadline} color={ink}
            maxWidth={board.width * 0.68} maxFontSize={board.height * 0.09}
            measureLoadedFont={Boolean(type)} fontFamily={type ? JSON.stringify(type.family) : undefined}
            fontWeight={type?.weight} letterSpacingEm={type ? type.trackingEm ?? 0 : undefined}
            style={{fontStyle: type?.style}} />
        </Layer3D>
      )}
    </Stage3D>
  );
};
`);

  const briefCfg = TEMPLATE_BRIEF[template];
  const fps = 60; // brief lock: explicit fps, 60 final / draft half-scale full-fps
  const sceneFrames = visual?.sceneFrames ?? 180;
  const storyboardJson = {
    title: `${path.basename(abs)} (${template})`,
    fps,
    width,
    height,
    durationInFrames: visual ? briefCfg.scenes.length * sceneFrames : 360,
    styleId: TEMPLATE_STYLE_ID[template],
    maxStaticHoldSec: 0.6,
    palette: style
      ? {core: [style.tokens.colors.ink, style.tokens.colors.background], accent: style.tokens.colors.accent}
      : {core: ['#0A0A0C', '#F5F2EB', '#FFFFFF'], accent: '#FF3B1D'},
    // Phase 0 brief lock: everything downstream inherits these.
    brief: {
      canvas: {width, height, aspect: isVertical ? '9:16' : '16:9'},
      fps,
      motionBudget: briefCfg.motionBudget,
      register: briefCfg.register,
      loop: false,
      finishing: {grain: false, halation: false},
      audio: visual ? {mode: 'silent', sfx: 'none'} : {mode: 'music-as-master', sfx: 'anchored-accents-only'},
    },
    ...(visual && style ? {direction: {
      ...visual.direction,
      typography: style.tokens.type,
      visual: visual.direction.visual + ' Treatment: ' + style.summary + '.',
    }} : {}),
    // Reference registry: scenes cite ref ids; fill via the online pass.
    references: [
      {id: 'ref-01', kind: visual ? 'original' : 'ui', source: 'references/SOURCES.md', status: visual ? 'original-demo' : 'TODO-search-online'},
    ],
    scenes: briefCfg.scenes.map((s, i) => ({
      id: s.id,
      startFrame: i * sceneFrames,
      durationInFrames: sceneFrames,
      heroSurface: s.heroSurface,
      interactionMechanic: s.interactionMechanic,
      lyricOrHeadline: s.headline,
      ...(template === 'repo-launch'
        ? {readableFrames: [i * sceneFrames + 13, i * sceneFrames + (i === 2 ? 88 : sceneFrames)]}
        : {}),
      maxHoldFrames: 18,
      stagingMode: briefCfg.stagingMode,
      revealLevel: briefCfg.revealLevel,
      ...(visual ? {} : {camera: {subject: s.heroSurface, zoomRange: [1, 1.4], moveType: 'push-in'}}),
      easing: 'snap',
      fx: [],
      audioCues: [] as unknown[],
      refs: ['ref-01'],
      ...(i + 1 < briefCfg.scenes.length ? {bridgeOut: briefCfg.scenes[i + 1].interactionMechanic} : {}),
      // Omit holdBudget until a reading interval is planned in seconds.
      exceptions: {
        effectHits: 0, deadAirSec: 0,
        staticEnding: Boolean(visual && template !== 'poster-short' && i === briefCfg.scenes.length - 1 && !visual.readingHolds[i]),
        ...(visual && visual.readingHolds[i] > 0 ? {holdBudget: visual.readingHolds[i]} : {}),
      },
      ...(briefCfg.lyricish && !visual ? {wordCues: [] as unknown[]} : {}),
    })),
  };

  const sourcesMd = visual ? `# References

Reference ref-01. ${visual.subject}

${style?.description ? 'Requested style: ' + style.description + '\n' : ''}${style?.reference ? 'Style reference: ' + style.reference + '\n' : ''}Resolved style: ${style?.summary}
Edit references/tokens.json to restyle the composition. Keep storyboard.json in sync.

Use your own verified product states or licensed text and audio when adapting the demo. Keep the cue file and storyboard in sync. See the Open Mograph finished-video starter guide.
` : `# References — ${path.basename(abs)} (${template})

No reference, no scene: search online for every UI/screen/icon/image this
video depicts (official/app-store/design-system sources first), verify the
current version, and record it here before storyboard/code. Extracted tokens
go in \`tokens.json\` (machine-readable; import, never re-type from memory).
Storyboard scenes cite these ids in \`refs[]\`.

| id | kind | source URL | version/date checked | what was extracted | licence |
|----|------|------------|----------------------|--------------------|---------|
| ref-01 | ui | TODO-search-online | | | |

Notes: light+dark pair where the real UI has both; state coverage
(empty/loading/error); negative references (what to avoid) below.

## Negative references
- TODO
`;

  const tokensJson = {
    colors: {background: '#F5F2EB', ink: '#0A0A0C', surface: '#FFFFFF', accent: '#FF3B1D'},
    radii: {},
    type: {},
    spacing: {},
    motion: {overshoot: 0.04, settleMs: [220, 500], transitionMs: [200, 400], easing: 'snap'},
    finishing: {grain: false, halation: false},
    audio: {mode: 'music-as-master', sfx: 'anchored-accents-only', loudnessLufs: -14, truePeakDbtp: -1},
  };

  if (style) Object.assign(tokensJson, style.tokens, {audio: storyboardJson.brief.audio});

  const files = [
    'package.json',
    'storyboard.json',
    'references/SOURCES.md',
    'references/tokens.json',
    'src/index.ts',
    'src/Root.tsx',
    'src/MainComp.tsx',
    'src/kit/*',
  ];
  fs.mkdirSync(path.join(abs, 'references'), {recursive: true});
  if (portable) files.push('open-mograph.mjs');
  if (blank) {
    Object.assign(storyboardJson, {
      palette: {core: ['#FFFFFF', '#000000'], accent: '#555555'},
      brief: {canvas: {width, height}, fps},
      references: [],
      scenes: [{
        id: 'opening', startFrame: 0, durationInFrames: storyboardJson.durationInFrames,
        heroSurface: 'TODO subject', interactionMechanic: 'TODO viewer-visible change',
      }],
    });
    Object.assign(tokensJson, {
      colors: {background: '#FFFFFF', ink: '#000000', accent: '#555555'},
      motion: {}, finishing: {}, audio: {},
    });
  }
  if (premium) {
    const doc = premiumBoard(
      isVertical ? 'Velocity' : template === 'commercial' ? 'ProductPulse' : 'FluidInterface',
    );
    Object.assign(storyboardJson, {
      motion: doc.motion,
      palette: doc.palette,
      scenes: doc.scenes,
      durationInFrames: doc.durationInFrames,
    });
    Object.assign(storyboardJson.brief.audio, {mode: 'procedural-layer', sfx: 'tactile'});
    Object.assign(tokensJson, {
      audio: storyboardJson.brief.audio,
      colors: {ink: doc.palette.core[0], background: doc.palette.core[1], accent: doc.palette.accent},
    });
    fs.writeFileSync(path.join(srcDir, 'sfx-cues.json'), JSON.stringify(compileMotion(doc).cues, null, 2));
    files.push('src/sfx-cues.json');
  }
  const config = {
    compilerOptions: {
      target: 'ES2022',
      module: 'ESNext',
      moduleResolution: 'bundler',
      jsx: 'react-jsx',
      resolveJsonModule: true,
      esModuleInterop: true,
      strict: true,
      skipLibCheck: true,
      noEmit: true,
    },
    include: ['src/index.ts'],
  };
  fs.writeFileSync(path.join(abs, 'tsconfig.json'), JSON.stringify(config, null, 2));
  Object.assign(pkg, {
    devDependencies: {typescript: '^5.8.2', '@types/react': '^19', '@types/react-dom': '^19'},
  });
  files.push('tsconfig.json');
  fs.writeFileSync(path.join(abs, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8');
  fs.writeFileSync(path.join(srcDir, 'index.ts'), indexTs, 'utf8');
  fs.writeFileSync(path.join(srcDir, 'Root.tsx'), rootTsx, 'utf8');
  fs.writeFileSync(path.join(srcDir, 'MainComp.tsx'), mainTsx, 'utf8');
  fs.writeFileSync(path.join(abs, 'storyboard.json'), JSON.stringify(storyboardJson, null, 2), 'utf8');
  fs.writeFileSync(path.join(abs, 'references', 'SOURCES.md'), sourcesMd, 'utf8');
  fs.writeFileSync(
    path.join(abs, 'references', 'tokens.json'),
    JSON.stringify(tokensJson, null, 2),
    'utf8'
  );
  if (briefCfg.lyricish) {
    const wordCues = template === 'lyric-video'
      ? storyboardJson.scenes.flatMap(scene => scene.lyricOrHeadline.split(/\s+/).map((word, index) => ({
        word, timeSec: (scene.startFrame + 2 + index * 9) / fps,
      })))
      : [];
    const note = template === 'lyric-video'
      ? 'Original demonstration cues in seconds. Replace with measured vocal onsets when adding authorized audio.'
      : 'Manual word cues: one {word, timeSec} per vocal onset.';
    fs.writeFileSync(
      path.join(abs, 'word-cues.json'),
      JSON.stringify(
        {fps, note, wordCues},
        null,
        2
      ),
      'utf8'
    );
    files.push('word-cues.json');
  }

  return {
    dir: abs,
    template,
    ...(style && {style: style.summary}),
    files,
    estimate: estimateRenderCost({durationInFrames: storyboardJson.durationInFrames, width, height}),
  };
};
