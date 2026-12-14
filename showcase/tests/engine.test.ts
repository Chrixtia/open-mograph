import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evalTrackWithVelocity,
  handoffEnterToTarget,
  handoffExit,
  handoffExitVelocity,
} from '@open-mograph/curves';
import {
  computeDirectionalBlurParams,
  evalLockedOpticalZoom,
  projectWorldToScreen,
  toThreeCameraProps,
  type CameraState3D,
} from '@open-mograph/camera3d';
import {buildFontVariation, computeVelocityFontAxes} from '@open-mograph/fonts';

test('C1 through-velocity continuity: interior continuous knots stay non-zero and smooth; stop hits 0', () => {
  const track = [
    {frame: 0, value: 0, mode: 'stop' as const},
    {frame: 30, value: 300},
    {frame: 60, value: 750},
    {frame: 90, value: 900, mode: 'stop' as const},
  ];

  const at30 = evalTrackWithVelocity(30, track);
  const before30 = evalTrackWithVelocity(29.999, track);
  const after30 = evalTrackWithVelocity(30.001, track);

  assert.ok(at30.velocity > 5, `Expected non-zero velocity at frame 30, got ${at30.velocity}`);
  assert.ok(
    Math.abs(before30.velocity - after30.velocity) < 0.05,
    `Expected C1 continuity across frame 30: before=${before30.velocity}, after=${after30.velocity}`
  );

  const at60 = evalTrackWithVelocity(60, track);
  const before60 = evalTrackWithVelocity(59.999, track);
  const after60 = evalTrackWithVelocity(60.001, track);
  assert.ok(at60.velocity > 5, `Expected non-zero velocity at frame 60, got ${at60.velocity}`);
  assert.ok(Math.abs(before60.velocity - after60.velocity) < 0.05);

  const at90 = evalTrackWithVelocity(90, track);
  assert.equal(at90.value, 900);
  assert.ok(Math.abs(at90.velocity) < 1e-9, `Expected stop velocity 0, got ${at90.velocity}`);
});

test('Exponential optical zoom: midpoint equals geometric mean sqrt(s0 * s1)', () => {
  const res = evalLockedOpticalZoom(30, {
    s: 0,
    e: 60,
    fromFocus: {x: 0, y: 0},
    toFocus: {x: 0, y: 0},
    fromZoom: 1,
    toZoom: 4,
    ez: (t) => t,
  });

  assert.ok(
    Math.abs(res.zoom - 2.0) < 1e-6,
    `Expected geometric midpoint 2.0, got ${res.zoom}`
  );
});

test('Locked optical zoom: off-center world target holds screen center within < 0.01 px across 1x -> 5x zoom', () => {
  const viewport = {width: 1080, height: 1080};
  const target = {x: 320, y: -180, z: 0};

  for (let f = 0; f <= 60; f += 5) {
    const lz = evalLockedOpticalZoom(f, {
      s: 0,
      e: 60,
      fromFocus: {x: target.x, y: target.y},
      toFocus: {x: target.x, y: target.y},
      fromZoom: 1,
      toZoom: 5,
    });
    const state: CameraState3D = {
      x: lz.x,
      y: lz.y,
      z: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      zoom: lz.zoom,
      logZoom: Math.log(lz.zoom),
      focalLength: 1100,
      focusZ: 0,
    };
    const projected = projectWorldToScreen(target, state, viewport);
    const drift = Math.hypot(projected.x - viewport.width / 2, projected.y - viewport.height / 2);
    assert.ok(drift < 0.01, `Target drifted ${drift} px at frame ${f}`);
  }
});

test('Directional velocity blur: vector angle, shutter angle scaling, and resting threshold', () => {
  const p180 = computeDirectionalBlurParams(30, 40, 0, {shutterAngle: 180, gain: 0.5});
  assert.ok(Math.abs(p180.dirBlurPx - 12.5) < 1e-6);
  const expectedAngle = (Math.atan2(40, 30) * 180) / Math.PI;
  assert.ok(Math.abs(p180.angleDeg - expectedAngle) < 1e-6);
  assert.equal(p180.isDirActive, true);

  const p360 = computeDirectionalBlurParams(30, 40, 0, {shutterAngle: 360, gain: 0.5});
  assert.ok(Math.abs(p360.dirBlurPx - 25.0) < 1e-6);

  const rest = computeDirectionalBlurParams(0.1, 0.1, 0, {shutterAngle: 180, threshold: 0.35});
  assert.equal(rest.dirBlurPx, 0);
  assert.equal(rest.isDirActive, false);
});

