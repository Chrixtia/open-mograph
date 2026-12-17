import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import * as EngineMath from '@open-mograph/engine/math';
import * as EngineCam from '@open-mograph/engine/camera3d';
import * as HtmlRuntime from '../src/runtime.js';

test('html-runtime matches @open-mograph/engine pure math to < 1e-6 across tracks & camera rigs', () => {
  const kf = [
    {frame: 0, value: 0, mode: 'stop' as const},
    {frame: 25, value: 180},
    {frame: 60, value: 420, mode: 'stop' as const},
  ];
  const moves = [
    {s: 0, e: 45, dx: 240, dy: -80, zoomFactor: 1.4, ez: EngineMath.AE_EASE.aeFlowTail},
    {s: 30, e: 90, dx: -120, dry: 10, zoomFactor: 0.9, ez: EngineMath.AE_EASE.aeFlowMid},
  ];

  const morphKf = [
    {frame: 0, x: 0, y: 0, width: 200, height: 50, radius: 25, bg: '#0A0A0D', mode: 'stop' as const, easing: EngineMath.AE_EASE.aeFlowMid},
    {frame: 90, x: 100, y: -40, width: 640, height: 240, radius: 32, bg: '#FFFFFF', mode: 'stop' as const},
  ];

  for (let f = 0; f <= 90; f += 7) {
    const a = EngineMath.evalTrack(f, kf);
    const b = HtmlRuntime.evalTrack(f, kf);
    assert.ok(Math.abs(a - b) < 1e-6);

    const sa = EngineMath.evalSpringTrack(f, kf).value;
    const sb = HtmlRuntime.evalSpringTrack(f, kf).value;
    assert.ok(Math.abs(sa - sb) < 1e-6);

    const ca = EngineCam.evalCameraRig3D(f, moves, {}, {autoBank: true});
    const cb = HtmlRuntime.evalCameraRig3D(f, moves, {}, {autoBank: true});
    assert.ok(Math.abs(ca.state.x - cb.state.x) < 1e-6);
    assert.ok(Math.abs(ca.state.zoom - cb.state.zoom) < 1e-6);

    const fTargets = [
      {frame: 0, x: -120, y: 60, zoom: 1.75},
      {frame: 45, x: 160, y: -30, zoom: 2.25},
      {frame: 90, x: 0, y: 0, zoom: 1.4},
    ];
    const fa = EngineCam.evalFollowCamera2D(f, fTargets, {autoBank: true});
    const fb = HtmlRuntime.evalFollowCamera2D(f, fTargets, {autoBank: true});
    assert.ok(Math.abs(fa.state.x - fb.state.x) < 1e-6);
    assert.ok(Math.abs(fa.state.zoom - fb.state.zoom) < 1e-6);

    const ma = EngineMath.evalMorphBox(f, morphKf);
    const mb = HtmlRuntime.evalMorphBox(f, morphKf);
    assert.ok(Math.abs(ma.width - mb.width) < 1e-6);
    assert.ok(Math.abs(ma.height - mb.height) < 1e-6);
    assert.equal(ma.bg, mb.bg);
  }
});

test('open-mograph-html.min.js exists and stays compact (< 15 KB gzipped)', () => {
  const bundlePath = path.resolve(import.meta.dirname, '../../../dist/open-mograph-html.min.js');
  assert.equal(fs.existsSync(bundlePath), true, `Missing bundle at ${bundlePath}`);
  const raw = fs.readFileSync(bundlePath);
  const gz = zlib.gzipSync(raw);
  assert.ok(gz.byteLength < 15 * 1024, `Gzip bundle too large: ${gz.byteLength} bytes`);
});
