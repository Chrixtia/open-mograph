// Script wiring tests only. These mocks cannot validate AE's importer or renderer.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const jsx = readFileSync(new URL('../vfx/ae/Build Studies.jsx', import.meta.url), 'utf8');

function exercise({moving = false, legacy = false, missing, failImport = false, badRate = false} = {}) {
  const alerts = [], events = [], comps = {}, imports = [];
  class File {
    constructor(name) {
      this.parent = {fsName: '/demo'};
      this.fsName = name;
      this.exists = name.endsWith('sequences.txt') ? moving : name !== missing;
    }
  }
  class ImportOptions {
    constructor(file) { this.file = file; }
  }
  const project = {
    importFile({file, sequence}) {
      if (failImport) throw new Error('Unsupported input');
      const png = file.fsName.endsWith('.png');
      const mainSource = {hasAlpha: png, isStill: png && !sequence};
      const item = {mainSource, sequence, file, width:1080, height:1080, duration:4,
        get frameRate() { return mainSource.conformFrameRate ?? (badRate ? 30 : 60); }};
      imports.push(item);
      return item;
    },
    items: {
      addFolder: name => ({name}),
      addComp: (name, width, height, aspect, duration, fps) => {
        const stack = [];
        const layers = {add(source) {
          const layer = {source};
          if (!legacy) layer.setTrackMatte = (m, t) => {
            layer.matte = m;
            layer.trackMatteType = t;
          };
          stack.unshift(layer);
          return layer;
        }};
        return comps[name] = {width, height, aspect, duration, fps, layers, stack, openInViewer() {}};
      },
    },
  };
  vm.runInNewContext(jsx, {
    app: {
      project,
      beginUndoGroup: () => events.push('begin'),
      endUndoGroup: () => events.push('end'),
    },
    $: {fileName: '/demo/Build Studies.jsx'}, File, ImportOptions, alert: (s) => alerts.push(s),
    AlphaMode: {STRAIGHT: 'straight'}, TrackMatteType: {ALPHA_INVERTED: 'inverse'},
    BlendingMode: {ADD: 'add'},
  });
  return {alerts, events, comps, imports};
}

for (const moving of [false, true]) {
  test('AE script wiring for ' + (moving ? 'numbered sequences' : 'still layers'), () => {
    const {alerts, events, comps, imports} = exercise({moving, legacy: !moving});
    assert.deepEqual(alerts, []);
    assert.deepEqual(events, ['begin', 'end']);
    assert.equal(imports.length, 23);
    assert.equal(imports.filter(i => i.sequence).length, moving ? 9 : 0);
    for (const {sequence, mainSource} of imports) {
      if (sequence) assert.equal(mainSource.conformFrameRate, 60);
      if (mainSource.hasAlpha) {
        assert.equal(mainSource.alphaMode, 'straight');
        assert.equal(mainSource.invertAlpha, false);
      }
    }
    assert.equal(Object.keys(comps).length, 6);
    for (const c of Object.values(comps)) {
      assert.deepEqual([c.width, c.height, c.aspect, c.duration, c.fps], [1080, 1080, 1, 4, 60]);
    }
    const visible = name => comps[name + ' / Composite'].stack.filter(l => l.enabled);
    for (const [name, paths, frame] of [
      ['Lift / Composite',['Lift / chroma-444','Lift / chroma-420'],120],
      ['Sounding / Composite',['Sounding / once','Sounding / twice'],45],
      ['Iris / Lighting at frame 56',['Iris / depth','Iris / normals'],56],
    ]) {
      const comp = comps[name];
      assert.equal(comp.time, frame / 60);
      for (const source of paths) {
        const layer = comp.stack.find(l => l.source.name === source);
        assert.ok(layer && !layer.enabled && !layer.source.sequence);
        const limit = moving && frame !== 56;
        assert.equal(layer.inPoint, limit ? frame / 60 : 0);
        assert.equal(layer.outPoint, limit ? (frame + 1) / 60 : 4);
      }
    }
    assert.deepEqual(visible('Lift').map(l => l.source.name), ['Lift / light', 'Lift / recovered', 'Lift / valley']);
    assert.equal(visible('Lift')[0].blendingMode, 'add');
    assert.deepEqual(visible('Sounding').map(l => l.source.name),
      ['Sounding / spray', 'Sounding / water', 'Sounding / whale', 'Sounding / sky']);
    const [water, whale] = comps['Sounding / Inverted alpha'].stack;
    assert.equal(water.enabled, false);
    if (moving) assert.equal(whale.matte, water);
    assert.equal(whale.trackMatteType, 'inverse');
  });
}
test('AE script checks the complete sequence before adding project items', () => {
  const {events, alerts, imports} = exercise({moving:true, missing:'/demo/Sounding/whale/0085.png'});
  assert.match(alerts[0], /whale\/0085/);
  assert.deepEqual(events, []);
  assert.deepEqual(imports, []);
});
test('missing diagnostic still leaves the AE project untouched', () => {
  const {events, alerts, imports} = exercise({missing:'/demo/Lift/chroma-420.png'});
  assert.match(alerts[0], /chroma-420/);
  assert.deepEqual(events, []);
  assert.deepEqual(imports, []);
});
test('AE script closes the undo group after an import failure', () => {
  const {events, alerts} = exercise({failImport:true});
  assert.deepEqual(events, ['begin', 'end']);
  assert.match(alerts[0], /Unsupported input/);
});

