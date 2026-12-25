import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {validateStoryboard} from '@open-mograph/engine/storyboard';
import {createDeterministicZip} from '../src/adapters.js';
import {estimateBeatPhaseConfidence, validateWordCues} from '../src/audio.js';
import {
  TEMPLATE_STYLE_ID,
  draftRenderFlags,
  estimateRenderCost,
  generateSfxFile,
  preflightFramePlan,
  resolveDraftDimensions,
  scaffoldProject,
} from '../src/media.js';
import {
  applyMotionBudgetExceptions,
  checkReadability,
  computeLoopSeamDiff,
  computeMotionStatsFromDiffs,
  computeQaScore,
  computeSampleDimensions,
  computeSyncOffset,
  evaluateLoudness,
  frameContrast,
  runQaAudit,
  formatQaReport,
  extractStoryboardExceptions,
  parseLoudnormJson,
  resolveQaProfile,
  type DeadStopRun,
} from '../src/qa.js';

const cliBin = path.resolve(import.meta.dirname, '../dist/cli.js');

test('CLI validate-composition returns structured success and nonzero exit on invalid files', () => {
  const fixture = path.resolve(import.meta.dirname, '../../../skills/open-mograph/references/composition-example.json');
  const ok = spawnSync('node', [cliBin, 'validate-composition', fixture, '--json'], {encoding:'utf8'});
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(ok.stdout).valid, true);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-composition-'));
  try {
    const file = path.join(tmp, 'bad.json');
    fs.writeFileSync(file, JSON.stringify({...JSON.parse(fs.readFileSync(fixture,'utf8')),rootCompositionId:'missing'}));
    const bad = spawnSync('node', [cliBin, 'validate-composition', file, '--json'], {encoding:'utf8'});
    assert.equal(bad.status, 1, bad.stderr);
    assert.match(JSON.parse(bad.stdout).errors[0], /missing composition/);
    const timed = JSON.parse(fs.readFileSync(fixture,'utf8'));
    Object.assign(timed.compositions[0],{fps:30000/1001,timebase:{numerator:30000,denominator:1001},pixelAspectRatio:4/3});
    fs.writeFileSync(file,JSON.stringify(timed));
    const validClock=spawnSync('node',[cliBin,'validate-composition',file,'--json'],{encoding:'utf8'});
    assert.equal(validClock.status,0,validClock.stderr);
    timed.compositions[0].fps=29.97;
    fs.writeFileSync(file,JSON.stringify(timed));
    const badClock=spawnSync('node',[cliBin,'validate-composition',file,'--json'],{encoding:'utf8'});
    assert.equal(badClock.status,1,badClock.stderr);
    assert.match(JSON.parse(badClock.stdout).errors.join(' '),/timebase/);
  } finally {fs.rmSync(tmp, {recursive:true, force:true});}
});

