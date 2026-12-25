#!/usr/bin/env node
import {exportAe} from './ae.js';
import {importAe, applyAe} from './ae-bridge.js';
import fs from 'node:fs';
import {inspectRenderer, RENDERER_IDS, type RendererId} from '@open-mograph/engine/renderer-contract';
import {compareQaFrames, qaFramePlan} from '@open-mograph/engine/frame-qa';
import {migrateCompositionJson, parseUniqueJson} from '@open-mograph/engine/composition-versioning';
import {COMPOSITION_VERSION, validateComposition} from '@open-mograph/engine/composition';
import {validateStoryboard, type StoryboardDoc} from '@open-mograph/engine/storyboard';
import {analyzeAudioBeats} from './audio.js';
import {buildAdapters} from './adapters.js';
import {keyFootage} from './key.js';
import {
  dissectVideo,
  exportGif,
  generateContactSheet,
  generateSfxFile, designSfx,
  muxAudio,
  renderPreflightStills,
  renderVideoSmart,
  scaffoldProject,
  type ScaffoldTemplate,
} from './media.js';
import {formatQaReport, runQaAudit} from './qa.js';

const args = process.argv.slice(2);
const cmd = args[0];

const getFlag = (name: string, def?: string): string | undefined => {
  const eq = args.find((a) => a.startsWith(`--${name}=`));
  if (eq) return eq.slice(name.length + 3);
  const idx = args.indexOf(`--${name}`);
  if (idx >= 0 && args[idx + 1] && !args[idx + 1].startsWith('--')) return args[idx + 1];
  return def;
};

const hasFlag = (name: string): boolean => args.includes(`--${name}`);
const positionals = (): string[] => {
  const out: string[] = [];
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      if (!a.includes('=') && args[i + 1] && !args[i + 1].startsWith('--') && !['master-sfx', 'strict', 'json', 'draft', 'resume', 'check', 'loop', 'no-loudness', 'require-direction'].includes(a.slice(2))) {
        i++;
      }
      continue;
    }
    out.push(a);
  }
  return out;
};

const usage = (): void => {
  console.log(`open-mograph CLI v2.0.0

Commands:
  init <dir> [--template blank|premium-morph|commercial|os-macro|shorts|poster-short|dataviz|repo-launch|lyric-video]
    [--style "description"] [--style-ref tokens.json|image.png|image.jpg] for the four video starters
    Choose studio, editorial, signal or terminal. Try "quiet magazine, fixed camera".
    Use blank to author from a brief. Omitting --template opens the commercial example.
  validate-composition <composition.json> [--json]
  migrate-composition <composition.json> [--to 1] [--out <new.json>]
  qa-frame-plan <durationInFrames> <sampleCount>
  compare-qa-frames <reference.json> <candidate.json> <tolerances.json>
  inspect-renderer <composition.json> <ae|aep|remotion|three|canvas> [--strict]
  validate-storyboard <storyboard.json> [--require-direction] [--compare-with previous.json] [--json]
  export-ae <storyboard.json> --out <project.jsx>
  import-ae --out <inspect.jsx>
  apply-ae <snapshot.json> --out <edit.jsx>
  key <movie|image|PNG-dir> <new-dir> --screen RRGGBB [--fps RATE for PNG-dir]
      [--clean plate.png] [--inside mask.png] [--outside mask.png]
      [--black 0] [--white 1] [--balance 1] [--despill 1]
  audio <in> <out.mp3> <beat-sync.json> [--fps 60] [--word-cues word-cues.json]
  design-sfx <storyboard.json> --out <cues.json>
  sfx <cues.json> <out.wav> [--fps 60] [--duration SEC] [--mix-music track.mp3 --out-mixed out.m4a]
  preflight <entry> <compId> <storyboard.json> [--out-dir out/preflight] [--cwd DIR]
  render <entry> <compId> <out.mp4> [--cwd DIR] [--gl auto|vulkan|angle|swangle] [--chunks auto|N] [--frames N] [--draft half-scale FULL-fps] [--resume] [--audio track.mp3] [--sfx cues.json] [--master-sfx]
  qa <video.mp4> [--fps 15] [--center 0.5] [--max-static-run 6] [--beat-sync beat-sync.json] [--storyboard storyboard.json] [--profile continuous|burst-hold] [--word-cues word-cues.json] [--loop] [--no-loudness] [--min-score 80] [--strict] [--json]
  benchmark <video.mp4> [...] (alias for qa with 0-100 score breakdown)
  sheet <video.mp4> <out.png> [--fps 2] [--cols 8] [--rows 6]
  mux <video.mp4> <audio> <out.mp4>
  gif <video.mp4> <out.gif> [--width 800] [--fps 24] [--max-mb 8]
  dissect <ref.mp4> <out_dir> [--fps 60]
  build-adapters [--check]`);
};

