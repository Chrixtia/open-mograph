import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AE_EASE,
  HOUSE_EASE,
  HOUSE_EASE_NAMES,
  HOUSE_MOTION,
  HOUSE_MOTION_TOKENS,
  HOUSE_SPRING_PRESETS,
  easeOvershoot,
  evalAnticipation,
  evalMorphBox,
  evalSpringTrack,
  lerpHexColor,
  springOvershootForZeta,
  springZeta,
  staggerDelayMs,
} from '../src/math.js';
import {safeSpringPreset} from '../src/curves.js';
import {evalCameraRig3D} from '../src/camera3d.js';
import {resolveBlurFilterMode} from '../src/motion-blur.js';
import {COLOR_GRADES, getColorGradeStyle} from '../src/ae-fx.js';
import {computeAutoFitFontSize} from '../src/typography.js';
import {interpolateSvgPath} from '../src/dataviz.js';
import {verifySceneTimeline, verifyViewportVisibility} from '../src/verifier.js';
import {readingTimeSec, validateStoryboard, type StoryboardDoc} from '../src/storyboard.js';
import {
  SFX_DEFAULTS,
  capSfxDensity,
  chimeFreqForKey,
  cueStartSec,
  deriveCueSeed,
  encodeWav16Stereo,
  extractSfxCuesFromCamera,
  synthesizeSfxBuffer,
  validateSfxDensity,
} from '../src/sfx.js';

test('Analytical spring solver: hits start & settles cleanly with continuous velocity', () => {
  const track = [
    {frame: 0, value: 0},
    {frame: 10, value: 200},
    {frame: 40, value: 500},
  ];
  const at0 = evalSpringTrack(0, track, {stiffness: 190, damping: 16, fps: 60});
  assert.equal(at0.value, 0);

  const before = evalSpringTrack(39.99, track, {stiffness: 190, damping: 16, fps: 60});
  const after = evalSpringTrack(40.01, track, {stiffness: 190, damping: 16, fps: 60});
  assert.ok(Math.abs(before.value - after.value) < 0.5);
  assert.ok(Math.abs(before.velocity - after.velocity) < 0.2);

  const settled = evalSpringTrack(240, track, {stiffness: 190, damping: 16, fps: 60});
  assert.ok(Math.abs(settled.value - 500) < 0.1);
});

test('Anticipation curve winds back negatively before snapping past 1 and settling at 1', () => {
  assert.equal(evalAnticipation(0, 0.16, 0.09), 0);
  const trough = evalAnticipation(0.22, 0.16, 0.09);
  assert.ok(trough < -0.1, `Expected anticipation pullback < -0.1, got ${trough}`);
  const peak = evalAnticipation(0.68, 0.16, 0.09);
  assert.ok(peak > 1.05, `Expected overshoot > 1.05, got ${peak}`);
  assert.equal(evalAnticipation(1, 0.16, 0.09), 1);
  assert.ok(AE_EASE.elasticBack(0.45) > 1.0);
});

test('Axis-snapped VelocityBlur mode avoids rotation on pure horizontal/vertical pans', () => {
  assert.equal(resolveBlurFilterMode(0, 12), 'horizontal');
  assert.equal(resolveBlurFilterMode(179.2, 12), 'horizontal');
  assert.equal(resolveBlurFilterMode(-179.5, 12), 'horizontal');
  assert.equal(resolveBlurFilterMode(90.5, 12), 'vertical');
  assert.equal(resolveBlurFilterMode(-89.4, 12), 'vertical');
  assert.equal(resolveBlurFilterMode(37, 12), 'rotated');
  assert.equal(resolveBlurFilterMode(0, 0.1, 0.35), 'none');
});

test('AutoFitText scales down wide strings cleanly and respects minFontSize floor', () => {
  const shortFit = computeAutoFitFontSize('Hi', {maxWidth: 720, maxFontSize: 72});
  assert.equal(shortFit.fontSize, 72);

  const longFit = computeAutoFitFontSize('This extremely long subtitle should shrink to fit cleanly', {
    maxWidth: 480,
    maxFontSize: 72,
    minFontSize: 12,
  });
  assert.ok(longFit.fontSize < 72 && longFit.fontSize >= 12);
  assert.ok(longFit.estimatedWidth <= 480, `Expected <= 480, got ${longFit.estimatedWidth}`);

  const floored = computeAutoFitFontSize('X'.repeat(120), {
    maxWidth: 320,
    maxFontSize: 64,
    minFontSize: 18,
  });
  assert.equal(floored.fontSize, 18);
});