test('CLI migrate-composition produces a validated separate copy; rejects overwrite, invalid version or ambiguous JSON', () => {
  const fixture = path.resolve(import.meta.dirname, '../../../skills/open-mograph/references/composition-example.json');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-migration-'));
  try {
    const source = path.join(tmp,'source.json');
    const original = fs.readFileSync(fixture,'utf8');
    fs.writeFileSync(source,original);
    for(const [i,binary] of [cliBin,path.resolve(import.meta.dirname,'../dist/open-mograph.mjs')].entries()){
      const out = path.join(tmp,'copy-'+i+'.json');
      const run = (...args:string[]) => spawnSync('node',[binary,'migrate-composition',source,...args],{encoding:'utf8'});
      const good = run('--to','1','--out',out);
      assert.equal(good.status,0,good.stderr);
      const bytes = fs.readFileSync(out,'utf8');
      assert.deepEqual(JSON.parse(bytes),JSON.parse(original));
      assert.equal(run().stdout,bytes);
      assert.notEqual(run('--out',out).status,0);
      assert.notEqual(run('--out',source).status,0);
      const existing = path.join(tmp,'existing-'+i+'.json');
      fs.linkSync(source,existing);
      assert.notEqual(run('--out',existing).status,0);
      for (const flags of [['--to','2'],['--to','0'],['--to'],['--typo','1'],['--to','1','--to','1']]){
        assert.notEqual(run(...flags).status,0);
      }
      const rejected = path.join(tmp,'invalid-'+i+'.json');
      fs.writeFileSync(source,original.replace('"version": 1','"version": 1, "version": 1'));
      assert.notEqual(run('--out',rejected).status,0);
      assert.equal(fs.existsSync(rejected),false);
      fs.writeFileSync(source,original);
      assert.equal(fs.readFileSync(out,'utf8'),bytes);
      assert.equal(fs.readFileSync(source,'utf8'),original);
    }
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
});

test('CLI frame QA plans deterministic samples and rejects mismatches instead of overwriting references', () => {
  const base=path.resolve(import.meta.dirname,'../../../skills/open-mograph/references');
  const reference=path.join(base,'qa-golden.json'), tolerances=path.join(base,'qa-tolerances.json');
  const original=fs.readFileSync(reference,'utf8');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'om-frame-qa-cli-'));
  try {
    for(const binary of [cliBin,path.resolve(import.meta.dirname,'../dist/open-mograph.mjs')]){
      const run=(...args:string[])=>spawnSync('node',[binary,...args],{encoding:'utf8'});
      assert.deepEqual(JSON.parse(run('qa-frame-plan','5','3').stdout),[0,2,4]);
      assert.notEqual(run('qa-frame-plan','2','3').status,0);
      const good=run('compare-qa-frames',reference,reference,tolerances);
      assert.equal(good.status,0,good.stderr);
      assert.ok(JSON.parse(good.stdout).passed);
      const changed=JSON.parse(original);
      changed.frames[0].rgb[0]=255;
      const candidate=path.join(tmp,'candidate.json');
      fs.writeFileSync(candidate,JSON.stringify(changed));
      const bad=run('compare-qa-frames',reference,candidate,tolerances);
      assert.equal(bad.status,1,bad.stderr);
      assert.equal(JSON.parse(bad.stdout).passed,false);
      fs.writeFileSync(candidate,original.replace('"version":1','"version":1,"version":1'));
      assert.notEqual(run('compare-qa-frames',reference,candidate,tolerances).status,0);
      assert.equal(fs.readFileSync(reference,'utf8'),original);
    }
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
});

test('CLI inspect-renderer is read-only, reports diagnostics and supports strict exit', () => {
  const fixture = path.resolve(import.meta.dirname, '../../../skills/open-mograph/references/renderer-example.json');
  const rich = path.resolve(import.meta.dirname, '../../../skills/open-mograph/references/composition-example.json');
  const original=fs.readFileSync(fixture,'utf8');
  for(const binary of [cliBin,path.resolve(import.meta.dirname,'../dist/open-mograph.mjs')]){
    const good=spawnSync('node',[binary,'inspect-renderer',fixture,'three','--strict'],{encoding:'utf8'});
    assert.equal(good.status,0,good.stderr);
    const result=JSON.parse(good.stdout);
    assert.equal(result.rendered,false);
    assert.deepEqual(result.source,JSON.parse(original));
    assert.equal(result.diagnostics.length,0);
    const bad=spawnSync('node',[binary,'inspect-renderer',rich,'canvas','--strict'],{encoding:'utf8'});
    assert.equal(bad.status,1,bad.stderr);
    assert.ok(JSON.parse(bad.stdout).diagnostics.length);
    assert.equal(spawnSync('node',[binary,'inspect-renderer',fixture,'bad']).status,1);
  }
  assert.equal(fs.readFileSync(fixture,'utf8'),original);
});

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
    assert.equal(
      fs.readFileSync(path.join(appDir, 'src/kit/vfx.ts'), 'utf8'),
      fs.readFileSync(path.resolve(import.meta.dirname, '../../engine/src/vfx.ts'), 'utf8')
    );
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

const run = (start: number, end: number): DeadStopRun => ({
  start_sample: Math.round(start * 15),
  end_sample: Math.round(end * 15),
  length_samples: Math.round((end - start) * 15),
  start_sec: start,
  end_sec: end,
});