test('AE script reports a misinterpreted reference before placing layers', () => {
  const {events, alerts, comps} = exercise({badRate:true});
  assert.deepEqual(events, ['begin', 'end']);
  assert.match(alerts[0], /60 fps for Lift\/reference/);
  assert.deepEqual(comps, {});
});

const inspector = readFileSync(new URL('../../skills/open-mograph/scripts/inspect-shot.jsx', import.meta.url), 'utf8');

// Top-level public scripting interfaces only. A real viewer and importer require After Effects.
function report({version = '25.2', noComp = false} = {}) {
  let text = '', visible = false;
  const alerts = [];
  class Window {
    add(kind, bounds, message, options) {
      if (kind === 'edittext') {
        assert.equal(options.readonly, true);
        text = message;
      }
      return {};
    }
    show() { visible = true; }
  }
  class Layer {
    constructor(index, name, params = {}) { Object.assign(this, {index, name}, params); }
    activeAtTime(t) { return t === .75 && !this.isTrackMatte; }
    property(k) { return this.groups?.[k]; }
  }
  class LightLayer extends Layer {}
  class CameraLayer extends Layer {}
  class ThreeDModelLayer extends Layer {}
  class CompItem {}
  const props = (...items) => ({numProperties:items.length, property: i => items[i - 1]});
  const camera = new CameraLayer(1, 'Camera', {groups:{'ADBE Camera Options Group':props(
    {name: 'Zoom', matchName: 'ADBE Camera Zoom', valueAtTime: (t, pre) => t === .75 && !pre ? 1750 : 0},
  )}});
  const water = new Layer(3, 'Water', {isTrackMatte:true});
  const light = new LightLayer(2, 'Sky', {lightType:21, groups:{'ADBE Light Options Group':props(
    {name:'Intensity', matchName:'ADBE Light Intensity', valueAtTime:()=>65},
    {name:'Unsupported', matchName:'not available', valueAtTime:()=>{throw new Error('Old host');}},
  )}});
  const whale = new Layer(4, 'Whale', {hasTrackMatte:true, trackMatteType:12,
    ...(parseFloat(version) < 23 ? {} : {trackMatteLayer:water}), effectsActive:true,
    groups:{'ADBE Effect Parade':props(
      {name:'Original', matchName:'Keylight 906', enabled:true},
      {name:'Suppression', matchName:'ADBE Spill2', enabled:false},
    )},
    source:{name:'whale.png', mainSource:{isStill:true, hasAlpha:true, alphaMode:4}}});
  const model = new ThreeDModelLayer(5, 'Camera body', {threeDLayer:true});
  const layers = [camera, light, water, whale, model].map(l => Object.freeze(l));
  const activeItem = Object.freeze(Object.assign(new CompItem(), {
    time:.75, duration:4, frameRate:60, pixelAspect:1, width:1080, height:1080, activeCamera:camera,
    name:'Sample', renderer:'Advanced 3D', motionBlur:true, shutterAngle:180, shutterPhase:-90,
    numLayers:layers.length, layer:i=>layers[i-1],
  }));
  const project = Object.freeze({bitsPerChannel:32, workingSpace:'sRGB', linearizeWorkingSpace:true,
    linearBlending:false, activeItem:noComp ? null : activeItem});
  vm.runInNewContext(inspector, {
    app: Object.freeze({version, project}), CompItem, Window, LightLayer, CameraLayer,
    ...(parseFloat(version) < 24.4 ? {} : {ThreeDModelLayer}), alert:message=>alerts.push(message),
    LightType:{ENVIRONMENT:21}, TrackMatteType:{ALPHA_INVERTED:12}, AlphaMode:{STRAIGHT:4},
  });
  return {text, visible, alerts};
}

test('shot report describes footage, ordered effects, light, camera and matte without editing the project', () => {
  const {text, alerts, visible} = report();
  assert.deepEqual(alerts, []);
  assert.ok(visible);
  for (const expected of ['relative frame 45', 'Advanced 3D  /  32 bpc', 'linearize on', 'linear blending off',
    'Zoom 1750', 'light ENVIRONMENT', 'Intensity 65', 'ALPHA_INVERTED from #3 Water', 'alpha STRAIGHT',
    '3D model', 'Original [Keylight 906, on] > Suppression [ADBE Spill2, off]']) {
    assert.ok(text.includes(expected), expected);
  }
  assert.doesNotMatch(text, /Unsupported|Some settings are unavailable/);
});
test('shot report handles legacy adjacent mattes and an empty viewer', () => {
  const {text} = report({version:'22.6'});
  assert.ok(text.includes('ALPHA_INVERTED from #3 Water'));
  assert.doesNotMatch(text, /Some settings are unavailable/);
  const none = report({noComp:true});
  assert.equal(none.visible, false);
  assert.match(none.alerts[0], /Open the composition/);
});