test('SVG Path resampling morph produces continuous intermediate contours', () => {
  const square = 'M 0,0 L 100,0 L 100,100 L 0,100 Z';
  const triangle = 'M 50,0 L 100,100 L 0,100 Z';
  const mid = interpolateSvgPath(square, triangle, 0.5, 24);
  assert.ok(mid.startsWith('M '));
  assert.ok(mid.endsWith('Z'));
  assert.equal(interpolateSvgPath(square, triangle, 0), square);
  assert.equal(interpolateSvgPath(square, triangle, 1), triangle);
});

test('Viewport verifier catches off-screen/clipped rects under tilted zoomed CameraRig3D', () => {
  const cam = evalCameraRig3D(30, [
    {s: 0, e: 60, dy: 450, dry: 14, zoomFactor: 1.35},
  ]);
  const centerOk = verifyViewportVisibility(
    {x: cam.state.x, y: cam.state.y, z: 0, width: 420, height: 140},
    cam.state,
    {width: 1080, height: 1080},
    32
  );
  assert.equal(centerOk.visible, true);

  const offscreenTop = verifyViewportVisibility(
    {x: 0, y: -900, z: 0, width: 500, height: 140},
    cam.state,
    {width: 1080, height: 1080},
    32
  );
  assert.equal(offscreenTop.visible, false);
  assert.ok(offscreenTop.clippedEdges.includes('top'));

  const tlReport = verifySceneTimeline(
    [
      {label: 'early', frame: 10, rect: {x: 0, y: 0, width: 400, height: 100}, camera: evalCameraRig3D(10, []).state},
      {label: 'late-drift', frame: 60, rect: {x: 0, y: 0, width: 400, height: 100}, camera: evalCameraRig3D(60, [{s: 0, e: 60, dy: 800}]).state},
    ],
    {width: 1080, height: 1080},
    32
  );
  assert.equal(tlReport.passed, false);
  assert.equal(tlReport.failures.length, 1);
  assert.equal(tlReport.failures[0].label, 'late-drift');
});

test('Storyboard validator enforces 1-of-1 Scene Uniqueness and <=0.6s hold cap', () => {
  const valid = validateStoryboard({
    title: 'Sample Launch',
    fps: 60,
    width: 1280,
    height: 720,
    durationInFrames: 240,
    styleId: '06-saas-repo-launch',
    palette: {core: ['#F5F2EB', '#0A0A0C'], accent: '#FF3B1D'},
    scenes: [
      {id: 's1', startFrame: 0, durationInFrames: 120, heroSurface: 'lock-screen', interactionMechanic: 'scale-slam', maxHoldFrames: 18},
      {id: 's2', startFrame: 120, durationInFrames: 120, heroSurface: 'terminal-3d', interactionMechanic: 'locked-zoom', maxHoldFrames: 18},
    ],
  });
  assert.equal(valid.valid, true, valid.errors.join('; '));

  const dupSurface = validateStoryboard({
    title: 'Bad Repeat',
    fps: 60,
    width: 1080,
    height: 1080,
    durationInFrames: 240,
    styleId: '01-os-bento-ui',
    palette: {core: ['#FFFFFF', '#000000'], accent: '#007AFF'},
    scenes: [
      {id: 's1', startFrame: 0, durationInFrames: 120, heroSurface: 'music-card', interactionMechanic: 'pan'},
      {id: 's2', startFrame: 120, durationInFrames: 120, heroSurface: 'music-card', interactionMechanic: 'hold-too-long', maxHoldFrames: 90},
    ],
  });
  assert.equal(dupSurface.valid, false);
  assert.ok(dupSurface.errors.some((e) => e.includes('1-of-1 Scene Uniqueness')));
  assert.ok(dupSurface.errors.some((e) => e.includes('0.6s')));
});

test('COLOR_GRADES tokens and getColorGradeStyle expose valid studio palettes', () => {
  for (const key of ['editorialPaper', 'obsidianVermilion', 'tokyoNight', 'kodakWarm', 'appleStudioLight'] as const) {
    assert.ok(COLOR_GRADES[key].bg.startsWith('#'));
    assert.ok(COLOR_GRADES[key].accent.startsWith('#'));
    const style = getColorGradeStyle(key);
    assert.ok(typeof style.filter === 'string' && style.filter.includes('contrast'));
  }
});

