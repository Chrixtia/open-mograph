import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import * as T from 'three';
import {AE_EASE, clamp01, useWaitForFonts} from '@open-mograph';
import {evalEdgeOnBridge, partitionMorphBox} from '../../../skills/open-mograph/scripts/kit/transitions';
import tokens from './references/tokens.json';
import board from './storyboard.json';

export const BANNER_FRAMES = board.durationInFrames;
const {ink, signal, paper} = tokens;
const count = 9;
const smooth = (f: number, a: number, b: number) => AE_EASE.aeFlowSym(clamp01((f - a) / (b - a)));

// Round a triangular aperture by replacing its vertices with tangent arcs.
function triangle(path: T.Path, radius: number, fillet: number) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const r = radius - fillet * 2;
    path.absarc(Math.cos(a) * r, Math.sin(a) * r, fillet, a - Math.PI / 3, a + Math.PI / 3, false);
  }
  path.closePath();
}

function buildRack(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.setSize(1280, 460, false);
  renderer.setClearColor(ink);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-640, 640, 230, -230, 1, 4000);
  camera.position.z = 2000;
  const die = new T.Shape();
  triangle(die, 238, 36);
  const bore = new T.Path();
  triangle(bore, 121, 14);
  die.holes.push(bore);
  const geometry = new T.ExtrudeGeometry(die, {
    depth: 12,
    bevelEnabled: true,
    bevelSegments: 5,
    bevelThickness: 3,
    bevelSize: 3,
    curveSegments: 24,
  });
  geometry.center();
  const face = new T.MeshPhongMaterial({color: signal, specular: 0x65371c, shininess: 20});
  const rim = new T.MeshPhongMaterial({color: 0xb5280a, specular: 0xffdcc2, shininess: 24});
  const key = new T.DirectionalLight(0xfff5ef, 2.3);
  key.position.set(-3, 5, 5);
  const strip = new T.DirectionalLight(0xffffff, 3.5);
  strip.position.set(4, 2, -2);
  scene.add(key, strip, new T.AmbientLight(0xffffff, 1.15));
  const plates = Array.from({length: count}, () => {
    const plate = new T.Mesh(geometry, [face, rim]);
    scene.add(plate);
    return plate;
  });

  return {
    draw(frame: number) {
      // The opening impulse spans the loop boundary. Evaluate it on one time axis.
      const f = frame < 34 ? frame + BANNER_FRAMES : frame;
      const opening = f >= 258;
      const fan = opening
        ? smooth(f, 258, 320) * (1 - smooth(f, 320, 346))
        : smooth(f, 144, 166) * (1 - smooth(f, 190, 230));
      const roll = opening ? smooth(f, 282, 346) : smooth(f, 144, 230);
      const turn = opening ? 0 : 1 - smooth(f, 144, 175);
      const exit = smooth(f, 348, 358);
      const snap = 1 + 0.04 * Math.sin(Math.PI * smooth(f, opening ? 338 : 216, opening ? 348 : 234));
      plates.forEach((plate, i) => {
        const k = i - 4;
        const yaw = ((turn + exit) * Math.PI) / 2 + (1 - turn) * fan * (0.88 - k * 0.067);
        const pitch = fan * Math.sin(roll * Math.PI * 2) * 0.26;
        const twist = fan * (k * 0.15 + (roll - 0.5) * 1.45 - (opening ? 1.05 : 0));
        plate.rotation.set(pitch, yaw, twist, 'YXZ');
        const gap = opening ? 80 : 98;
        plate.position.set(
          k * (turn * 119 + (1 - turn) * fan * gap),
          k * fan * (roll - 0.5) * 19,
          k * (19 + fan * 27)
        );
        plate.scale.setScalar((0.93 - fan * 0.115 - turn * 0.38) * snap);
      });
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      face.dispose();
      rim.dispose();
      renderer.dispose();
    },
  };
}

const Apertures: React.FC<{f: number}> = ({f}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const rack = useRef<ReturnType<typeof buildRack> | null>(null);
  useLayoutEffect(() => {
    const stage = buildRack(canvas.current!);
    rack.current = stage;
    return () => stage.dispose();
  }, []);
  useLayoutEffect(() => rack.current?.draw(f), [f]);
  return <canvas ref={canvas} style={{position: 'absolute', top: 0, width: 1280, height: 460}} />;
};

const Command: React.FC<{f: number}> = ({f}) => {
  const bridge = evalEdgeOnBridge((f - 24) / 20);
  const split = smooth(f, 120, 144);
  const w = 1000 + 64 * smooth(f, 34, 120);
  const boxes = partitionMorphBox({x: 640, y: 230, width: w, height: 144}, Array(count).fill(1));
  const cmd = 'npx open-mograph init my-edit';
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transformOrigin: '640px 230px',
        transform: `rotateY(${bridge.angleDeg}deg)`,
      }}
    >
      {boxes.map(({width, x, y, height}, i) => {
        const bw = width * (1 - 0.91 * split);
        // Each carrier briefly punches out the aperture it will become at the turn.
        const punch = Math.sin(Math.PI * split);
        const bh = height + 58 * split + punch * (62 - 14 * Math.abs(i - 4));
        const edge = 72 * (1 - split);
        const radius = 18 * split;
        const left = i === 0 ? edge : radius;
        const right = i === count - 1 ? edge : radius;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - bw / 2,
              top: y - bh / 2,
              width: bw + 1,
              height: bh,
              overflow: 'hidden',
              background: signal,
              borderRadius: `${left}px ${right}px ${right}px ${left}px`,
            }}
          >
            {split > 0 && (
              <div
                style={{
                  position: 'absolute',
                  background: ink,
                  top: '50%',
                  left: '50%',
                  width: bw * 0.64,
                  height: bh * 0.52,
                  clipPath: 'polygon(0 0,100% 50%,0 100%)',
                  transform: `translate(-50%,-50%) scale(${punch * smooth(f, 124, 132)})`,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                left: 640 - x + bw / 2 - w / 2,
                width: w,
                lineHeight: `${bh}px`,
                textAlign: 'center',
                color: ink,
                whiteSpace: 'nowrap',
                fontFamily: tokens.command,
                fontWeight: 700,
                fontSize: w / 20,
                transform: `translateY(${split * 260}%)`,
              }}
            >
              {cmd}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ReadmeBanner: React.FC = () => {
  const f = useCurrentFrame() % BANNER_FRAMES;
  useWaitForFonts();
  const move = smooth(f, 136, 158) - smooth(f, 202, 226);
  return (
    <AbsoluteFill style={{background: ink, color: paper, overflow: 'hidden', fontFamily: tokens.title}}>
      {f >= 34 && f < 144 ? <Command f={f} /> : <Apertures f={f} />}
      <div style={{position: 'absolute', width: '100%', top: 432, height: 202, overflow: 'hidden'}}>
        <div
          style={{
            fontSize: 168,
            fontWeight: 760,
            lineHeight: '186px',
            textAlign: 'center',
            letterSpacing: '-0.053em',
            paddingRight: '0.053em',
            transform: `translateY(${-move * 210}px)`,
          }}
        >
          open-mograph
        </div>
        <div
          style={{
            position: 'absolute',
            width: '100%',
            top: 0,
            textAlign: 'center',
            fontSize: 112,
            lineHeight: '186px',
            fontWeight: 680,
            letterSpacing: '-0.047em',
            transform: `translateY(${(1 - move) * 210}px)`,
          }}
        >
          Remotion <span style={{color: signal}}>+</span> Three.js
        </div>
      </div>
    </AbsoluteFill>
  );
};