try {
  const pos = positionals();
  if (!cmd || cmd === '--help' || cmd === '-h') {
    usage();
    process.exit(0);
  }

  if (cmd === 'init') {
    const dir = pos[0] ?? 'my-mograph-video';
    const tpl = (getFlag('template', 'commercial') ?? 'commercial') as ScaffoldTemplate;
    const style = getFlag('style');
    const styleRef = getFlag('style-ref');
    for (const [name, value] of [['style', style], ['style-ref', styleRef]] as const) {
      if ((hasFlag(name) || value !== undefined) && !value?.trim()) throw Error('Missing --' + name + ' value');
    }
    const res = scaffoldProject(dir, tpl, undefined, {style, styleRef});
    if (res.style) console.log('Style: ' + res.style);
    console.log(`Scaffolded ${res.template} project at ${res.dir}`);
    console.log(`Files: ${res.files.join(', ')}`);
    console.log(
      `Final render estimate: ${res.estimate.frames} frames @${res.estimate.width}x${res.estimate.height} ≈ ${res.estimate.estMinutes} min (${res.estimate.basis}); draft is half-scale full-fps.`
    );
  } else if (cmd === 'validate-composition') {
    if (!pos[0]) throw new Error('Usage: open-mograph validate-composition <composition.json>');
    const res = validateComposition(JSON.parse(fs.readFileSync(pos[0], 'utf8')));
    if (hasFlag('json')) console.log(JSON.stringify(res, null, 2));
    else {
      console.log(`Composition [${res.valid ? 'VALID' : 'INVALID'}]`);
      for (const e of res.errors) console.error(`  ERROR: ${e}`);
    }
    if (!res.valid) process.exit(1);
  } else if (cmd === 'migrate-composition') {
    // Strict syntax: the output is never opened until the source validates.
    if (!pos[0] || pos.length !== 1) throw Error('Usage: migrate-composition <composition.json> [--to 1] [--out <new.json>]');
    const seen = new Set<string>();
    for (let i = 1; i < args.length; i++) {
      if (!args[i].startsWith('--')) continue;
      const [key, inline] = args[i].split(/=(.*)/s);
      if (!['--to', '--out'].includes(key) || seen.has(key))
        throw Error('Unknown or duplicate option: ' + key);
      seen.add(key);
      const value = inline ?? args[++i];
      if (!value || value.startsWith('--')) throw Error('Missing value for ' + key);
    }
    const to = getFlag('to', String(COMPOSITION_VERSION))!;
    if (!/^[1-9][0-9]*$/.test(to) || !Number.isSafeInteger(Number(to))) throw Error('Invalid target version');
    const result = migrateCompositionJson(new TextDecoder('utf-8', {fatal: true}).decode(fs.readFileSync(pos[0])), Number(to));
    if (!result.valid) throw Error(result.errors.join('\n'));
    const out = getFlag('out');
    if (out) {
      fs.writeFileSync(out, result.canonicalJson, {encoding: 'utf8', flag: 'wx'});
      if (!fs.readFileSync(out).equals(Buffer.from(result.canonicalJson, 'utf8'))) throw Error('Canonical output read-back mismatch');
    } else process.stdout.write(result.canonicalJson);
  } else if (cmd === 'qa-frame-plan') {
    if (args.length !== 3 || pos.length !== 2 || !pos.every(v => /^[1-9][0-9]*$/.test(v)))
      throw Error('Usage: qa-frame-plan <durationInFrames> <sampleCount>');
    console.log(JSON.stringify(qaFramePlan(Number(pos[0]), Number(pos[1]))));
  } else if (cmd === 'compare-qa-frames') {
    if (args.length !== 4 || pos.length !== 3) throw Error('Usage: compare-qa-frames <reference.json> <candidate.json> <tolerances.json>');
    const [reference,candidate,tolerances] = pos.map(file => parseUniqueJson(new TextDecoder('utf-8', {fatal: true}).decode(fs.readFileSync(file))));
    const report = compareQaFrames(reference,candidate,tolerances);
    console.log(JSON.stringify(report,null,2));
    if (!report.passed) process.exit(1);
  } else if (cmd === 'inspect-renderer') {
    if (!pos[0] || !RENDERER_IDS.includes(pos[1] as RendererId))
      throw Error('Usage: open-mograph inspect-renderer <composition.json> <ae|aep|remotion|three|canvas>');
    const report = inspectRenderer(JSON.parse(fs.readFileSync(pos[0], 'utf8')), pos[1] as RendererId);
    console.log(JSON.stringify(report, null, 2));
    if (!report.valid || (hasFlag('strict') && report.diagnostics.length)) process.exit(1);
  } else if (cmd === 'validate-storyboard') {
    if (!pos[0]) throw new Error('Usage: open-mograph validate-storyboard <storyboard.json>');
    const doc = JSON.parse(fs.readFileSync(pos[0], 'utf8')) as StoryboardDoc;
    const compare = getFlag('compare-with');
    if (hasFlag('compare-with') && !compare) throw Error('Pass a previous storyboard after --compare-with.');
    const res = validateStoryboard(doc, {
      requireDirection: hasFlag('require-direction'),
      compareWith: compare ? JSON.parse(fs.readFileSync(compare, 'utf8')) : undefined,
    });
    if (hasFlag('json')) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`Storyboard [${res.valid ? 'VALID' : 'INVALID'}]`);
      for (const e of res.errors) console.error(`  ERROR: ${e}`);
      for (const w of res.warnings) console.warn(`  WARN : ${w}`);
    }
    if (!res.valid) process.exit(1);
  } else if (cmd === 'export-ae') {
    const out = getFlag('out');
    if (!pos[0] || !out) throw Error('Usage: export-ae storyboard.json --out project.jsx');
    console.log(exportAe(pos[0], out));
  } else if (cmd === 'import-ae') {
    const out = getFlag('out');
    if (!out || pos.length) throw Error('Usage: import-ae --out inspect.jsx');
    console.log(importAe(out));
  } else if (cmd === 'apply-ae') {
    const out = getFlag('out');
    if (pos.length !== 1 || !out) throw Error('Usage: apply-ae snapshot.json --out edit.jsx');
    console.log(applyAe(pos[0], out));
  } else if (cmd === 'key') {
    const keys = ['screen','fps','clean','inside','outside','black','white','balance','despill'];
    for (const arg of args.slice(1).filter(a => a.startsWith('--'))) {
      const name = arg.slice(2).split('=')[0];
      if (!keys.includes(name) || !getFlag(name)) throw new Error('Unknown or incomplete option: ' + arg);
    }
    const hex = getFlag('screen', '')!.replace(/^#/, '');
    if (pos.length !== 2 || !/^[0-9a-f]{6}$/i.test(hex)) {
      throw new Error('Usage: open-mograph key <local source> <new directory> --screen RRGGBB [--clean empty.png]');
    }
    const r = await keyFootage(pos[0], pos[1], {
      screen: Buffer.from(hex, 'hex'), fps: getFlag('fps'), clean: getFlag('clean'),
      inside: getFlag('inside'), outside: getFlag('outside'),
      black: Number(getFlag('black', '0')), white: Number(getFlag('white', '1')),
      balance: Number(getFlag('balance', '1')), despill: Number(getFlag('despill', '1')),
    });
    if (r.cadence === 'nonuniform' || r.cadence === 'unknown') {
      console.warn('No fixed import rate confirmed. Conform the source or retime with sourceTimesSec from key.json.');
    }
    if (r.source.color_transfer && r.source.color_transfer !== 'iec61966-2-1') {
      console.warn('The key expects sRGB bytes. Verify the input transfer function: ' + r.source.color_transfer);
    }
    if (r.source.side_data_list?.some(side => side.rotation)) {
      console.warn('Stored pixel orientation retained. Check rotation in key.json before import.');
    }
    console.log(`Exported ${r.frames} frames (${r.width}x${r.height}) to ${pos[1]}. See key.json for source timing.`);
  } else if (cmd === 'audio') {
    if (pos.length < 3) throw new Error('Usage: open-mograph audio <in> <out.mp3> <out.json> [--fps 60]');
    const fps = Number(getFlag('fps', '60'));
    const r = analyzeAudioBeats(pos[0], pos[1], pos[2], fps, {wordCuesPath: getFlag('word-cues')});
    console.log(
      `Saved beat-sync JSON: ${pos[2]} (BPM=${r.bpm}, confidence=${r.bpmConfidence}, beatPhase=${r.beatPhaseFrames}f, onsets=${r.onsetFrames.length}, strong=${r.strongBeatFrames.length}, wordCues=${r.wordCues.length})`
    );
  } else if(cmd==='design-sfx'){
    if(!pos[0]||!getFlag('out'))throw Error('Usage: design-sfx storyboard.json --out cues.json');
    console.log(designSfx(pos[0],getFlag('out')!));
  } else if (cmd === 'sfx') {
    if (pos.length < 2) throw new Error('Usage: open-mograph sfx <cues.json> <out.wav> [--duration SEC] [--mix-music track.mp3 --out-mixed out.m4a]');
    const r = generateSfxFile(pos[0], pos[1], {
      fps:Number(getFlag('fps','60')),
      durationSec: getFlag('duration') ? Number(getFlag('duration')) : undefined,
      mixMusicPath: getFlag('mix-music'),
      outMixedPath: getFlag('out-mixed'),
    });
    console.log(`Generated ${r.cuesCount} SFX cues -> ${r.wavPath} (${r.bytes} bytes)${r.mixedPath ? ` + mixed -> ${r.mixedPath}` : ''}`);
  } else if (cmd === 'preflight') {
    if (pos.length < 3) throw new Error('Usage: open-mograph preflight <entry> <compId> <storyboard.json> [--out-dir out/preflight]');
    const r = renderPreflightStills(pos[0], pos[1], pos[2], getFlag('out-dir', 'out/preflight')!, getFlag('cwd'));
    console.log(`Rendered ${r.stills.length} preflight stills -> grid: ${r.gridPath}`);
    console.log(
      `Final render estimate: ${r.estimate.frames} frames ≈ ${r.estimate.estMinutes} min (${r.estimate.basis}; still timing includes startup, so this is a ceiling).`
    );
  } else if (cmd === 'render') {
    if (pos.length < 3) throw new Error('Usage: open-mograph render <entry> <compId> <out.mp4>');
    const chunksArg = getFlag('chunks', 'auto')!;
    const r = renderVideoSmart(pos[0], pos[1], pos[2], {
      cwd: getFlag('cwd'),
      gl: (getFlag('gl', 'auto') as 'auto' | 'vulkan' | 'angle' | 'swangle'),
      chunks: chunksArg === 'auto' ? 'auto' : Number(chunksArg),
      chunkSize: Number(getFlag('chunk-size', '360')),
      draft: hasFlag('draft'),
      resume: hasFlag('resume'),
      concurrency: getFlag('concurrency') ? Number(getFlag('concurrency')) : undefined,
      totalFrames: getFlag('frames') ? Number(getFlag('frames')) : undefined,
      audioPath: getFlag('audio'),
      sfxCuesPath: getFlag('sfx'),
      masterSfx: hasFlag('master-sfx'),
    });
    console.log(`Rendered ${r.outMp4} (gl=${r.gl}, chunks=${r.chunks}, frames=${r.durationInFrames})`);
  } else if (cmd === 'qa' || cmd === 'benchmark') {
    if (!pos[0]) throw new Error(`Usage: open-mograph ${cmd} <video.mp4>`);
    const centerRatio = Number(getFlag('center', '0.5'));
    const profileArg = getFlag('profile');
    if (profileArg && profileArg !== 'continuous' && profileArg !== 'burst-hold') {
      throw new Error(`Invalid --profile ${profileArg}. Expected continuous or burst-hold.`);
    }
    const report = runQaAudit(pos[0], {
      sampleFps: Number(getFlag('fps', '15')),
      centerRatio,
      thresh: Number(getFlag('thresh', '0.15')),
      maxStaticRun: Number(getFlag('max-static-run', '6')),
      beatSyncPath: getFlag('beat-sync'),
      storyboardPath: getFlag('storyboard'),
      profile: profileArg as 'continuous' | 'burst-hold' | undefined,
      wordCuesPath: getFlag('word-cues'),
      loop: hasFlag('loop') ? true : undefined,
      loudnessCheck: !hasFlag('no-loudness'),
      minScore: Number(getFlag('min-score', '80')),
    });
    if (hasFlag('json')) console.log(JSON.stringify(report, null, 2));
    else console.log(formatQaReport(report, centerRatio));
    if (hasFlag('strict') && report.status !== 'PASS') process.exit(1);
  } else if (cmd === 'sheet') {
    if (pos.length < 2) throw new Error('Usage: open-mograph sheet <video.mp4> <out.png>');
    generateContactSheet(pos[0], pos[1], {
      fps: Number(getFlag('fps', '2')),
      cols: Number(getFlag('cols', '8')),
      rows: Number(getFlag('rows', '6')),
    });
    console.log(`Saved contact sheet: ${pos[1]}`);
  } else if (cmd === 'mux') {
    if (pos.length < 3) throw new Error('Usage: open-mograph mux <video.mp4> <audio> <out.mp4>');
    muxAudio(pos[0], pos[1], pos[2]);
    console.log(`Muxed ${pos[0]} + ${pos[1]} -> ${pos[2]}`);
  } else if (cmd === 'gif') {
    if (pos.length < 2) throw new Error('Usage: open-mograph gif <video.mp4> <out.gif>');
    const r = exportGif(pos[0], pos[1], {
      width: Number(getFlag('width', '800')),
      fps: Number(getFlag('fps', '24')),
      maxMb: Number(getFlag('max-mb', '8')),
    });
    console.log(`Saved GIF: ${pos[1]} (${r.width}px @ ${r.fps}fps, ${r.sizeMb} MB)`);
  } else if (cmd === 'dissect') {
    if (pos.length < 2) throw new Error('Usage: open-mograph dissect <ref.mp4> <out_dir>');
    const r = dissectVideo(pos[0], pos[1], Number(getFlag('fps', '60')));
    console.log(JSON.stringify(r, null, 2));
  } else if (cmd === 'build-adapters') {
    const check = hasFlag('check');
    const r = buildAdapters({check});
    if (check) {
      if (r.drifted.length > 0) {
        console.error(`Adapter drift detected:\n${r.drifted.map((d) => `  - ${d}`).join('\n')}`);
        process.exit(1);
      }
      console.log(`sync:check PASS (lite=${r.liteChars} chars <= 7500, .skill=${r.skillBytes} bytes, 0 drift)`);
    } else {
      console.log(`Synced adapters (written=${r.written.length}, lite=${r.liteChars} chars <= 7500, .skill=${r.skillBytes} bytes)`);
    }
  } else {
    throw new Error(`Unknown command: ${cmd}`);
  }
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
