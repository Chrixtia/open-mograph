import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AE_EASE,
  evalAnticipation,
  evalMorphBox,
  evalSpringTrack,
  lerpHexColor,
} from '../src/math.js';
import {evalCameraRig3D} from '../src/camera3d.js';
import {resolveBlurFilterMode} from '../src/motion-blur.js';
import {COLOR_GRADES, getColorGradeStyle} from '../src/ae-fx.js';
import {computeAutoFitFontSize} from '../src/typography.js';
import {interpolateSvgPath} from '../src/dataviz.js';
import {verifySceneTimeline, verifyViewportVisibility} from '../src/verifier.js';
import {validateStoryboard} from '../src/storyboard.js';
import {
  encodeWav16Stereo,
  extractSfxCuesFromCamera,
  synthesizeSfxBuffer,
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

