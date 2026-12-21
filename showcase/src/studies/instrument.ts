import * as T from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {box, disc, random, size, tau, type Pen} from './drawing';
import {Cadence as c} from './references/tokens.json';
import {bars, bpm} from './score.json';

export type InstrumentPose = {
  tilt: number;
  turn: number;
  roll: number;
  field: number;
  x: number;
  y: number;
  lower: number;
  light: number;
  dial: number;
  step: number;
  keys: number[];
  title: number;
};

const padX = (i: number) => (i % 2 ? 0.87 : -0.87);
const padY = (i: number) => (i < 2 ? 0.015 : -1.665);

// Coordinates on the silkscreen, in hundredths of one model unit.
function paintFace(ctx: Pen) {
  ctx.scale(4, 4);
  ctx.translate(200, 275);
  // Soft occlusion in the machined recesses.
  ctx.shadowColor = '#000b';
  ctx.shadowOffsetX = 7;
  ctx.shadowOffsetY = 15;
  ctx.shadowBlur = 36;
  for (let i = 0; i < 4; i++) box(ctx, c.ink, 100 * padX(i) - 81, -100 * padY(i) - 77, 162, 154, 21);
  disc(ctx, c.ink, 106, -181, 55);
  ctx.shadowColor = 'transparent';

  ctx.fillStyle = c.ink;
  for (let i = 0; i < 4; i++) {
    const h = [15, 26, 22, 11][i];
    box(ctx, c.ink, -168 + i * 6.7, -233 - h / 2, 4.9, h, 2);
  }
  ctx.font = '820 30px "' + c.print + '"';
  ctx.letterSpacing = '-1.6px';
  ctx.fillText('Cadence', -138, -222);
  ctx.font = '700 8px "' + c.legend + '"';
  ctx.letterSpacing = '0.7px';
  ctx.fillText('VOLUME', 90, -105);
  for (let i = 0; i <= 40; i++) {
    ctx.save();
    ctx.translate(106, -181);
    ctx.rotate(((i - 20) * tau) / 50);
    box(ctx, c.ink, -0.68, -71, 1.36, i % 5 ? 3.2 : 7.5);
    ctx.restore();
  }
  for (let i = 0; i < 13; i++) {
    box(ctx, c.ink, -164 + i * 6.1, 249, 3, 11, 1.5);
  }
  ctx.fillText('PATTERN', -60, 258);
}

// Bright contours are large enough to read in the wide shot. The indices
// and names are only intended to resolve in close-up.
function paintPad(ctx: Pen, i: number) {
  ctx.scale(4, 4);
  ctx.translate(80, 75);
  const ink = '#ffffff';
  ctx.fillStyle = ink;
  ctx.font = '600 8px "' + c.legend + '"';
  ctx.letterSpacing = '0.7px';
  ctx.fillText('0' + (i + 1), -59, -49);
  ctx.textAlign = 'right';
  ctx.fillText(['KICK', 'SNARE', 'HAT', 'CLAP'][i], 59, 55);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.2;
  if (i === 0) {
    for (const r of [12, 24]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
      ctx.stroke();
    }
    disc(ctx, ink, 0, 0, 3.3);
  }
  if (i === 1) {
    for (let n = -2; n <= 2; n++) {
      ctx.beginPath();
      ctx.moveTo(n * 10 - 9, 20);
      ctx.lineTo(n * 10 + 9, -20);
      ctx.stroke();
    }
  }
  if (i === 2) {
    for (const y of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(-29, y + 10);
      ctx.lineTo(0, y - 10);
      ctx.lineTo(29, y + 10);
      ctx.stroke();
    }
  }
  if (i === 3) {
    for (let j = -3; j <= 3; j++) {
      const h = [15, 25, 49, 27, 42, 25, 15][j + 3];
      box(ctx, ink, j * 8 - 2.3, -h / 2, 4.6, h, 2);
    }
  }
}

function paintDisplay(ctx: Pen, step: number, keys: number[]) {
  ctx.fillStyle = c.accent;
  ctx.font = '700 140px "' + c.legend + '"';
  ctx.letterSpacing = '-12px';
  ctx.fillText(String(bpm), 22, 161);
  ctx.font = '700 35px "' + c.legend + '"';
  ctx.letterSpacing = '0px';
  ctx.fillText('BPM', 267, 110);
  for (let x = 0; x < 28; x++) {
    const amp = Math.cos(x * 0.25 + step * 0.47) ** 2;
    const height = Math.round(1 + amp * (2 + keys[x % 4] * 4) + Math.sin(x * 0.55 + step) ** 2);
    for (let y = -height; y <= height; y++) {
      box(ctx, c.accent, 371 + x * 12, 113 + y * 11, 9, 9, 1);
    }
  }
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 16; x++) {
      const selected = x === step % 16;
      const active = bars[Math.floor(step / 16)][y].includes(x);
      box(ctx, selected ? c.accent : active ? '#7da449' : '#28352c', 31 + x * 42, 222 + y * 30, 36, 21, 3);
    }
}