test('CSS 3D <-> Three.js frustum parity: visible world span and projected coordinates match', () => {
  const viewport = {width: 1080, height: 1080};
  const ppu = 100;
  const state: CameraState3D = {
    x: 120,
    y: -60,
    z: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    zoom: 1.6,
    logZoom: Math.log(1.6),
    focalLength: 1100,
    focusZ: 0,
  };

  const three = toThreeCameraProps(state, viewport, ppu);
  const visibleHeightUnits =
    2 * three.position[2] * Math.tan((three.fov * Math.PI) / 360);
  const visibleHeightPx = visibleHeightUnits * ppu;
  const expectedHeightPx = viewport.height / state.zoom;

  assert.ok(
    Math.abs(visibleHeightPx - expectedHeightPx) < 1e-4,
    `Frustum height mismatch: three=${visibleHeightPx}, css=${expectedHeightPx}`
  );

  // Compare projected screen coordinates of world point (220, 40, 0)
  const pt = {x: 220, y: 40, z: 0};
  const cssProj = projectWorldToScreen(pt, state, viewport);
  const threeScreenX =
    viewport.width / 2 + ((pt.x / ppu - three.position[0]) / visibleHeightUnits) * viewport.height;
  const threeScreenY =
    viewport.height / 2 - ((-pt.y / ppu - three.position[1]) / visibleHeightUnits) * viewport.height;

  assert.ok(Math.abs(cssProj.x - threeScreenX) < 1e-4);
  assert.ok(Math.abs(cssProj.y - threeScreenY) < 1e-4);
});

test('Cross-scene velocity handoff: exit whip momentum flows continuously into incoming scene', () => {
  const durExit = 20;
  const deltaExit = -600;
  const power = 2.2;
  const vOut = handoffExitVelocity(durExit, deltaExit, power);

  const eps = 0.001;
  const xEnd = handoffExit(100, 100, durExit, deltaExit, power);
  const xPrev = handoffExit(100 - eps, 100, durExit, deltaExit, power);
  const numVOut = (xEnd - xPrev) / eps;
  assert.ok(Math.abs(numVOut - vOut) < 0.2, `Exit velocity mismatch: ${numVOut} vs ${vOut}`);

  const enterStart = handoffEnterToTarget(0, 0, 24, vOut, 600, 0);
  assert.ok(Math.abs(enterStart.velocity - vOut) < 1e-6);
  assert.equal(enterStart.value, 600);

  const enterEnd = handoffEnterToTarget(24, 0, 24, vOut, 600, 0);
  assert.equal(enterEnd.value, 0);
  assert.ok(Math.abs(enterEnd.velocity) < 1e-9);
});

test('Dynamic variable fonts: buildFontVariation clamping and velocity-coupled axis stretch', () => {
  const clamped = buildFontVariation({wght: 1200, wdth: 200, slnt: -18});
  assert.equal(clamped, "'wght' 1000, 'wdth' 151.0, 'slnt' -10.00");

  const rest = computeVelocityFontAxes(0, {wght: 600, wdth: 100, slnt: 0});
  assert.equal(rest.wght, 600);
  assert.equal(rest.wdth, 100);
  assert.equal(rest.slnt, 0);

  const whip = computeVelocityFontAxes(36, {wght: 600, wdth: 100, slnt: 0}, {
    speedRef: 36,
    maxWdthBoost: 36,
    maxWghtBoost: 220,
    maxSlnt: 9,
  });
  assert.equal(whip.wght, 820);
  assert.equal(whip.wdth, 136);
  assert.equal(whip.slnt, -9);
  assert.ok(whip.variationSettings.includes("'wdth' 136.0"));
});
