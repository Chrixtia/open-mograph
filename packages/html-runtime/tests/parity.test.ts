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
  }
});

test('open-mograph-html.min.js exists and stays compact (< 15 KB gzipped)', () => {
  const bundlePath = path.resolve(import.meta.dirname, '../../../dist/open-mograph-html.min.js');
  assert.equal(fs.existsSync(bundlePath), true, `Missing bundle at ${bundlePath}`);
  const raw = fs.readFileSync(bundlePath);
  const gz = zlib.gzipSync(raw);
  assert.ok(gz.byteLength < 15 * 1024, `Gzip bundle too large: ${gz.byteLength} bytes`);
});