// The broad faces stay flat while the smaller edge radius catches a rim light.
// This also works on the thin aluminium plates where a box fillet would pinch.
function shell(w: number, h: number, d: number, r: number, bevel: number) {
  const contour = new T.Shape();
  const a = w / 2 - r,
    b = h / 2 - r;
  const path = [
    [a, b],
    [-a, b],
    [-a, -b],
    [a, -b],
  ];
  path.forEach(([x, y], i) => contour.absarc(x, y, r - bevel, (i * tau) / 4, ((i + 1) * tau) / 4, false));
  contour.closePath();
  const geo = new T.ExtrudeGeometry(contour, {
    depth: d - 2 * bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 7,
  }).translate(0, 0, bevel - d / 2);
  // Analytic normals keep a clean line of light around the rolled edge,
  // without bending the flat top or increasing tessellation everywhere.
  const {position, normal} = geo.attributes;
  const outside = (x: number, limit: number) => x - T.MathUtils.clamp(x, -limit, limit);
  const n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    const x = outside(position.getX(i), a),
      y = outside(position.getY(i), b);
    const t = Math.max(0, 1 - (r - bevel) / Math.hypot(x, y));
    n.set(t * x, t * y, outside(position.getZ(i), d / 2 - bevel)).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}

function finish() {
  const rand = random(400);
  const pixels = new Uint8Array(384 * 384 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const grain = 215 + 40 * rand();
    pixels[i] = pixels[i + 1] = pixels[i + 2] = grain;
    pixels[i + 3] = 255;
  }
  const map = new T.DataTexture(pixels, 384, 384);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function knob() {
  // True longitudinal flutes, so the silhouette also turns in the light.
  const segments = 240;
  const geo = new T.CylinderGeometry(0.496, 0.496, 0.262, segments, 1, true);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const r = (i % (segments + 1)) % 3 === 1 ? 0.964 : 1;
    p.setXYZ(i, r * p.getX(i), p.getY(i), r * p.getZ(i));
  }
  geo.computeVertexNormals();
  return geo.rotateX(Math.PI / 2);
}