test('Procedural SFX synthesizer handles pan, zoom-only impulses, and generates valid stereo WAV', () => {
  const samples = Array.from({length: 120}, (_, f) =>
    evalCameraRig3D(f, [{s: 30, e: 60, dx: 480, dy: -120, zoomFactor: 1.4}])
  ).map((r, frame) => ({frame, ...r.velocity}));

  const autoCues = extractSfxCuesFromCamera(samples, 60, {speedThreshold: 12});
  assert.ok(autoCues.length >= 1, 'Expected auto whoosh cue at whip peak');

  const zoomOnly = Array.from({length: 90}, (_, f) =>
    evalCameraRig3D(f, [{s: 20, e: 50, zoomFactor: 2.2}])
  ).map((r, frame) => ({frame, ...r.velocity}));
  const zoomCues = extractSfxCuesFromCamera(zoomOnly, 60, {speedThreshold: 3});
  assert.ok(zoomCues.length >= 1, 'Expected zoom-only whip impulse to trigger SFX cue');

  const stereo = synthesizeSfxBuffer(
    [
      ...autoCues,
      {type: 'impact', timeSec: 0.1, gain: 0.9},
      {type: 'ui_tap', timeSec: 0.5, gain: 0.6},
      {type: 'chime', timeSec: 1.1, gain: 0.5},
    ],
    2.0,
    48000
  );

  let sq = 0;
  let maxAbs = 0;
  for (let i = 0; i < stereo.length; i++) {
    assert.ok(Number.isFinite(stereo[i]));
    sq += stereo[i] * stereo[i];
    maxAbs = Math.max(maxAbs, Math.abs(stereo[i]));
  }
  const rms = Math.sqrt(sq / stereo.length);
  assert.ok(rms > 0.01 && maxAbs <= 1.0, `Unexpected RMS=${rms}, max=${maxAbs}`);

  const wav = encodeWav16Stereo(stereo, 48000);
  assert.equal(Buffer.from(wav.slice(0, 4)).toString('ascii'), 'RIFF');
  assert.equal(Buffer.from(wav.slice(8, 12)).toString('ascii'), 'WAVE');
  assert.equal(wav.byteLength, 44 + 2 * 48000 * 2 * 2);
});

test('lerpHexColor and evalMorphBox smoothly interpolate Pure-2D geometry and colors', () => {
  assert.equal(lerpHexColor('#000000', '#FFFFFF', 0), '#000000');
  assert.equal(lerpHexColor('#000000', '#FFFFFF', 1), '#FFFFFF');
  assert.equal(lerpHexColor('#000', '#FFF', 0.5), '#808080');

  const morph = [
    {frame: 0, x: 0, y: 0, width: 210, height: 54, radius: 27, bg: '#0A0A0D', borderColor: '#222228', mode: 'stop' as const, easing: AE_EASE.aeFlowMid},
    {frame: 60, x: 0, y: 80, width: 760, height: 220, radius: 36, bg: '#FFFFFF', borderColor: '#E5E7EB', mode: 'stop' as const},
  ];
  const at0 = evalMorphBox(0, morph);
  assert.equal(at0.width, 210);
  assert.equal(at0.bg, '#0A0A0D');

  const at30 = evalMorphBox(30, morph);
  assert.ok(at30.width > 300 && at30.width < 700, `Expected intermediate width, got ${at30.width}`);
  assert.ok(at30.height > 80 && at30.height < 200, `Expected intermediate height, got ${at30.height}`);
  assert.notEqual(at30.bg, '#0A0A0D');
  assert.notEqual(at30.bg, '#FFFFFF');

  const at60 = evalMorphBox(60, morph);
  assert.equal(at60.width, 760);
  assert.equal(at60.bg, '#FFFFFF');
});

test('Storyboard validator rejects banned slide/carousel transitions while warning cleanly on omitted bridgeOut', () => {
  const banned = validateStoryboard({
    title: 'Slide Deck Anti-Pattern',
    fps: 60,
    width: 1280,
    height: 720,
    durationInFrames: 240,
    styleId: '01-os-bento-ui',
    palette: {core: ['#FFF7EE', '#0A0A0C'], accent: '#FF3B1D'},
    scenes: [
      {id: 's1', startFrame: 0, durationInFrames: 120, heroSurface: 'lock-screen', interactionMechanic: 'pill-expand', bridgeOut: 'slide-left transition to messages'},
      {id: 's2', startFrame: 120, durationInFrames: 120, heroSurface: 'messages', interactionMechanic: 'tapback-heart', bridgeOut: 'morph pill loop'},
    ],
  });
  assert.equal(banned.valid, false);
  assert.ok(banned.errors.some((e) => e.includes('Slide-deck transition violation')));

  const missingBridgeWarn = validateStoryboard({
    title: 'Warn Test',
    fps: 60,
    width: 1280,
    height: 720,
    durationInFrames: 240,
    styleId: '01-os-bento-ui',
    palette: {core: ['#FFF7EE', '#0A0A0C'], accent: '#FF3B1D'},
    scenes: [
      {id: 's1', startFrame: 0, durationInFrames: 120, heroSurface: 'lock-screen', interactionMechanic: 'pill-expand'},
      {id: 's2', startFrame: 120, durationInFrames: 120, heroSurface: 'messages', interactionMechanic: 'tapback-heart'},
    ],
  });
  assert.equal(missingBridgeWarn.valid, true);
  assert.ok(missingBridgeWarn.warnings.some((w) => w.includes('omits bridgeOut')));
});

