import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import vm from 'node:vm';
import * as Vfx from '@open-mograph/engine/vfx';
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

test('open-mograph-html.min.js exists and stays compact (< 16 KiB gzipped)', () => {
  const bundlePath = path.resolve(import.meta.dirname, '../../../dist/open-mograph-html.min.js');
  assert.equal(fs.existsSync(bundlePath), true, `Missing bundle at ${bundlePath}`);
  const raw = fs.readFileSync(bundlePath);
  const gz = zlib.gzipSync(raw);
  // ANIM-03 adds the complete graph editor (~1.2 KiB compressed); retain a tight cap.
  assert.ok(gz.byteLength < 16 * 1024, `Gzip bundle too large: ${gz.byteLength} bytes`);
});

test('a Canvas contact uses the same 48 kHz take as the CLI, independently of device rate', async () => {
  const {synthesizeSfxBuffer} = await import('@open-mograph/engine/sfx');
  const channels: Float32Array[] = [];
  let started = false;
  const device = {
    sampleRate: 44100,
    createBuffer(count: number, length: number, rate: number) {
      assert.equal(rate, 48000);
      for (let i = 0; i < count; i++) channels.push(new Float32Array(length));
      return {getChannelData: (i: number) => channels[i]};
    },
    createBufferSource: () => ({connect() {}, start() { started = true; }}),
  };
  HtmlRuntime.triggerWebAudioSfx(device as unknown as AudioContext, 'paper', 0.46);
  const expected = synthesizeSfxBuffer([{type: 'paper', gain: 0.46, timeSec: 0, seed: 0}], 0.32);
  assert.equal(started, true);
  assert.equal(channels.length, 2);
  assert.ok(expected.every((v, i) => v === channels[i % 2][Math.floor(i / 2)]));
});