export function instrument(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true, preserveDrawingBuffer: true});
  renderer.setSize(size, size, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 80);
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const reflections = pmrem.fromScene(room, 0.03);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.4;
  room.dispose();
  pmrem.dispose();
  const textures: T.Texture[] = [];
  function material(color: string, roughness: number, metalness = 0) {
    return new T.MeshStandardMaterial({color, roughness, metalness});
  }
  function mesh<M extends T.Material>(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    m: M,
    x: number,
    y: number,
    z: number
  ) {
    const part = new T.Mesh(geometry, m);
    part.castShadow = part.receiveShadow = !m.transparent;
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }
  function label(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    fn?: (ctx: Pen) => void
  ) {
    const art = document.createElement('canvas');
    art.width = Math.round(w * 400);
    art.height = Math.round(h * 400);
    const ctx = art.getContext('2d')!;
    fn?.(ctx);
    const map = new T.CanvasTexture(art);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    textures.push(map);
    const face = new T.MeshBasicMaterial({map, transparent: true, depthWrite: false});
    mesh(parent, new T.PlaneGeometry(w, h), face, x, y, z);
    return {map, face, ctx};
  }

  const rig = new T.Group(),
    body = new T.Group();
  scene.add(rig);
  rig.add(body);
  const metal = material(c.metal, 0.36, 0.64);
  metal.map = finish();
  textures.push(metal.map);
  const polished = material('#eeeae3', 0.2, 0.85);
  const graphite = material(c.key, 0.4, 0.45);
  const inlay = material('#0c0c0d', 0.63);
  const green = material('#b0f625', 0.41);
  green.emissive.set(c.accent).multiplyScalar(0.17);
  const lens = material('#071116', 0.34, 0.05);
  mesh(body, shell(4, 5.5, 0.27, 0.325, 0.086), metal, 0, 0, -0.135);
  mesh(body, shell(3.98, 5.48, 0.12, 0.32, 0.025), graphite, 0, 0, -0.308);
  mesh(body, shell(4, 5.5, 0.255, 0.325, 0.096), metal, 0, 0, -0.4775);
  label(body, 0, 0, 0.001, 4, 5.5, paintFace);

  // OLED glass, instrument dial and cut aluminium pointer.
  mesh(body, shell(2.02, 1.075, 0.063, 0.138, 0.03), graphite, -0.71, 1.563, 0.008);
  mesh(body, shell(1.975, 1.025, 0.072, 0.12, 0.027), lens, -0.71, 1.563, 0.02);
  const display = label(body, -0.71, 1.563, 0.057, 1.84, 0.9);
  const circle = (r: number, d: number) => new T.CylinderGeometry(r, r, d, 100).rotateX(Math.PI / 2);
  const dial = new T.Group();
  body.add(dial);
  dial.position.set(1.06, 1.81, 0);
  mesh(dial, circle(0.591, 0.06), polished, 0, 0, 0);
  mesh(dial, circle(0.565, 0.075), inlay, 0, 0, 0.016);
  mesh(dial, circle(0.51, 0.048), green, 0, 0, 0.073);
  mesh(dial, knob(), graphite, 0, 0, 0.221);
  mesh(dial, circle(0.487, 0.035), graphite, 0, 0, 0.352);
  mesh(dial, circle(0.456, 0.023), inlay, 0, 0, 0.371);
  mesh(dial, circle(0.445, 0.027), green, 0, 0, 0.379);
  mesh(dial, shell(0.055, 0.193, 0.008, 0.025, 0.003), inlay, 0, 0.291, 0.392);
  for (let x = 0; x < 2; x++) {
    const dx = x ? 1.788 : -1.788;
    mesh(body, circle(0.068, 0.012), graphite, dx, 2.49, 0.002);
    mesh(body, circle(0.053, 0.015), polished, dx, 2.49, 0.009);
    mesh(body, new T.BoxGeometry(0.068, 0.013, 0.009), graphite, dx, 2.49, 0.014).rotation.z = x
      ? 0.67
      : -0.71;
  }
  // Headphone jack, USB port and side transport buttons.
  for (const [r, mat, x] of [
    [0.2, graphite, 2],
    [0.157, polished, 2.006],
    [0.109, inlay, 2.015],
  ] as const) {
    mesh(body, circle(r, 0.032), mat, x, 1.66, -0.296).rotation.y = Math.PI / 2;
  }
  for (const x of [-1.05, 0.16]) {
    mesh(body, shell(0.68, 0.193, 0.045, 0.09, 0.02), graphite, x, -2.758, -0.29).rotation.x = Math.PI / 2;
    mesh(body, shell(0.58, 0.128, 0.035, 0.06, 0.01), inlay, x, -2.77, -0.29).rotation.x = Math.PI / 2;
    mesh(body, new T.BoxGeometry(0.34, 0.015, 0.042), metal, x, -2.785, -0.29);
  }
  for (const y of [-0.85, -0.1, 1.38]) {
    mesh(body, shell(0.24, 0.569, 0.135, 0.1, 0.05), y > 1 ? green : graphite, -2, y, -0.294).rotation.y =
      Math.PI / 2;
  }

  const pads = Array.from({length: 4}, (_, i) => {
    const deck = new T.Group();
    deck.position.set(padX(i), padY(i), 0);
    body.add(deck);
    const cap = material('#28282d', 0.56);
    cap.map = metal.map;
    mesh(deck, shell(1.717, 1.644, 0.06, 0.252, 0.026), inlay, 0, 0, 0.017);
    const pad = mesh(deck, shell(1.637, 1.563, 0.232, 0.22, 0.082), cap, 0, 0, 0.119);
    const print = label(pad, 0, 0, 0.117, 1.6, 1.5, (ctx) => paintPad(ctx, i));
    return {pad, cap, print: print.face};
  });

  const lamps = Array.from({length: 16}, (_, i) => {
    const bulb = material(c.ink, 0.43);
    mesh(body, circle(0.032, 0.018), bulb, -0.052 + 0.108 * i, -2.542, 0.005);
    return bulb;
  });
  const light = (color: string, intensity: number, x: number, y: number, z: number) => {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
    return source;
  };
  const key = light('#fff9ef', 1.76, -3, 4, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 16});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00016;
  key.shadow.normalBias = 0.004;
  light('#e8ebff', 0.86, 4, -2, 1);
  light('#e6ffab', 3, -2, 3, -5);
  const black = new T.Color(c.ink),
    lime = new T.Color(c.accent),
    white = new T.Color(c.light);
  return {
    draw(p: InstrumentPose) {
      key.position.x = p.light;
      rig.rotation.set(p.tilt, p.turn, p.roll, 'ZXY');
      body.position.set(-p.x, -p.y, 0);
      camera.position.z = p.field / (2 * Math.tan(Math.PI / 12));
      camera.setViewOffset(size, size, 0, -p.lower, size, size);
      dial.rotation.z = p.dial;
      display.ctx.clearRect(0, 0, 736, 360);
      paintDisplay(display.ctx, p.step, p.keys);
      display.map.needsUpdate = true;
      pads.forEach(({pad, cap, print}, i) => {
        const pressed = p.keys[i];
        pad.position.z = 0.119 - 0.112 * pressed;
        cap.emissive.copy(lime).multiplyScalar(pressed ** 2);
        print.color.copy(white).lerp(black, Math.min(1, (pressed / 0.38) ** 2));
      });
      lamps.forEach((bulb, i) => bulb.emissive.copy(lime).multiplyScalar(i === p.step % 16 ? 1 : 0));
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      textures.forEach((map) => map.dispose());
      key.shadow.dispose();
      reflections.dispose();
      renderer.dispose();
    },
  };
}