test('QA burst-hold profile honours declared exceptions within budget, continuous does not', () => {
  // 12s reference-style piece: 1.5s dead-air hold mid-piece + 1.3s black tail.
  const runs = [run(4, 5.5), run(10.7, 12)];
  const storyboard = {
    fps: 60,
    brief: {motionBudget: 'burst-hold', fps: 60},
    scenes: [
      {id: 'a', exceptions: {effectHits: 1, deadAirSec: 1.5}},
      {id: 'b', exceptions: {effectHits: 1, staticEnding: true}},
    ],
  };
  assert.equal(resolveQaProfile(storyboard), 'burst-hold');
  assert.equal(resolveQaProfile(storyboard, 'continuous'), 'continuous');
  assert.equal(resolveQaProfile(null), 'continuous');

  const ex = extractStoryboardExceptions(storyboard, 12);
  assert.equal(ex.effectHitBudget, 2);
  assert.equal(ex.deadAirAllowanceSec, 1.5);
  assert.equal(ex.staticEnding, true);
  assert.deepEqual(ex.violations, []);
  const honoured = applyMotionBudgetExceptions(runs, {
    runtimeSec: 12,
    sampleFps: 15,
    maxStaticRun: 6,
    exceptions: ex,
  });
  assert.equal(honoured.unexcused.length, 0);
  assert.ok(honoured.excusedSec >= 2.8);

  // Same holds, nothing declared: both runs are unexcused dead stops.
  const none = extractStoryboardExceptions({fps: 60, scenes: []}, 12);
  const undeclared = applyMotionBudgetExceptions(runs, {
    runtimeSec: 12,
    sampleFps: 15,
    maxStaticRun: 6,
    exceptions: none,
  });
  assert.equal(undeclared.unexcused.length, 2);

  // Over-declaring is capped and flagged, not honoured.
  const over = extractStoryboardExceptions(
    {scenes: [{exceptions: {effectHits: 5, deadAirSec: 6, holdBudget: 99}}]},
    12
  );
  assert.equal(over.effectHitBudget, 2);
  assert.equal(over.deadAirAllowanceSec, 2.4); // 20% of 12s
  assert.ok(over.violations.length >= 2);

  // Burst-hold scoring tolerates near-static holds continuous scoring punishes.
  const stats = {mean_diff: 1.2, near_static_pct: 60, mean_jerk: 1.0};
  const base = {
    centerStats: stats,
    unexcusedDeadStops: 0,
    unexcusedBlackFlashes: 0,
    unexcusedEdgeBleeds: 0,
    beatSyncCorrelation: 0.8,
    avgStd: 30,
  };
  const burst = computeQaScore({...base, profile: 'burst-hold'});
  const cont = computeQaScore({...base, profile: 'continuous'});
  assert.ok(burst.score > cont.score, `burst ${burst.score} should beat continuous ${cont.score}`);
});

test('QA gives no free beat points: no evidence = N/A renormalized, bad sync penalized', () => {
  const base = {
    centerStats: {mean_diff: 2.0, near_static_pct: 5, mean_jerk: 0.8},
    unexcusedDeadStops: 0,
    unexcusedBlackFlashes: 0,
    unexcusedEdgeBleeds: 0,
    avgStd: 30,
    profile: 'continuous' as const,
  };
  const noEvidence = computeQaScore({...base, beatSyncCorrelation: null});
  assert.equal(noEvidence.breakdown.beat_sync, 0);
  assert.equal(noEvidence.renormalized, true);
  const raw80 =
    noEvidence.breakdown.center_flow +
    noEvidence.breakdown.continuity +
    noEvidence.breakdown.hygiene +
    noEvidence.breakdown.contrast;
  assert.equal(noEvidence.score, Math.round((raw80 / 80) * 100));

  const badSync = computeQaScore({...base, beatSyncCorrelation: 0});
  assert.equal(badSync.breakdown.beat_sync, 0);
  assert.equal(badSync.renormalized, false);
  assert.ok(badSync.score < noEvidence.score);

  const goodSync = computeQaScore({...base, beatSyncCorrelation: 0.9});
  assert.equal(goodSync.breakdown.beat_sync, 20);
  assert.ok(goodSync.score >= noEvidence.score);
});

