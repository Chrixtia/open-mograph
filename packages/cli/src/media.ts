import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  encodeWav16Stereo,
  synthesizeSfxBuffer,
  type SfxCue,
} from '@open-mograph/engine/sfx';
import type {StoryboardDoc} from '@open-mograph/engine/storyboard';
import {analyzeAudioBeats} from './audio.js';
import {runQaAudit} from './qa.js';

export type SfxCliResult = {
  wavPath: string;
  mixedPath?: string;
  cuesCount: number;
  durationSec: number;
  bytes: number;
};

export const generateSfxFile = (
  cuesPath: string,
  outWavPath: string,
  opts: {durationSec?: number; mixMusicPath?: string; outMixedPath?: string} = {}
): SfxCliResult => {
  const cues = JSON.parse(fs.readFileSync(cuesPath, 'utf8')) as SfxCue[];
  const maxCueEnd = cues.reduce(
    (m, c) => Math.max(m, c.timeSec + (c.durationSec ?? 0.6)),
    1
  );
  const durationSec = Math.max(opts.durationSec ?? maxCueEnd + 0.25, 0.5);
  const stereo = synthesizeSfxBuffer(cues, durationSec, 48000);
  const wav = encodeWav16Stereo(stereo, 48000);

  fs.mkdirSync(path.dirname(path.resolve(outWavPath)), {recursive: true});
  fs.writeFileSync(outWavPath, wav);

  let mixedPath: string | undefined;
  if (opts.mixMusicPath) {
    mixedPath =
      opts.outMixedPath ??
      outWavPath.replace(/\.wav$/i, '-mixed.m4a');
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
        '[0:a]volume=0.86[m];[1:a]volume=0.95[s];[m][s]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.96[out]',
        '-map',
        '[out]',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        mixedPath,
      ],
      {stdio: 'pipe'}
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

export const muxAudio = (videoIn: string, audioIn: string, outMp4: string): void => {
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
  cwd = process.cwd()
): {durationInFrames: number; fps: number} => {
  const res = spawnSync(
    'npx',
    ['remotion', 'compositions', entry, '--quiet'],
    {cwd, encoding: 'utf8', maxBuffer: 1024 * 1024 * 16}
  );
  const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
  for (const line of out.split(/\r?\n/)) {
    if (line.includes(compId)) {
      const m = line.match(/(\d+)\s*fps.*?(\d+)\s*frames|(\d+)\s+(\d+)\s+(\d+)x(\d+)/);
      if (m) {
        const nums = line.match(/\b\d+\b/g)?.map(Number) ?? [];
        const fps = nums.find((n) => n === 24 || n === 30 || n === 60) ?? 60;
        const frames = nums.find((n) => n >= 30 && n !== fps && n !== 1080 && n !== 1280 && n !== 1920 && n !== 720) ?? 300;
        return {durationInFrames: frames, fps};
      }
    }
  }
  return {durationInFrames: 300, fps: 60};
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
};

/**
 * Smart Remotion video renderer supporting:
 * - `--gl=auto` GPU vs CPU SwANGLE detection
 * - `--chunks=auto` frame chunking with `--resume` crash recovery
 * - `--draft` fast 0.5x proxy iteration
 * - Optional automatic procedural WAV SFX synthesis + FFmpeg muxing
 */
export const renderVideoSmart = (
  entry: string,
  compId: string,
  outMp4: string,
  opts: SmartRenderOptions = {}
): {outMp4: string; gl: string; chunks: number; durationInFrames: number} => {
  const cwd = path.resolve(opts.cwd ?? process.cwd());
  const absOut = path.resolve(cwd, outMp4);
  fs.mkdirSync(path.dirname(absOut), {recursive: true});

  const gl = opts.gl && opts.gl !== 'auto' ? opts.gl : detectBestGlBackend();
  const concurrency = Math.max(
    1,
    Math.min(4, opts.concurrency ?? Math.min(2, os.cpus().length))
  );
  const probed = opts.totalFrames
    ? {durationInFrames: opts.totalFrames, fps: 60}
    : probeCompositionDuration(entry, compId, cwd);
  const totalFrames = probed.durationInFrames;
  const chunkSize = opts.chunkSize ?? 360;

  let chunkCount = 1;
  if (opts.chunks === 'auto') {
    chunkCount = totalFrames > chunkSize ? Math.ceil(totalFrames / chunkSize) : 1;
  } else if (typeof opts.chunks === 'number' && opts.chunks > 1) {
    chunkCount = opts.chunks;
  }

  const rawSilentMp4 = absOut.replace(/\.mp4$/i, '.silent.mp4');
  const tmpDir = path.join(path.dirname(absOut), `.om-chunks-${compId}`);
  const commonFlags = [
    `--concurrency=${concurrency}`,
    `--gl=${gl}`,
    '--codec=h264',
    ...(opts.draft ? ['--scale=0.5', '--every-nth-frame=2'] : []),
  ];

  if (chunkCount <= 1) {
    const r = spawnSync(
      'npx',
      ['remotion', 'render', entry, compId, rawSilentMp4, ...commonFlags],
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
  if (opts.audioPath || opts.sfxCuesPath) {
    const absAudio = opts.audioPath ? path.resolve(cwd, opts.audioPath) : undefined;
    const absSfxCues = opts.sfxCuesPath ? path.resolve(cwd, opts.sfxCuesPath) : undefined;
    const sfxWav = absOut.replace(/\.mp4$/i, '.sfx.wav');
    const mixedAudio = absOut.replace(/\.mp4$/i, '.mixed.m4a');

    if (absSfxCues && absAudio) {
      generateSfxFile(absSfxCues, sfxWav, {
        durationSec: totalFrames / Math.max(1, probed.fps),
        mixMusicPath: absAudio,
        outMixedPath: mixedAudio,
      });
      muxAudio(rawSilentMp4, mixedAudio, absOut);
      fs.rmSync(sfxWav, {force: true});
      fs.rmSync(mixedAudio, {force: true});
      fs.rmSync(rawSilentMp4, {force: true});
    } else if (absSfxCues) {
      generateSfxFile(absSfxCues, sfxWav, {
        durationSec: totalFrames / Math.max(1, probed.fps),
      });
      muxAudio(rawSilentMp4, sfxWav, absOut);
      fs.rmSync(sfxWav, {force: true});
      fs.rmSync(rawSilentMp4, {force: true});
    } else if (absAudio) {
      muxAudio(rawSilentMp4, absAudio, absOut);
      fs.rmSync(rawSilentMp4, {force: true});
    }
  } else {
    fs.renameSync(rawSilentMp4, absOut);
  }

  return {outMp4: absOut, gl, chunks: chunkCount, durationInFrames: totalFrames};
};

export const renderPreflightStills = (
  entry: string,
  compId: string,
  storyboardPath: string,
  outDir: string,
  cwd = process.cwd()
): {stills: string[]; gridPath: string} => {
  const sb = JSON.parse(fs.readFileSync(path.resolve(cwd, storyboardPath), 'utf8')) as StoryboardDoc;
  const absOut = path.resolve(cwd, outDir);
  fs.mkdirSync(absOut, {recursive: true});
  const gl = detectBestGlBackend();
  const stills: string[] = [];

  for (const s of sb.scenes) {
    const earlyF = Math.min(sb.durationInFrames - 1, s.startFrame + Math.min(28, Math.floor(s.durationInFrames * 0.2)));
    const lateF = Math.min(
      sb.durationInFrames - 1,
      Math.max(earlyF + 4, s.startFrame + s.durationInFrames - Math.min(36, Math.floor(s.durationInFrames * 0.25)))
    );

    for (const [tag, frame] of [['early', earlyF], ['late', lateF]] as const) {
      const p = path.join(absOut, `${s.id}_${tag}_f${frame}.png`);
      const r = spawnSync(
        'npx',
        ['remotion', 'still', entry, compId, p, `--frame=${frame}`, `--gl=${gl}`],
        {cwd, stdio: 'pipe'}
      );
      if (r.status === 0 && fs.existsSync(p)) {
        stills.push(p);
      }
    }
  }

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
  return {stills, gridPath};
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

export type ScaffoldTemplate = 'commercial' | 'os-macro' | 'shorts' | 'dataviz' | 'repo-launch';

export const scaffoldProject = (
  targetDir: string,
  template: ScaffoldTemplate = 'commercial',
  repoRoot = path.resolve(import.meta.dirname, '../../..')
): {dir: string; template: ScaffoldTemplate; files: string[]} => {
  const abs = path.resolve(targetDir);
  const srcDir = path.join(abs, 'src');
  const kitDst = path.join(srcDir, 'kit');
  fs.mkdirSync(kitDst, {recursive: true});

  const kitSrc = path.join(repoRoot, 'skills', 'open-mograph', 'scripts', 'kit');
  if (fs.existsSync(kitSrc)) {
    fs.cpSync(kitSrc, kitDst, {recursive: true});
  }

  const isVertical = template === 'shorts';
  const isSquare = template === 'os-macro';
  const width = isVertical ? 1080 : isSquare ? 1080 : 1280;
  const height = isVertical ? 1920 : isSquare ? 1080 : 720;

  const pkg = {
    name: path.basename(abs),
    version: '1.0.0',
    private: true,
    scripts: {
      studio: 'npx remotion studio src/index.ts',
      typecheck: 'npx tsc --noEmit',
      render: 'open-mograph render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=auto',
      qa: 'open-mograph qa out/final.mp4 --strict',
    },
    dependencies: {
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

  const indexTs = `import '@fontsource-variable/roboto-flex/full.css';
import '@fontsource-variable/inter/index.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import {registerRoot} from 'remotion';
import {RemotionRoot} from './Root';

registerRoot(RemotionRoot);
`;

  const rootTsx = `import React from 'react';
import {Composition} from 'remotion';
import {MainComp} from './MainComp';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="MainComp"
    component={MainComp}
    durationInFrames={360}
    fps={60}
    width={${width}}
    height={${height}}
  />
);
`;

  const mainTsx = `import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {AE_EASE, EditorialHeadline, FilmGrain, Layer3D, Stage3D, evalCameraRig3D, useWaitForFonts} from './kit';

export const MainComp: React.FC = () => {
  const f = useCurrentFrame();
  const ready = useWaitForFonts();
  if (!ready) return <AbsoluteFill style={{backgroundColor: '#F5F2EB'}} />;

  const cam = evalCameraRig3D(f, [
    {s: 0, e: 120, dx: 90, dy: -24, zoomFactor: 1.08, ez: AE_EASE.aeFlowTail},
    {s: 95, e: 240, dx: -120, dy: 28, zoomFactor: 1.12, ez: AE_EASE.aeFlowMid},
    {s: 210, e: 360, dx: 30, dy: -4, zoomFactor: 0.92, ez: AE_EASE.aeFlowSmooth},
  ], {}, {autoBank: true});

  return (
    <Stage3D camera={cam} background="#F5F2EB">
      <Layer3D x={0} y={0} z={0}>
        <EditorialHeadline
          f={f}
          canvasWidth={${width - 120}}
          fontSize={${isVertical ? 64 : 82}}
          tokens={[
            {text: 'Built with', variant: 'grotesque', wght: 800},
            {text: 'open-mograph.', variant: 'serifItalic', color: '#FF3B1D', scale: 1.18},
          ]}
        />
      </Layer3D>
      <FilmGrain opacity={0.03} frame={f} />
    </Stage3D>
  );
};
`;

  const storyboardJson = {
    title: `${path.basename(abs)} (${template})`,
    fps: 60,
    width,
    height,
    durationInFrames: 360,
    styleId: template === 'dataviz' ? '05-data-viz-vox-maps' : template === 'shorts' ? '07-vertical-shorts-reels' : template === 'repo-launch' ? '06-saas-repo-launch' : '02-kinetic-type-lyric',
    maxStaticHoldSec: 0.6,
    palette: {core: ['#F5F2EB', '#0A0A0C', '#FFFFFF'], accent: '#FF3B1D'},
    scenes: [
      {
        id: 'act1-hook',
        startFrame: 0,
        durationInFrames: 180,
        heroSurface: 'editorial-scale-slam-headline',
        interactionMechanic: 'exponential scale-back + auto-banking whip',
        lyricOrHeadline: 'Built with open-mograph.',
        maxHoldFrames: 18,
      },
      {
        id: 'act2-resolve',
        startFrame: 180,
        durationInFrames: 180,
        heroSurface: 'final-logo-portal',
        interactionMechanic: 'locked optical zoom + portal closure',
        maxHoldFrames: 18,
      },
    ],
  };

  fs.writeFileSync(path.join(abs, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8');
  fs.writeFileSync(path.join(srcDir, 'index.ts'), indexTs, 'utf8');
  fs.writeFileSync(path.join(srcDir, 'Root.tsx'), rootTsx, 'utf8');
  fs.writeFileSync(path.join(srcDir, 'MainComp.tsx'), mainTsx, 'utf8');
  fs.writeFileSync(path.join(abs, 'storyboard.json'), JSON.stringify(storyboardJson, null, 2), 'utf8');

  return {
    dir: abs,
    template,
    files: ['package.json', 'storyboard.json', 'src/index.ts', 'src/Root.tsx', 'src/MainComp.tsx', 'src/kit/*'],
  };
};