test('evalFollowCamera2D smoothly follows macro zoomed targets with Pure-2D rx=0/ry=0 lock', async () => {
  const {evalFollowCamera2D} = await import('../src/camera3d.js');
  const targets = [
    {frame: 0, x: -120, y: 80, zoom: 1.8},
    {frame: 40, x: 140, y: -40, zoom: 2.3},
    {frame: 90, x: 0, y: 0, zoom: 1.4},
  ];
  const at0 = evalFollowCamera2D(0, targets);
  const at40 = evalFollowCamera2D(40, targets, {autoBank: true});
  const at90 = evalFollowCamera2D(90, targets);

  assert.equal(at0.state.rx, 0);
  assert.equal(at0.state.ry, 0);
  assert.ok(Math.abs(at0.state.x - -120) < 1e-6);
  assert.ok(Math.abs(at40.state.zoom - 2.3) < 1e-6);
  assert.ok(Math.abs(at90.state.x) < 1e-6);
  assert.ok(at40.velocity.speed2D > 0.5, `Expected non-zero follow velocity at frame 40, got ${at40.velocity.speed2D}`);
});


// --- Flow plan 2026-12-17: house tokens, storyboard v2, SFX truth ---

test('House motion tokens: nine named curves with Material durations and ~4% UI overshoot', () => {
  assert.equal(HOUSE_EASE_NAMES.length, 9);
  for (const name of ['emphasized', 'emphasizedDecelerate', 'emphasizedAccelerate', 'standard', 'standardDecelerate', 'snap', 'whip', 'pop', 'exit'] as const) {
    assert.ok(HOUSE_EASE[name], `missing house token ${name}`);
    assert.equal(HOUSE_EASE[name](0), 0);
    assert.equal(HOUSE_EASE[name](1), 1);
  }
  assert.deepEqual([...HOUSE_MOTION_TOKENS.snap.bezier], [0.16, 1, 0.3, 1]);
  assert.deepEqual([...HOUSE_MOTION_TOKENS.whip.bezier], [0.87, 0, 0.13, 1]);
  assert.deepEqual([...HOUSE_MOTION_TOKENS.exit.bezier], [0.55, 0.055, 0.675, 0.19]);
  assert.deepEqual([...HOUSE_MOTION_TOKENS.emphasizedDecelerate.bezier], [0.05, 0.7, 0.1, 1]);
  // Material duration tokens: emphasized 500/400/200, standard 300/250/200.
  assert.equal(HOUSE_MOTION_TOKENS.emphasized.durationMs, 500);
  assert.equal(HOUSE_MOTION_TOKENS.emphasizedDecelerate.durationMs, 400);
  assert.equal(HOUSE_MOTION_TOKENS.emphasizedAccelerate.durationMs, 200);
  assert.equal(HOUSE_MOTION_TOKENS.standard.durationMs, 300);
  assert.equal(HOUSE_MOTION_TOKENS.standardDecelerate.durationMs, 250);
  // Expo-out transitions live in the 200-400ms window.
  assert.ok(HOUSE_MOTION_TOKENS.snap.durationMs >= 200 && HOUSE_MOTION_TOKENS.snap.durationMs <= 400);
  // Overshoot constants: UI ~4%, deliberate pop 10-15%, never opacity/colour.
  assert.equal(HOUSE_MOTION.overshoot.ui, 0.04);
  assert.ok(HOUSE_MOTION.overshoot.popMin >= 0.1 && HOUSE_MOTION.overshoot.popMax <= 0.15);
  assert.ok(HOUSE_MOTION.overshoot.neverOn.includes('opacity'));
  assert.equal(easeOvershoot(HOUSE_EASE.emphasizedDecelerate), 0);
  const popOvershoot = easeOvershoot(HOUSE_EASE.pop);
  assert.ok(popOvershoot > 0.03 && popOvershoot < 0.09, `pop curve overshoot ${popOvershoot}`);
  // Anticipation / stagger / follow-through constants.
  assert.equal(HOUSE_MOTION.anticipation.framesMin, 2);
  assert.equal(HOUSE_MOTION.anticipation.framesMax, 3);
  assert.ok(HOUSE_MOTION.anticipation.preFlashMsMin >= 200 && HOUSE_MOTION.anticipation.preFlashMsMax <= 300);
  assert.equal(staggerDelayMs(0), 0);
  assert.equal(staggerDelayMs(3), 150);
  assert.equal(staggerDelayMs(100), 400); // capped
  assert.ok(HOUSE_MOTION.followThrough.lagMs >= 50 && HOUSE_MOTION.followThrough.lagMs <= 100);
  assert.equal(HOUSE_MOTION.defaultFps, 60);
});