test('QA helpers: aspect sampling, loudness, loop seam, sync offset, readability', () => {
  assert.deepEqual(computeSampleDimensions(1080, 1920), {width: 90, height: 160});
  assert.deepEqual(computeSampleDimensions(1920, 1080), {width: 160, height: 90});
  assert.deepEqual(computeSampleDimensions(1080, 1080), {width: 160, height: 160});

  const parsed = parseLoudnormJson('noise\n{\n"input_i" : "-14.20",\n"input_tp" : "-1.30"\n}\n');
  assert.deepEqual(parsed, {integratedLufs: -14.2, truePeakDbtp: -1.3});
  assert.equal(evaluateLoudness(-14.2, -1.3), 'pass');
  assert.equal(evaluateLoudness(-11, -1.3), 'fail');
  assert.equal(evaluateLoudness(-14, -0.2), 'fail');
  assert.equal(parseLoudnormJson('no json here'), null);
  // Issue #4: silent audio reports -inf; map each value to its floor so the
  // loudness gate fails instead of being skipped. Garbage still parses null.
  assert.deepEqual(
    parseLoudnormJson('{"input_i" : "-inf", "input_tp" : "-inf"}'),
    {integratedLufs: -70, truePeakDbtp: -120}
  );
  assert.deepEqual(
    parseLoudnormJson('{"input_i" : "-inf", "input_tp" : "-3.10"}'),
    {integratedLufs: -70, truePeakDbtp: -3.1}
  );
  assert.deepEqual(
    parseLoudnormJson('{"input_i" : "-14.00", "input_tp" : "-inf"}'),
    {integratedLufs: -14, truePeakDbtp: -120}
  );
  assert.equal(evaluateLoudness(-70, -120), 'fail');
  assert.equal(parseLoudnormJson('{"input_i" : "loud", "input_tp" : "-1.0"}'), null);
  assert.equal(parseLoudnormJson('{"input_i" : "", "input_tp" : "-1.0"}'), null);
  assert.equal(parseLoudnormJson('{"input_i" : "inf", "input_tp" : "-1.0"}'), null);

  assert.equal(computeLoopSeamDiff(new Uint8Array([10, 20]), new Uint8Array([10, 20])), 0);
  assert.ok(computeLoopSeamDiff(new Uint8Array([0, 0]), new Uint8Array([255, 255])) > 15);

  const onTime = computeSyncOffset([1, 2, 3], [1.01, 2.0, 2.99], 60);
  assert.equal(onTime.matched, 3);
  assert.ok((onTime.medianAbsOffsetFrames ?? 99) <= 3);
  const late = computeSyncOffset([1, 2, 3], [1.2, 2.2, 3.2], 60);
  assert.ok((late.medianAbsOffsetFrames ?? 0) > 3);

  const readability = checkReadability({
    fps: 60,
    scenes: [
      {id: 'ok', durationInFrames: 180, lyricOrHeadline: 'short line here'},
      {id: 'rushed', durationInFrames: 30, lyricOrHeadline: 'one two three four five six seven'},
    ],
  });
  assert.equal(readability?.status, 'fail');
  assert.equal(readability?.violations[0].scene, 'rushed');
  assert.equal(checkReadability({fps: 60, scenes: [{id: 'x', durationInFrames: 60}]}), null);
});

