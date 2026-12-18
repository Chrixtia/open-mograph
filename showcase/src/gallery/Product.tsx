import React, {useLayoutEffect, useRef} from 'react';
import * as T from 'three';
import {ease, evalEdgeOnBridge, range, sans, serif, tau} from './shared';

const dark = '#090a0e',
  ice = '#e1e6ed',
  red = '#fc3e37';
// An analytic strip-light environment. The reflected bands follow the radial brush direction.
function metal(color: string) {
  return new T.ShaderMaterial({
    uniforms: {base: {value: new T.Color(color)}},
    vertexShader: `varying vec3 n,p;void main(){p=position;n=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n,p;uniform vec3 base;
 void main(){
 vec3 N=normalize(n);
 float a=atan(p.y,p.x);
 float strip=pow(abs(cos(a+N.x*1.9-.43)),12.);
 float band=pow(abs(sin(a+N.y*1.2+.28)),4.);
 float sheen=pow(max(0.,dot(N,normalize(vec3(-.6,.5,.9)))),8.);
 float edge=pow(1.-abs(N.z),2.);
 // Quantize reflected light in perceptual space to avoid temporal GIF noise.
 float light=.105+strip*1.28+band*.78+sheen*.62+edge*.6;
 float brushed=floor(sqrt(light)*12.+.5)/12.;
 vec3 rgb=base*brushed*brushed;
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
 }`,
  });
}
function movement(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.setSize(720, 720, false);
  renderer.setClearColor(dark);
  const scene = new T.Scene(),
    root = new T.Group(),
    wheel = new T.Group(),
    balance = new T.Group();
  const camera = new T.OrthographicCamera(-360, 360, 360, -360, 1, 3000);
  camera.position.z = 1400;
  scene.add(root);
  root.add(wheel, balance);
  const silver = metal('#cfdeed'),
    gold = metal('#e0a959'),
    graphite = metal('#475268');
  const ruby = new T.MeshBasicMaterial({color: red});
  const center = new T.MeshBasicMaterial({color: '#150e19'});
  function add(parent: T.Group, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function ring(parent: T.Group, r: number, w: number, z: number, m: T.Material, thickness = 10) {
    const outline = new T.Shape();
    outline.absarc(0, 0, r, 0, tau, false);
    const hole = new T.Path();
    hole.absarc(0, 0, r - w, 0, tau, true);
    outline.holes.push(hole);
    add(
      parent,
      new T.ExtrudeGeometry(outline, {
        depth: thickness,
        curveSegments: 72,
        bevelSegments: 3,
        bevelSize: 1.6,
        bevelThickness: 2,
      }),
      m,
      0,
      0,
      z
    );
  }
  function rim(parent: T.Group, r: number, t: number, z: number, m: T.Material) {
    add(parent, new T.TorusGeometry(r, t, 10, 144), m, 0, 0, z);
  }
  ring(root, 275, 36, -41, graphite, 38);
  rim(root, 274, 5, -1, silver);
  rim(root, 237, 4, 0, silver);
  range(60).forEach((i) => {
    const a = (i * tau) / 60;
    add(
      root,
      new T.BoxGeometry(i % 5 ? 9 : 20, i % 5 ? 2 : 6, 3),
      i % 5 ? silver : gold,
      255 * Math.cos(a),
      255 * Math.sin(a),
      1
    ).rotation.z = a;
  });
  ring(wheel, 195, 20, -15, gold, 19);
  rim(wheel, 192, 3, 6, silver);
  const tooth = new T.Shape();
  tooth.moveTo(192, -14);
  tooth.lineTo(221, -5);
  tooth.lineTo(221, 3);
  tooth.lineTo(192, 11);
  tooth.closePath();
  const die = new T.ExtrudeGeometry(tooth, {
    depth: 16,
    bevelSize: 2,
    bevelThickness: 2,
    bevelSegments: 2,
  });
  range(30).forEach((i) => {
    add(wheel, die, gold, 0, 0, -14).rotation.z = (i * tau) / 30;
  });
  range(6).forEach((i) => {
    const a = (tau * i) / 6;
    add(
      wheel,
      new T.BoxGeometry(152, 21, 13),
      gold,
      105 * Math.cos(a),
      105 * Math.sin(a),
      -8
    ).rotation.z = a;
  });
  ring(wheel, 69, 39, -9, graphite);
  rim(wheel, 69, 4, 6, silver);
  // A continuous hairspring terminates inside the moving balance ring.
  const helix = new T.CatmullRomCurve3(
    range(301).map((j) => {
      const a = (j * tau) / 50,
        r = 35 + j * 0.4;
      return new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, 30);
    })
  );
  add(balance, new T.TubeGeometry(helix, 480, 2.4, 6, false), silver);
  ring(balance, 166, 10, 22, silver);
  const bridge = new T.Shape();
  bridge.moveTo(-170, -10);
  bridge.lineTo(0, -26);
  bridge.lineTo(170, -10);
  bridge.lineTo(170, 10);
  bridge.lineTo(0, 26);
  bridge.lineTo(-170, 10);
  bridge.closePath();
  add(
    balance,
    new T.ExtrudeGeometry(bridge, {depth: 10, bevelSize: 3, bevelThickness: 3}),
    silver,
    0,
    0,
    45
  );
  ring(balance, 48, 24, 48, graphite, 18);
  rim(balance, 44, 4, 69, gold);
  add(balance, new T.SphereGeometry(24, 40, 24), ruby, 0, 0, 62);
  rim(balance, 23, 3, 70, silver);
  rim(balance, 12, 2, 83, gold);
  for (const side of [-1, 1]) {
    add(balance, new T.CylinderGeometry(10, 10, 7, 32), center, side * 147, 0, 59).rotation.x =
      Math.PI / 2;
    add(balance, new T.BoxGeometry(13, 3, 3), silver, side * 147, 0, 63).rotation.z = 0.5;
  }
  return {
    draw(f: number, angle: number) {
      const t = (f - 26) / 44;
      root.rotation.set(
        -0.48 * Math.sin(Math.PI * t),
        angle + 0.64 * Math.sin(t * tau) + 0.52 * Math.sin(t * Math.PI),
        -0.38 + 0.78 * t,
        'YXZ'
      );
      wheel.rotation.z =
        (range(6).reduce((v, i) => v + ease(f, 27 + 7 * i, 30 + 7 * i), 0) * tau) / 30;
      balance.rotation.z = -0.5 + Math.sin(t * 3 * Math.PI) * 0.76;
      root.scale.setScalar(0.81 + 0.14 * Math.sin(t * Math.PI));
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      [silver, graphite, gold, ruby, center].forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
function Mechanism({f, angle}: {f: number; angle: number}) {
  const ref = useRef<HTMLCanvasElement>(null),
    model = useRef<ReturnType<typeof movement> | null>(null);
  useLayoutEffect(() => {
    const m = movement(ref.current!);
    model.current = m;
    return m.dispose;
  }, []);
  useLayoutEffect(() => model.current?.draw(f, angle), [f, angle]);
  return <canvas ref={ref} />;
}
export function Product({f}: {f: number}) {
  const turn = evalEdgeOnBridge((Math.min(f, 96 - f) - 20) / 12);
  const coil = ease(f, 0, 17) - ease(f, 17, 20);
  return (
    <div style={{position: 'absolute', inset: 0, background: dark}}>
      {turn.incoming ? (
        <Mechanism f={f} angle={(turn.angleDeg * Math.PI) / 180} />
      ) : (
        <svg
          width={720}
          height={720}
          fill={ice}
          style={{transform: `rotateY(${turn.angleDeg}deg)`, fontFamily: sans}}
        >
          <g transform={`rotate(${f * 1.25 - 14 * coil} 360 360)`}>
            {range(60).map((i) => (
              <path
                key={i}
                d={`M360 52v${i % 5 ? 11 : 28}`}
                stroke={i % 5 ? '#788091' : ice}
                strokeWidth={i % 5 ? 3 : 6}
                transform={`rotate(${i * 6} 360 360)`}
              />
            ))}
          </g>
          <text x={360} textAnchor="middle" y={319} fontSize={119} letterSpacing={-7} fontWeight={660}>
            Calibre
          </text>
          <text x={360} textAnchor="middle" y={493} fontSize={209} fontFamily={serif} fontStyle="italic">
            30
          </text>
          <circle r={10 + coil * 7} cx={360} cy={164} fill={red} />
        </svg>
      )}
    </div>
  );
}