test('Spring presets by intent: ui default settles at ~4% overshoot, not ~15%', () => {
  const ui = HOUSE_SPRING_PRESETS.ui;
  assert.ok(Math.abs(ui.overshoot - 0.04) < 1e-9);
  assert.ok(Math.abs(springZeta(ui) - ui.zeta) < 1e-9);
  assert.ok(Math.abs(springOvershootForZeta(ui.zeta) - 0.04) < 1e-6);
  assert.ok(HOUSE_SPRING_PRESETS.pop.overshoot >= 0.1 && HOUSE_SPRING_PRESETS.pop.overshoot <= 0.15);
  assert.ok(HOUSE_SPRING_PRESETS.gentle.overshoot < 0.02);

  // Default evalSpringTrack (no config) now peaks ~4% past target.
  const track = [
    {frame: 0, value: 0},
    {frame: 1, value: 1},
  ];
  let peak = 0;
  for (let f = 0; f <= 240; f++) peak = Math.max(peak, evalSpringTrack(f, track).value);
  assert.ok(peak > 1.02 && peak < 1.06, `default spring peak ${peak}, expected ~1.04`);

  // safeSpringPreset ui behaves the same way through the Remotion wrapper.
  let presetPeak = 0;
  for (let f = 0; f <= 240; f++) presetPeak = Math.max(presetPeak, safeSpringPreset(f, 0, 60, 'ui'));
  assert.ok(presetPeak > 1.0 && presetPeak < 1.08, `safeSpringPreset ui peak ${presetPeak}`);
});

const referenceStyleBoard = (): StoryboardDoc => ({
  title: 'Reference Style AE Edit',
  fps: 60,
  width: 1080,
  height: 1080,
  durationInFrames: 720,
  styleId: '01-os-bento-ui',
  palette: {core: ['#FFFFFF', '#0A0A0C'], accent: '#FF3B1D'},
  brief: {
    canvas: '1:1',
    fps: 60,
    durationSec: 12,
    loopBeats: 16,
    motionBudget: 'burst-hold',
    register: 'clean-ui',
  },
  references: [
    {id: 'ref-pill', kind: 'video', source: 'reference edit 2'},
    {id: 'ref-void', kind: 'video', source: 'reference edit 5'},
  ],
  scenes: [
    {
      id: 's1-pill',
      startFrame: 0,
      durationInFrames: 180,
      heroSurface: 'music-pill',
      interactionMechanic: 'pill-expand',
      lyricOrHeadline: 'two words here now',
      stagingMode: 'fullBleed',
      semanticMap: {'two words': 'music app pill'},
      revealLevel: 'word',
      camera: {subject: 'music-pill', zoomRange: [1.4, 2.6], moveType: 'follow'},
      easing: 'snap',
      refs: ['ref-pill'],
      accentColor: '#FF3B1D',
      wordCues: [
        {word: 'two', startSec: 0.1, endSec: 0.35},
        {word: 'words', startSec: 0.4, endSec: 0.7},
        {word: 'here', startSec: 0.75, endSec: 1.0},
        {word: 'now', startSec: 1.05, endSec: 1.35},
      ],
      audioCues: [{type: 'ui_tap', anchorFrame: 30}],
      bridgeOut: 'morph pill into void card',
    },
    {
      id: 's2-void-swap',
      startFrame: 180,
      durationInFrames: 180,
      // Repeated hero, legal: new declared state (void staging + semanticMap).
      heroSurface: 'music-pill',
      interactionMechanic: 'swap-series',
      stagingMode: 'void',
      semanticMap: {'here now': 'floating void card'},
      revealLevel: 'swap',
      easing: 'pop',
      fx: ['flash'],
      refs: ['ref-void'],
      maxHoldFrames: 72,
      exceptions: {effectHits: 1, deadAirSec: 1.2},
      wordCues: [{word: 'now', startSec: 0.2, endSec: 0.45}],
      bridgeOut: 'hard-cut on beat into crash screen',
    },
    {
      id: 's3-crash-hold',
      startFrame: 360,
      durationInFrames: 360,
      heroSurface: 'crash-screen',
      interactionMechanic: 'counter-hold',
      stagingMode: 'void',
      easing: 'standardDecelerate',
      refs: ['ref-void'],
      maxHoldFrames: 120,
      exceptions: {deadAirSec: 1.0, holdBudget: 2, staticEnding: true},
      bridgeOut: 'loop seam morph back to pill',
    },
  ],
});