test('scaffold: correct styleId per template, references/, brief lock, word cues', () => {
  assert.equal(TEMPLATE_STYLE_ID['os-macro'], '01-os-bento-ui');
  assert.equal(TEMPLATE_STYLE_ID.commercial, '03-3d-commercial-product');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-scaffold-test-'));
  try {
    const macroDir = path.join(tmp, 'macro-app');
    const macro = scaffoldProject(macroDir, 'os-macro');
    const sb = JSON.parse(fs.readFileSync(path.join(macroDir, 'storyboard.json'), 'utf8'));
    assert.equal(sb.styleId, '01-os-bento-ui');
    assert.equal(sb.width, 1920);
    assert.equal(sb.height, 1080);
    assert.equal(sb.brief.canvas.aspect, '16:9');
    assert.equal(sb.brief.fps, 60);
    assert.equal(sb.brief.motionBudget, 'burst-hold');
    assert.equal(sb.brief.finishing.grain, false);
    assert.equal(sb.brief.finishing.halation, false);
    assert.equal(sb.brief.audio.mode, 'music-as-master');
    assert.equal(sb.references[0].id, 'ref-01');
    assert.deepEqual(sb.scenes[0].refs, ['ref-01']);
    assert.equal(sb.scenes[0].stagingMode, 'fullBleed');
    assert.deepEqual(sb.scenes[0].exceptions, {
      effectHits: 0,
      deadAirSec: 0,
      staticEnding: false,
    });
    assert.equal(fs.existsSync(path.join(macroDir, 'references', 'SOURCES.md')), true);
    const tokens = JSON.parse(
      fs.readFileSync(path.join(macroDir, 'references', 'tokens.json'), 'utf8')
    );
    assert.equal(tokens.finishing.grain, false);
    assert.equal(tokens.audio.mode, 'music-as-master');
    assert.equal(fs.existsSync(path.join(macroDir, 'word-cues.json')), true); // lyric-ish
    assert.ok(macro.files.includes('references/tokens.json'));
    assert.ok(macro.estimate.frames === 360 && macro.estimate.estMinutes > 0);
    const main = fs.readFileSync(path.join(macroDir, 'src', 'MainComp.tsx'), 'utf8');
    assert.ok(!main.includes('FilmGrain opacity')); // clean finish default

    const commDir = path.join(tmp, 'comm-app');
    scaffoldProject(commDir, 'commercial');
    const csb = JSON.parse(fs.readFileSync(path.join(commDir, 'storyboard.json'), 'utf8'));
    assert.equal(csb.styleId, '03-3d-commercial-product');
    assert.equal(csb.brief.motionBudget, 'continuous');
    assert.equal(fs.existsSync(path.join(commDir, 'word-cues.json')), false);
    assert.equal(fs.existsSync(path.join(commDir, 'references', 'SOURCES.md')), true);
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('scaffold canvases agree with delivery conventions', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-scaffold-canvas-'));
  try {
    for (const [template, width, height, aspect] of [
      ['blank', 1920, 1080, '16:9'],
      ['repo-launch', 1920, 1080, '16:9'],
      ['shorts', 1080, 1920, '9:16'],
    ] as const) {
      const dir = path.join(tmp, template);
      scaffoldProject(dir, template);
      const board = JSON.parse(fs.readFileSync(path.join(dir, 'storyboard.json'), 'utf8'));
      assert.deepEqual([board.width, board.height], [width, height], template);
      assert.deepEqual(board.brief.canvas, template === 'blank' ? {width, height} : {width, height, aspect}, template);
    }
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('production starters emit matching scenes and silent render recipes', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'om-production-starters-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));

  for (const [template, duration, perScene] of [['repo-launch', 480, 160], ['lyric-video', 360, 120], ['dataviz', 300, 150], ['poster-short', 300, 150]] as const) {
    const dir = path.join(root, template);
    const scaffold = scaffoldProject(dir, template);
    const read = (file: string) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    const board = read('storyboard.json');
    const pkg = read('package.json');
    assert.equal(board.durationInFrames, duration);
    assert.equal(board.fps, 60);
    assert.deepEqual(board.scenes.map((scene: {startFrame: number}) => scene.startFrame), Array.from({length: duration / perScene}, (_, i) => i * perScene));
    assert.deepEqual(validateStoryboard(board, {requireDirection: true}).errors, []);
    assert.equal(board.brief.audio.mode, 'silent');
    assert.doesNotMatch(pkg.scripts.render, /design-sfx|--sfx|--audio/);
    assert.match(pkg.scripts.qa, /--no-loudness/);
    const component = fs.readFileSync(path.join(dir, 'src', 'MainComp.tsx'), 'utf8');
    assert.doesNotMatch(component, /PremiumStage/);

    if (template === 'lyric-video') {
      assert.match(component, /word-cues\.json/);
      assert.ok(scaffold.files.includes('word-cues.json'));
      const {fps, wordCues} = read('word-cues.json');
      assert.equal(fps, board.fps);
      for (const scene of board.scenes) {
        const visibleCues = wordCues.filter(({timeSec}: {timeSec: number}) =>
          timeSec >= scene.startFrame / fps && timeSec < (scene.startFrame + scene.durationInFrames) / fps);
        assert.deepEqual(visibleCues.map(({word}: {word: string}) => word), scene.lyricOrHeadline.split(' '));
      }
    } else {
      if (template === 'repo-launch') assert.match(component, /Assign owner/);
      assert.deepEqual([board.width, board.height], template === 'poster-short' ? [1080, 1920] : [1920, 1080]);
      assert.ok(!scaffold.files.includes('word-cues.json'));
    }
  }
});

test('draft is half-scale FULL-fps and render-cost estimate scales by pixels', () => {
  assert.deepEqual(draftRenderFlags(true), ['--scale=0.5']);
  assert.ok(!draftRenderFlags(true).some((f) => f.includes('every-nth-frame')));
  assert.deepEqual(draftRenderFlags(false), []);
  assert.deepEqual(resolveDraftDimensions(1080, 1080, true), {width: 540, height: 540});
  assert.deepEqual(resolveDraftDimensions(1080, 1920, true), {width: 540, height: 960});
  assert.deepEqual(resolveDraftDimensions(1080, 1080, false), {width: 1080, height: 1080});

  const final = estimateRenderCost({durationInFrames: 600, width: 1080, height: 1080});
  const draft = estimateRenderCost({durationInFrames: 600, width: 1080, height: 1080, draft: true});
  assert.equal(final.frames, draft.frames); // full fps: same frame count
  assert.ok(draft.estSeconds < final.estSeconds / 3);
  assert.equal(final.estSeconds, 600 * 2.4);
});

test('preflight plan covers transition midpoint, settle and loop-seam pair', () => {
  const plan = preflightFramePlan({
    durationInFrames: 360,
    fps: 60,
    scenes: [
      {id: 'a', startFrame: 0, durationInFrames: 180},
      {id: 'b', startFrame: 180, durationInFrames: 180},
    ],
  });
  const tags = plan.map((p) => `${p.sceneId}:${p.tag}`);
  assert.ok(tags.includes('b:transition-midpoint'));
  assert.ok(tags.includes('a:settle'));
  assert.ok(tags.includes('b:settle'));
  assert.ok(tags.includes('loop:loop-seam-start'));
  assert.ok(tags.includes('loop:loop-seam-end'));
  assert.equal(plan.find((p) => p.tag === 'loop-seam-end')?.frame, 359);
  assert.ok(plan.every((p) => p.frame >= 0 && p.frame < 360));
});

test('word cues validate/normalize and beat phase/confidence are sane', () => {
  const ok = validateWordCues(
    {wordCues: [{word: 'world', frame: 120}, {word: 'hello', timeSec: 0.5}]},
    60,
    10
  );
  assert.equal(ok.valid, true);
  assert.deepEqual(
    ok.cues.map((c) => [c.word, c.timeSec, c.frame]),
    [
      ['hello', 0.5, 30],
      ['world', 2, 120],
    ]
  );
  assert.equal(validateWordCues([{timeSec: 1}], 60).valid, false);
  assert.equal(validateWordCues([{word: 'x', timeSec: -1}], 60).valid, false);
  assert.equal(validateWordCues('nope', 60).valid, false);
  assert.equal(validateWordCues([], 60).valid, true);

  // Perfect 120 BPM grid at 60fps: period 30f, phase 5f, high confidence.
  const grid = estimateBeatPhaseConfidence([5, 35, 65, 95, 125], 120, 60);
  assert.ok(Math.abs(grid.beatPhaseFrames - 5) < 0.5);
  assert.ok(grid.bpmConfidence > 0.9);
  const sparse = estimateBeatPhaseConfidence([10], 120, 60);
  assert.equal(sparse.bpmConfidence, 0);
});

test('localized contrast survives negative space and odd frame sizes', () => {
  const frame = new Uint8Array(161 * 91).fill(80);
  assert.equal(frameContrast(frame, 161, 91).points, 0);
  frame.fill(220, frame.length - 80);
  const result = frameContrast(frame, 161, 91);
  assert.ok(result.global < 28 && result.peak >= 28);
  assert.equal(result.points, 10);
  assert.throws(() => frameContrast(frame, 160, 91));
});

test('video QA caps contrast per sample instead of averaging away flat frames', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-contrast-'));
  try {
    const pathOut = path.join(tmp, 'sample.mkv');
    const raw = Buffer.alloc(16 * 16 * 10, 100);
    for (let i = 0; i < raw.length / 2; i++) raw[i] = i % 2 ? 255 : 0;
    const result = spawnSync('ffmpeg', ['-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'gray',
      '-s', '16x16', '-r', '10', '-i', '-', '-c:v', 'ffv1', pathOut], {input: raw});
    assert.equal(result.status, 0, result.stderr.toString());
    const report = runQaAudit(pathOut, {sampleFps: 10});
    assert.equal(report.samples, 10);
    assert.equal(report.visual_contrast?.weak_samples, 5);
    assert.equal(report.score_breakdown.contrast, 5);
    assert.match(formatQaReport(report), /weak 5\/10/);
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('QA: silent AAC track fails loudness and overall QA (issue #4)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-silent-qa-'));
  try {
    const pathOut = path.join(tmp, 'silent.mp4');
    // Moving checkerboard picture + a genuinely silent AAC stream.
    const result = spawnSync(
      'ffmpeg',
      [
        '-v', 'error',
        '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:duration=2',
        '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
        '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', pathOut,
      ],
      {encoding: 'utf8'}
    );
    assert.equal(result.status, 0, result.stderr);
    const report = runQaAudit(pathOut, {sampleFps: 10});
    assert.equal(report.loudness?.status, 'fail');
    assert.ok((report.loudness?.integrated_lufs ?? 0) <= -70 + 1);
    assert.equal(report.checks.find((c) => c.name === 'loudness')?.status, 'fail');
    assert.equal(report.status, 'FAIL');
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('every starter produces a valid storyboard before customization', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-starters-'));
  try {
    for (const name of Object.keys(TEMPLATE_STYLE_ID) as (keyof typeof TEMPLATE_STYLE_ID)[]) {
      const result = scaffoldProject(path.join(dir, name), name);
      const board = JSON.parse(fs.readFileSync(path.join(result.dir, 'storyboard.json'), 'utf8'));
      assert.deepEqual(validateStoryboard(board).errors, [], name);
    }
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('blank scaffold provides an editable board and kit without choreography or cues', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-blank-'));
  try {
    const result = spawnSync('node', [cliBin, 'init', dir, '--template', 'blank'], {encoding: 'utf8'});
    assert.equal(result.status, 0, result.stderr);
    const read = (file: string) => fs.readFileSync(path.join(dir, file), 'utf8');
    const board = JSON.parse(read('storyboard.json'));
    assert.equal(board.styleId, 'hybrid');
    assert.equal(board.motion, undefined);
    assert.equal(board.scenes[0].camera, undefined);
    assert.equal(board.scenes[0].easing, undefined);
    assert.deepEqual(JSON.parse(read('references/tokens.json')).motion, {});
    assert.ok(!fs.existsSync(path.join(dir, 'src/sfx-cues.json')));
    assert.match(read('src/Root.tsx'), /durationInFrames=\{board.durationInFrames\}/);
    assert.match(read('src/MainComp.tsx'), /references\/tokens.json/);
    assert.match(read('src/kit/math.ts'), /inVelocity/);
    assert.doesNotMatch(read('package.json'), /design-sfx/);
    const validation = spawnSync('node', [cliBin, 'validate-storyboard', path.join(dir, 'storyboard.json')], {encoding: 'utf8'});
    assert.equal(validation.status, 0, validation.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('scene reading holds are seconds and cannot excuse a freeze elsewhere', () => {
  const exceptions = extractStoryboardExceptions({
    fps: 60,
    scenes: [{startFrame: 60, durationInFrames: 60, exceptions: {holdBudget: 0.8}}],
  }, 4);
  assert.equal(exceptions.holdBudgetSec, 0.8);
  const result = applyMotionBudgetExceptions([run(1, 1.8), run(2, 3)], {
    runtimeSec: 4, sampleFps: 15, maxStaticRun: 6, exceptions,
  });
  assert.equal(result.excusedSec, 0.8);
  assert.deepEqual(result.unexcused, [run(2, 3)]);
});

test('a static ending cannot borrow the prior shot or count a reading hold twice', () => {
  const audit = (end: number, hold?: number) => applyMotionBudgetExceptions([run(8, end)], {
    runtimeSec: 10, sampleFps: 15, maxStaticRun: 6,
    exceptions: extractStoryboardExceptions({fps: 60, scenes: [
      {startFrame: 540, durationInFrames: 60, exceptions: {staticEnding: true, holdBudget: hold}},
    ]}, 10),
  });
  assert.equal(audit(10).excusedSec, 1);
  assert.equal(audit(10, 0.8).excusedSec, 0.8);
  assert.equal(audit(10, 0.8).unexcused.length, 1);
  assert.equal(audit(9.5).excusedSec, 0);
});

test('only fully legible frames count towards a marked headline', () => {
  const read = (readableFrames?: number[]) => checkReadability({fps: 60, scenes: [
    {startFrame: 300, durationInFrames: 180, headline: 'one two three four five six seven', readableFrames},
  ]});
  assert.equal(read()?.status, 'pass');
  assert.equal(read([330, 450])?.status, 'pass');
  assert.equal(read([331, 450])?.status, 'fail');
  assert.equal(read([0, 120])?.status, 'fail');
});

test('moving the same action off-centre changes only the crop diagnostic', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-field-'));
  try {
    // Lossless 3 s fixture. Translate a single subject by one contrast tile.
    const make = (x: number, mode: 'travel' | 'read' | 'frozen') => {
      const raw = Buffer.alloc(45 * 160 * 160, 45);
      for (let f = 0; f < 45; f++) {
        const step = mode === 'frozen' ? 0 : mode === 'read' && f > 15 ? Math.max(15, f - 15) : f;
        const y = 46 + 2 * Math.abs(24 - step);
        for (let row = 0; row < 16; row++) {
          const offset = f * 160 * 160 + (y + row) * 160 + x;
          raw.fill(245, offset, offset + 16);
        }
      }
      const file = path.join(dir, mode + x + '.mkv');
      const ff = spawnSync('ffmpeg', ['-v', 'error', '-f', 'rawvideo', '-pixel_format', 'gray',
        '-video_size', '160x160', '-framerate', '15', '-i', '-', '-c:v', 'ffv1', file], {input: raw});
      assert.equal(ff.status, 0, ff.stderr.toString());
      return file;
    };
    const center = runQaAudit(make(50, 'travel'));
    const edge = runQaAudit(make(10, 'travel'));
    assert.equal(center.status, 'PASS');
    assert.equal(edge.status, 'PASS');
    assert.equal(edge.center_crop.near_static_pct, 100);
    assert.equal(center.center_crop.near_static_pct, 0);
    assert.equal(center.score, edge.score);
    assert.deepEqual(center.full_frame, edge.full_frame);

    const file = make(10, 'read');
    assert.equal(runQaAudit(file).status, 'FAIL');
    const permitted = runQaAudit(file, {storyboard: {
      fps: 15, scenes: [{startFrame: 15, durationInFrames: 15, exceptions: {holdBudget: 1}}],
    }});
    assert.equal(permitted.excused_dead_stop_sec, 1);
    assert.equal(permitted.unexcused_near_static_pct, 0);
    assert.equal(permitted.score_breakdown.center_flow, center.score_breakdown.center_flow);
    assert.equal(permitted.status, 'PASS');
    assert.equal(runQaAudit(make(10, 'frozen')).status, 'FAIL');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});