test('WebM capture catches up to the sound clock when painting is slower than the requested fps', async t => {
  let now = 0, stopped = 0;
  const frames: number[] = [];
  const original = Object.getOwnPropertyDescriptors(globalThis);
  for (const key of ['requestAnimationFrame', 'cancelAnimationFrame', 'MediaRecorder']) {
    t.after(() => {
      if (original[key]) Object.defineProperty(globalThis, key, original[key]);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  Object.assign(globalThis, {
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    MediaRecorder: class {
      static isTypeSupported() {return true;}
      onstop!: () => void;
      start() {}
      stop() {stopped = now; this.onstop();}
    },
  });
  t.mock.method(performance, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', (fn: () => void, delay: number) => {
    now += delay;
    queueMicrotask(fn);
    return 0;
  });
  const canvas = {
    getContext: () => ({save() {}, restore() {}}),
    captureStream: () => ({getTracks: () => []}),
  } as unknown as HTMLCanvasElement;
  const stage = HtmlRuntime.createMotionStage({
    canvas, fps: 60, durationInFrames: 60,
    renderFrame(_, f) {frames.push(f); now += 40;},
  });
  stage.pause();
  frames.length = 0;
  now = 0;
  await stage.exportWebM();
  assert.equal(frames[0], 0);
  assert.ok(frames.at(-1)! >= 57);
  assert.ok(stopped >= 1000 && stopped <= 1040, 'recorded ' + stopped + 'ms for 1s of sound');
  assert.equal(stage.isPlaying(), false);
  stage.destroy();
});

test('the browser bundle exposes the same key, matte, depth and over chain as the engine', () => {
  const scope = {} as {OpenMograph: typeof Vfx};
  const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../../dist/open-mograph-html.min.js'), 'utf8');
  vm.runInNewContext(src, scope);
  const example = (fx: typeof Vfx) => {
    const bytes = new Uint8Array([12, 234, 12, 255, 90, 166, 90, 255]);
    const bg = fx.decodeRgba(new Uint8Array([0, 0, 248, 255, 220, 80, 23, 255]));
    const fg = fx.keyScreen(bytes, {screen: [12, 234, 12]});
    const fogged = fx.depthFog(fg, 0.7, 0.13, [255, 120, 64]);
    return Array.from(fx.encodeRgba(fx.overLinear(fx.trackMatte(fogged, bg), bg)));
  };
  assert.deepEqual(example(scope.OpenMograph), example(Vfx));
  assert.deepEqual(example(HtmlRuntime), example(Vfx));
});

test('keyframe graph engine, HTML module and packaged browser bundle agree on independently known samples', () => {
  const graph = {version: 1, keys: [{frame: 0, value: [0,0]}, {frame: 10, value: [100,0]}],
    segments: [{mode: 'spatial-bezier', outOffset: [0,100], inOffset: [0,100], timing: 'linear'}]};
  const expected = {frame: 5, value: [50,75], velocity: [15,0], speed: 15, discontinuous: false};
  const evaluator = HtmlRuntime.compileKeyframeGraph(graph);
  assert.deepEqual(evaluator.sample(5), expected);
  const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../../dist/open-mograph-html.min.js'), 'utf8');
  const scope = vm.createContext({});
  vm.runInContext(src, scope);
  // Parse in the bundle's realm, just as a browser reads a JSON graph.
  const result = vm.runInContext(`JSON.stringify(OpenMograph.compileKeyframeGraph(JSON.parse(${JSON.stringify(JSON.stringify(graph))})).sample(5))`, scope);
  assert.deepEqual(JSON.parse(result), expected);
  assert.throws(() => vm.runInContext('OpenMograph.compileKeyframeGraph({version: 2, keys: [], segments: []})', scope), /version/);
});

test('motion path arc-length mapping and roving ship in the minified HTML bundle', () => {
  const graph = {version:1, keys:[{frame:0,value:[0,0]},{frame:10,value:[100,0]}],
    segments:[{mode:'spatial-bezier',outOffset:[0,100],inOffset:[0,100],timing:'linear'}]};
  const evaluator = HtmlRuntime.compileMotionPath(graph);
  assert.ok(Math.abs(evaluator.length-200)<1e-7);
  const expected=evaluator.sampleFrame(5);
  assert.ok(Math.abs(expected.position[0]-50)<1e-7&&Math.abs(expected.position[1]-75)<1e-7);
  assert.ok(Math.abs(expected.speed-20)<1e-7);
  const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../../dist/open-mograph-html.min.js'), 'utf8');
  const scope = vm.createContext({});vm.runInContext(src,scope);
  const expression=`OpenMograph.compileMotionPath(JSON.parse(${JSON.stringify(JSON.stringify(graph))})).sampleFrame(5)`;
  assert.deepEqual(JSON.parse(vm.runInContext(`JSON.stringify(${expression})`,scope)),expected);
  const roving={version:1,keys:[{frame:0,value:[0,0]},{frame:5,value:[30,0]},{frame:10,value:[100,0]}],segments:[{mode:'linear'},{mode:'linear'}]};
  const moved=vm.runInContext(`JSON.stringify(OpenMograph.roveMotionPath(JSON.parse(${JSON.stringify(JSON.stringify(roving))}),[1]))`,scope);
  assert.deepEqual(JSON.parse(moved).graph.keys.map((k:{frame:number})=>k.frame),[0,3,10]);
});


test('packaged motion path resolves an asymmetric reversal without inventing a heading', () => {
  const graph={version:1,keys:[{frame:0,value:[1,0]},{frame:10,value:[4,0]}],
    segments:[{mode:'spatial-bezier',outOffset:[-2,0],inOffset:[-4,0],timing:'linear'}]};
  const src=fs.readFileSync(path.resolve(import.meta.dirname,'../../../dist/open-mograph-html.min.js'),'utf8');
  const scope=vm.createContext({});vm.runInContext(src,scope);
  const result=JSON.parse(vm.runInContext(`JSON.stringify(OpenMograph.compileMotionPath(JSON.parse(${JSON.stringify(JSON.stringify(graph))})).sampleFrame(2))`,scope));
  assert.ok(Math.abs(result.parameter-1/3)<1e-10&&Math.abs(result.position[0])<1e-10);
  assert.equal(result.tangent,null);assert.equal(result.velocity,null);assert.equal(result.angleDegrees,null);
  assert.deepEqual(result,HtmlRuntime.compileMotionPath(graph).sampleFrame(2));
});

test('keyframe edits and stagger ship in the minified bundle and match independent fixture', () => {
  const fixture = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname,'../../../skills/open-mograph/references/keyframe-edit-example.json'),'utf8'));
  const src=fs.readFileSync(path.resolve(import.meta.dirname,'../../../dist/open-mograph-html.min.js'),'utf8');
  const scope=vm.createContext({});vm.runInContext(src,scope);
  const result=JSON.parse(vm.runInContext(`const fixture=JSON.parse(${JSON.stringify(JSON.stringify(fixture))});const edited=OpenMograph.editKeyframeGraph(fixture.graph,fixture.operations);JSON.stringify({edited,stagger:OpenMograph.staggerKeyframeGraphs([edited,edited],3),samples:fixture.samples.map(s=>OpenMograph.compileKeyframeGraph(edited).sample(s.frame))})`,scope));
  assert.deepEqual(result.edited,fixture.expected);assert.deepEqual(HtmlRuntime.editKeyframeGraph(fixture.graph,fixture.operations),fixture.expected);
  assert.deepEqual(result.stagger[1].keys.map((k:{frame:number})=>k.frame),[3,19,27,43]);
  assert.deepEqual(result.samples.map(({frame,value,velocity}:{frame:number;value:number[];velocity:number[]})=>({frame,value,velocity})),fixture.samples);
  assert.throws(()=>vm.runInContext('OpenMograph.editKeyframeGraph(fixture.graph,[{op:"move",indices:[1],frames:[20]}])',scope),/strictly increase/);
});