test('Storyboard v2: reference-style board (void staging, hard-cut exception, dead-air in budget, refs, wordCues) passes', () => {
  const res = validateStoryboard(referenceStyleBoard());
  assert.equal(res.valid, true, res.errors.join('; '));
});

test('Storyboard v2: over-budget effect-hits and dead-air fail', () => {
  const hits = referenceStyleBoard();
  hits.scenes[0].exceptions = {effectHits: 2};
  hits.scenes[1].exceptions = {effectHits: 1, deadAirSec: 1.2};
  const hitsRes = validateStoryboard(hits);
  assert.equal(hitsRes.valid, false);
  assert.ok(hitsRes.errors.some((e) => e.includes('Effect-hit budget')));

  const dead = referenceStyleBoard();
  dead.scenes[1].exceptions = {effectHits: 1, deadAirSec: 1.8};
  dead.scenes[2].exceptions = {deadAirSec: 1.0, holdBudget: 2, staticEnding: true};
  const deadRes = validateStoryboard(dead); // 2.8s > 20% of 12s
  assert.equal(deadRes.valid, false);
  assert.ok(deadRes.errors.some((e) => e.includes('Dead-air budget')));
});

test('Storyboard v2: reading-time, unknown ref and unknown easing fail', () => {
  assert.ok(Math.abs(readingTimeSec('one two three four five six seven') - 2) < 1e-9);
  assert.equal(readingTimeSec('now'), 0.8); // floor

  const masked = referenceStyleBoard();
  const headline = masked.scenes[0];
  headline.lyricOrHeadline = 'one two three four five six seven';
  headline.readableFrames = [30, 150];
  assert.equal(validateStoryboard(masked).valid, true);
  headline.readableFrames = [31, 150];
  assert.ok(validateStoryboard(masked).errors.some(e => e.includes('Reading-time')));
  for (const bad of [[-1, 140], [60, 181], [100, 100], [30.5, 171], [160, 45]] as Array<[number, number]>) {
    headline.readableFrames = bad;
    assert.ok(validateStoryboard(masked).errors.some(e => e.includes('readableFrames')));
  }

  const rushed = referenceStyleBoard();
  rushed.scenes[0].lyricOrHeadline = 'one two three four five six seven eight nine ten eleven';
  rushed.scenes[0].durationInFrames = 90; // 1.5s for 11 words (needs ~3.14s)
  const rushedRes = validateStoryboard(rushed);
  assert.equal(rushedRes.valid, false);
  assert.ok(rushedRes.errors.some((e) => e.includes('Reading-time')));

  const badRef = referenceStyleBoard();
  badRef.scenes[0].refs = ['ref-does-not-exist'];
  const badRefRes = validateStoryboard(badRef);
  assert.equal(badRefRes.valid, false);
  assert.ok(badRefRes.errors.some((e) => e.includes('Unknown reference id')));

  const badEase = referenceStyleBoard();
  badEase.scenes[0].easing = 'elastic-bounce' as never;
  const badEaseRes = validateStoryboard(badEase);
  assert.equal(badEaseRes.valid, false);
  assert.ok(badEaseRes.errors.some((e) => e.includes('Unknown easing token')));

  const badCues = referenceStyleBoard();
  badCues.scenes[0].wordCues = [
    {word: 'late', startSec: 2.9, endSec: 3.4}, // ends outside the 3s scene
    {word: 'early', startSec: 0.1, endSec: 0.3}, // out of order
  ];
  const badCueRes = validateStoryboard(badCues);
  assert.equal(badCueRes.valid, false);
  assert.ok(badCueRes.errors.some((e) => e.includes('wordCue')));
});

test('Storyboard v2: old-style board still passes, and hard-cut is budgeted not banned', () => {
  const oldStyle = validateStoryboard({
    title: 'Legacy Board',
    fps: 60,
    width: 1080,
    height: 1080,
    durationInFrames: 240,
    styleId: '01-os-bento-ui',
    palette: {core: ['#FFFFFF', '#000000'], accent: '#007AFF'},
    scenes: [
      {id: 's1', startFrame: 0, durationInFrames: 120, heroSurface: 'lock-screen', interactionMechanic: 'pill-expand', bridgeOut: 'hard-cut on beat to messages'},
      {id: 's2', startFrame: 120, durationInFrames: 120, heroSurface: 'messages', interactionMechanic: 'tapback-heart', bridgeOut: 'morph pill loop'},
    ],
  });
  assert.equal(oldStyle.valid, true, oldStyle.errors.join('; '));
  assert.ok(oldStyle.warnings.some((w) => w.includes('effectHits')));
});

test('SFX truth: per-cue seeds, anchor placement, density cap, chime key, music-as-master', () => {
  const whoosh = {type: 'whoosh' as const, timeSec: 0, durationSec: 0.34, gain: 0.7};
  assert.notEqual(deriveCueSeed(whoosh, 0), deriveCueSeed(whoosh, 1));
  assert.equal(deriveCueSeed(whoosh, 0), deriveCueSeed(whoosh, 0)); // deterministic

  // Identical whooshes at different times no longer synthesize identically.
  const buf = synthesizeSfxBuffer(
    [
      {type: 'whoosh', timeSec: 0, durationSec: 0.3, gain: 0.7, pan: 0},
      {type: 'whoosh', timeSec: 1, durationSec: 0.3, gain: 0.7, pan: 0},
    ],
    2,
    48000
  );
  const seg = (startSec: number) => buf.slice(startSec * 48000 * 2, (startSec + 0.3) * 48000 * 2);
  assert.notDeepEqual([...seg(0).slice(0, 200)], [...seg(1).slice(0, 200)]);
  const bufAgain = synthesizeSfxBuffer(
    [
      {type: 'whoosh', timeSec: 0, durationSec: 0.3, gain: 0.7, pan: 0},
      {type: 'whoosh', timeSec: 1, durationSec: 0.3, gain: 0.7, pan: 0},
    ],
    2,
    48000
  );
  assert.deepEqual([...bufAgain.slice(0, 200)], [...buf.slice(0, 200)]);

  // Anchor placement: whoosh peak / riser end / impact attack on the frame.
  assert.ok(Math.abs(cueStartSec({type: 'whoosh', timeSec: 99, anchorFrame: 120, durationSec: 0.34}, 60) - 1.83) < 1e-9);
  assert.ok(Math.abs(cueStartSec({type: 'riser', timeSec: 99, anchorFrame: 120, durationSec: 0.95}, 60) - 1.05) < 1e-9);
  assert.equal(cueStartSec({type: 'impact', timeSec: 99, anchorFrame: 120}, 60), 2);
  assert.equal(cueStartSec({type: 'impact', timeSec: 0.5}, 60), 0.5); // legacy path

  // Density: at most 1 cut SFX per 4-5s; non-cut cues pass through.
  const dense = [
    {type: 'whoosh' as const, timeSec: 0},
    {type: 'whoosh' as const, timeSec: 2},
    {type: 'ui_tap' as const, timeSec: 2.1},
    {type: 'impact' as const, timeSec: 5},
    {type: 'whoosh' as const, timeSec: 9},
  ];
  assert.equal(validateSfxDensity(dense).ok, false);
  const capped = capSfxDensity(dense);
  assert.deepEqual(capped.map((c) => `${c.type}@${c.timeSec}`), ['whoosh@0', 'ui_tap@2.1', 'impact@5']);
  assert.equal(validateSfxDensity(capped).ok, true);

  // Chime from declared key; C preserves the legacy C6.
  assert.ok(Math.abs(chimeFreqForKey('C') - 1046.5) < 0.1);
  assert.ok(Math.abs(chimeFreqForKey('A minor') - 1760) < 0.1);
  assert.ok(chimeFreqForKey('Eb major') > chimeFreqForKey('C'));
  assert.throws(() => chimeFreqForKey('H major'));

  // Music-as-master defaults with ducking parameters exported.
  assert.equal(SFX_DEFAULTS.musicAsMaster, true);
  assert.equal(SFX_DEFAULTS.mode, 'music-as-master');
  assert.ok(SFX_DEFAULTS.ducking.reductionDb >= -10 && SFX_DEFAULTS.ducking.reductionDb <= -6);
  assert.ok(SFX_DEFAULTS.density.minGapSec >= 4 && SFX_DEFAULTS.density.minGapSec <= 5);
});

const productionBoard = (): StoryboardDoc => {
  const board = referenceStyleBoard();
  board.production = {
    version: 1,
    objective: 'Prove the team workflow ships a launch film',
    audience: 'Coding-agent users',
    message: 'One shape, every studio',
    team: [
      {role: 'producer', owner: 'producer hat'},
      {role: 'director'},
      {role: 'storyboard-artist'},
      {role: 'motion-designer'},
      {role: '3d-artist'},
      {role: 'sound-designer'},
      {role: 'editor'},
      {role: 'qa'},
    ],
    assignments: [
      {sceneId: 's1-pill', lead: 'motion-designer', support: ['director', 'sound-designer']},
      {sceneId: 's2-void-swap', lead: '3d-artist', support: ['editor']},
      {sceneId: 's3-crash-hold', lead: 'editor', support: ['qa', 'producer']},
    ],
    gates: [
      {id: 'gate-1-stills', status: 'approved', evidence: 'out/preflight/grid.png', approvedBy: 'director'},
      {id: 'gate-2-draft', status: 'pending'},
      {id: 'final-qa', status: 'pending'},
    ],
    deliverables: [
      {path: 'out/final.mp4', kind: 'master'},
      {path: 'out/final.gif', kind: 'preview'},
    ],
    audio: {mode: 'music+sfx', musicPath: 'out/music.wav', cuesPath: 'src/sfx-cues.json', loudnessLufs: -14, truePeakDbtp: -1},
  };
  return board;
};

test('Storyboard production: valid team board passes, absent block unchanged', () => {
  const res = validateStoryboard(productionBoard());
  assert.equal(res.valid, true, res.errors.join('; '));
  const bare = referenceStyleBoard();
  assert.equal(validateStoryboard(bare).valid, true);
});

test('Storyboard production: team, assignment, gate, deliverable and audio rules fail loudly', () => {
  const missingRole = productionBoard();
  missingRole.production!.team = missingRole.production!.team.filter((m) => m.role !== 'qa');
  assert.ok(validateStoryboard(missingRole).errors.some((e) => e.includes("role 'qa' exactly once")));

  const dupRole = productionBoard();
  dupRole.production!.team[7] = {role: 'producer'};
  assert.ok(validateStoryboard(dupRole).errors.some((e) => e.includes("role 'producer' exactly once")));

  const uncovered = productionBoard();
  uncovered.production!.assignments = uncovered.production!.assignments.slice(0, 2);
  assert.ok(validateStoryboard(uncovered).errors.some((e) => e.includes("cover scene 's3-crash-hold' exactly once")));

  const leadInSupport = productionBoard();
  leadInSupport.production!.assignments[0].support = ['motion-designer'];
  assert.ok(validateStoryboard(leadInSupport).errors.some((e) => e.includes('must not also appear in support')));

  const gateOrder = productionBoard();
  gateOrder.production!.gates = [
    {id: 'gate-1-stills', status: 'pending'},
    {id: 'gate-2-draft', status: 'approved', evidence: 'out/draft.mp4'},
    {id: 'final-qa', status: 'pending'},
  ];
  assert.ok(validateStoryboard(gateOrder).errors.some((e) => e.includes('approved out of order')));

  const gateIds = productionBoard();
  gateIds.production!.gates = [...gateIds.production!.gates].reverse();
  assert.ok(validateStoryboard(gateIds).errors.some((e) => e.includes('gates must be exactly')));

  const noEvidence = productionBoard();
  delete noEvidence.production!.gates[0].evidence;
  assert.ok(validateStoryboard(noEvidence).errors.some((e) => e.includes('declares no evidence')));

  const badDeliverable = productionBoard();
  badDeliverable.production!.deliverables = [{path: '/tmp/final.mp4'}];
  const badRes = validateStoryboard(badDeliverable);
  assert.ok(badRes.errors.some((e) => e.includes('relative path')));
  const noMp4 = productionBoard();
  noMp4.production!.deliverables = [{path: 'out/final.gif'}];
  assert.ok(validateStoryboard(noMp4).errors.some((e) => e.includes('at least one .mp4')));

  const silent = productionBoard();
  silent.production!.audio = {mode: 'silent'};
  assert.ok(validateStoryboard(silent).errors.some((e) => e.includes('mode is silent')));

  const badMode = productionBoard();
  badMode.production!.audio = {mode: 'loud' as never};
  assert.ok(validateStoryboard(badMode).errors.some((e) => e.includes('production.audio.mode')));

  const badVersion = productionBoard();
  badVersion.production!.version = 2 as never;
  assert.ok(validateStoryboard(badVersion).errors.some((e) => e.includes('production.version must be 1')));
});
