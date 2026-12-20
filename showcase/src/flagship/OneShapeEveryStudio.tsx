import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {evalCameraRig3D, useWaitForFonts} from '@open-mograph';
import {
  StudioEnvironment,
  ThreeStage,
} from '@open-mograph/three/ThreeStage';

/**
 * ONE SHAPE. EVERY STUDIO.
 * 14s flagship: one vermilion play-aperture is directed, split into studio
 * plates, edited on an AE-style timeline, set as kinetic type, rebuilt in
 * real Three.js, scored, and merged back into the wordmark.
 * Every value is a pure function of the frame. No clocks, no unseeded random.
 */
export const FLAGSHIP_FRAMES = 840; // 14s @ 60fps
export const FLAGSHIP_WIDTH = 1920;
export const FLAGSHIP_HEIGHT = 1080;

const PAPER = '#F4EFE6';
const PAPER_DIM = '#E7DFD2';
const INK = '#141312';
const INK_PANEL = '#1D1B19';
const SIGNAL = '#FF4820';
const SIGNAL_DEEP = '#C9330E';
const WARM_GRAY = '#8A8175';
const GROTESQUE = 'Inter Variable';
const SERIF = 'Instrument Serif';
const MONO = 'JetBrains Mono Variable';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Expo-out segment progress between two frames. */
const seg = (f: number, a: number, b: number) => {
  const t = clamp01((f - a) / (b - a));
  return 1 - Math.pow(1 - t, 4);
};
/** Segment progress with a small deliberate overshoot for pops. */
const pop = (f: number, a: number, b: number) => {
  const t = clamp01((f - a) / (b - a));
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
/** Scene visibility envelope with a short morph overlap on both edges. */
const envelope = (f: number, start: number, end: number, fade = 14) =>
  seg(f, start - fade, start + fade) * (1 - seg(f, end - fade, end + fade));

/** Rounded play-aperture: vermilion die, triangular bore, even-odd fill. */
const Aperture: React.FC<{
  size: number;
  color?: string;
  style?: React.CSSProperties;
}> = ({size, color = SIGNAL, style}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 200 200"
    style={{display: 'block', overflow: 'visible', ...style}}
  >
    <path
      fillRule="evenodd"
      fill={color}
      d="M62 22 Q52 22 52 42 L52 158 Q52 178 62 178 Q70 178 82 170 L164 112 Q178 102 164 92 L82 32 Q70 22 62 22 Z
         M86 66 L132 100 L86 134 Z"
    />
  </svg>
);

const Folio: React.FC<{f: number; dark: boolean; word: string}> = ({f, dark, word}) => {
  const color = dark ? PAPER : INK;
  const drift = Math.sin(f / 90) * 4;
  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: 52,
          left: 72,
          fontFamily: MONO,
          fontSize: 21,
          letterSpacing: 3,
          color,
          opacity: 0.72,
          transform: `translateY(${drift}px)`,
        }}
      >
        ONE SHAPE<span style={{color: SIGNAL}}>.</span> EVERY STUDIO
        <span style={{color: SIGNAL}}>.</span>
      </div>
      <div
        style={{
          position: 'absolute',
          top: 52,
          right: 72,
          fontFamily: MONO,
          fontSize: 21,
          letterSpacing: 3,
          color,
          opacity: 0.72,
          transform: `translateY(${-drift}px)`,
        }}
      >
        {word}
      </div>
    </>
  );
};

/* ------------------------------------------------------------------ */
/* Act 1 — cold open: MAKE IT                                          */
/* ------------------------------------------------------------------ */
const ColdOpen: React.FC<{f: number}> = ({f}) => {
  const open = envelope(f, 0, 96);
  if (open <= 0) return null;
  const apertureScale = pop(f, 2, 34) * (1 + 0.035 * Math.sin(f / 7));
  const letters = 'MAKE IT'.split('');
  return (
    <AbsoluteFill style={{background: INK, opacity: open}}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 392,
          transform: `translate(-50%,-50%) rotate(${lerp(-14, 0, seg(f, 2, 40))}deg) scale(${apertureScale})`,
          filter: 'drop-shadow(0 34px 54px rgba(255,72,32,0.32))',
        }}
      >
        <Aperture size={380} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 648,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'baseline',
          gap: 12,
        }}
      >
        {letters.map((letter, i) =>
          letter === ' ' ? (
            <div key={i} style={{width: 30}} />
          ) : (
            <div key={i} style={{overflow: 'hidden'}}>
              <div
                style={{
                  fontFamily: i >= 5 ? SERIF : GROTESQUE,
                  fontStyle: i >= 5 ? 'italic' : 'normal',
                  fontWeight: i >= 5 ? 400 : 780,
                  fontSize: i >= 5 ? 168 : 158,
                  lineHeight: 1,
                  letterSpacing: -4,
                  color: i >= 5 ? SIGNAL : PAPER,
                  transform: `translateY(${(1 - pop(f, 18 + i * 4, 46 + i * 4)) * 190}px)`,
                }}
              >
                {letter}
              </div>
            </div>
          )
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 866,
          textAlign: 'center',
          fontFamily: MONO,
          fontSize: 24,
          letterSpacing: 6,
          color: PAPER,
          opacity: seg(f, 62, 86) * 0.78,
          transform: `translateY(${(1 - seg(f, 62, 86)) * 22}px)`,
        }}
      >
        AFTER EFFECTS ENERGY. AGENT HANDS.
      </div>
      <Folio f={f} dark word="01 / DIRECT" />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Act 2 — split 1 -> 9 studio plates                                  */
/* ------------------------------------------------------------------ */
const PLATE_WORDS = ['DIRECT', 'DESIGN', 'ANIMATE', 'SCORE', 'SHIP'];
const SplitPlates: React.FC<{f: number}> = ({f}) => {
  const open = envelope(f, 96, 204);
  if (open <= 0) return null;
  const local = f - 96;
  return (
    <AbsoluteFill style={{background: PAPER, opacity: open}}>
      {Array.from({length: 9}, (_, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const targetX = 960 + (col - 1) * 452;
        const targetY = 500 + (row - 1) * 282;
        const t = pop(local, i * 6, 46 + i * 6);
        const x = lerp(960, targetX, t);
        const y = lerp(500, targetY, t) + Math.sin((f + i * 17) / 26) * 7;
        const dark = i % 2 === 0;
        const word = PLATE_WORDS[i] ?? null;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - 210,
              top: y - 124,
              width: 420,
              height: 248,
              borderRadius: 28,
              background: i === 4 ? SIGNAL : dark ? INK : PAPER_DIM,
              boxShadow: '0 26px 48px rgba(20,19,18,0.16)',
              transform: `rotate(${lerp((i - 4) * 7, Math.sin((f + i * 23) / 34) * 1.6, t)}deg) scale(${lerp(0.24, 1, t)})`,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: word ? 94 : 124,
                transform: `translate(-50%,-50%) rotate(${Math.sin((f + i * 31) / 30) * 9}deg)`,
              }}
            >
              <Aperture
                size={word ? 118 : 146}
                color={i === 4 ? PAPER : dark ? SIGNAL : INK}
              />
            </div>
            {word && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 24,
                  textAlign: 'center',
                  fontFamily: MONO,
                  fontWeight: 700,
                  fontSize: 27,
                  letterSpacing: 5,
                  color: i === 4 ? PAPER : dark ? PAPER : INK,
                  opacity: seg(local, 38 + i * 7, 58 + i * 7),
                  transform: `translateY(${(1 - seg(local, 38 + i * 7, 58 + i * 7)) * 16}px)`,
                }}
              >
                {word}
              </div>
            )}
          </div>
        );
      })}
      <Folio f={f} dark={false} word="02 / THE TEAM" />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Act 3 — After Effects timeline, keyframes, graph spline, cursor     */
/* ------------------------------------------------------------------ */
const LAYERS = [
  {name: 'DIRECT', color: SIGNAL, x: 0.04, w: 0.62},
  {name: 'DESIGN', color: '#E8B33C', x: 0.14, w: 0.7},
  {name: 'ANIMATE', color: '#7FB069', x: 0.26, w: 0.64},
  {name: 'SCORE', color: '#5B8E7D', x: 0.4, w: 0.52},
  {name: 'SHIP', color: PAPER, x: 0.58, w: 0.38},
];
const Timeline: React.FC<{f: number}> = ({f}) => {
  const open = envelope(f, 204, 348);
  if (open <= 0) return null;
  const local = f - 204;
  const panelIn = seg(local, 0, 30);
  const playhead = clamp01((local - 18) / 116);
  const drag = seg(local, 44, 118);
  // Cubic bezier graph curve, sampled for the cursor + dragged keyframe.
  const bez = (t: number) => {
    const p0 = {x: 0, y: 0.86};
    const p1 = {x: 0.34, y: 0.9};
    const p2 = {x: 0.58, y: 0.08};
    const p3 = {x: 1, y: 0.16};
    const u = 1 - t;
    return {
      x: u ** 3 * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t ** 3 * p3.x,
      y: u ** 3 * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t ** 3 * p3.y,
    };
  };
  const cursorPt = bez(0.18 + drag * 0.58);
  const graphW = 1010;
  const graphH = 196;
  const curvePath = Array.from({length: 49}, (_, i) => {
    const p = bez(i / 48);
    return `${i === 0 ? 'M' : 'L'}${(p.x * graphW).toFixed(1)},${(p.y * graphH).toFixed(1)}`;
  }).join(' ');
  const draw = seg(local, 34, 96);
  return (
    <AbsoluteFill style={{background: PAPER, opacity: open}}>
      <div
        style={{
          position: 'absolute',
          left: 210,
          top: 132,
          width: 1500,
          height: 816,
          borderRadius: 34,
          background: INK_PANEL,
          boxShadow: '0 44px 90px rgba(20,19,18,0.28)',
          transform: `translateY(${(1 - panelIn) * 70}px) scale(${lerp(0.96, 1, panelIn)})`,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '0 28px',
            borderBottom: '1px solid rgba(244,239,230,0.14)',
          }}
        >
          {[SIGNAL, '#E8B33C', '#7FB069'].map((c) => (
            <div key={c} style={{width: 16, height: 16, borderRadius: '50%', background: c}} />
          ))}
          <div
            style={{
              marginLeft: 18,
              fontFamily: MONO,
              fontSize: 23,
              letterSpacing: 2,
              color: PAPER,
              opacity: 0.86,
            }}
          >
            ONE_SHAPE.aep — Timeline
          </div>
          <div style={{marginLeft: 'auto'}}>
            <Aperture size={38} />
          </div>
        </div>
        {/* ruler */}
        <div style={{position: 'relative', height: 44, margin: '10px 36px 0 236px'}}>
          {Array.from({length: 29}, (_, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${(i / 28) * 100}%`,
                top: i % 4 === 0 ? 8 : 20,
                width: 2,
                height: i % 4 === 0 ? 24 : 12,
                background: 'rgba(244,239,230,0.4)',
              }}
            />
          ))}
        </div>
        {/* layers */}
        <div style={{position: 'relative', margin: '6px 36px 0 36px'}}>
          {LAYERS.map((layer, i) => {
            const grow = seg(local, 16 + i * 9, 58 + i * 9);
            const stretch = i === 2 ? drag * 0.1 : 0;
            return (
              <div key={layer.name} style={{display: 'flex', alignItems: 'center', height: 74}}>
                <div
                  style={{
                    width: 200,
                    fontFamily: MONO,
                    fontSize: 21,
                    letterSpacing: 3,
                    color: PAPER,
                    opacity: 0.82,
                  }}
                >
                  {layer.name}
                </div>
                <div style={{position: 'relative', flex: 1, height: 38}}>
                  <div
                    style={{
                      position: 'absolute',
                      left: `${layer.x * 100}%`,
                      width: `${(layer.w + stretch) * grow * 100}%`,
                      height: '100%',
                      borderRadius: 10,
                      background: layer.color,
                      opacity: 0.94,
                    }}
                  />
                  {[0.06, 0.5, 0.94].map((k) => (
                    <div
                      key={k}
                      style={{
                        position: 'absolute',
                        left: `calc(${(layer.x + (layer.w + stretch) * k) * 100}% - 9px)`,
                        top: 10,
                        width: 18,
                        height: 18,
                        background: INK,
                        border: `3px solid ${PAPER}`,
                        transform: `rotate(45deg) scale(${pop(local, 40 + i * 9 + k * 30, 62 + i * 9 + k * 30)})`,
                      }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          {/* playhead */}
          <div
            style={{
              position: 'absolute',
              left: `calc(200px + ${playhead} * (100% - 200px))`,
              top: -52,
              bottom: -8,
              width: 3,
              background: SIGNAL,
              boxShadow: '0 0 18px rgba(255,72,32,0.65)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: -2,
                left: -11,
                width: 25,
                height: 20,
                background: SIGNAL,
                clipPath: 'polygon(0 0,100% 0,100% 55%,50% 100%,0 55%)',
              }}
            />
          </div>
        </div>
        {/* graph editor */}
        <div
          style={{
            position: 'absolute',
            left: 236,
            right: 36,
            bottom: 34,
            height: graphH + 46,
            borderTop: '1px solid rgba(244,239,230,0.14)',
            paddingTop: 18,
          }}
        >
          <div
            style={{
              fontFamily: MONO,
              fontSize: 19,
              letterSpacing: 3,
              color: PAPER,
              opacity: 0.66,
              marginBottom: 8,
            }}
          >
            GRAPH EDITOR — SPEED
          </div>
          <svg width={graphW} height={graphH} style={{overflow: 'visible'}}>
            {[0.25, 0.5, 0.75].map((g) => (
              <line
                key={g}
                x1={0}
                x2={graphW}
                y1={g * graphH}
                y2={g * graphH}
                stroke="rgba(244,239,230,0.14)"
                strokeWidth={1}
              />
            ))}
            <path
              d={curvePath}
              fill="none"
              stroke={SIGNAL}
              strokeWidth={6}
              strokeLinecap="round"
              strokeDasharray={1400}
              strokeDashoffset={1400 * (1 - draw)}
            />
            {[0.18, 0.76].map((t) => {
              const p = bez(t);
              return (
                <rect
                  key={t}
                  x={p.x * graphW - 10}
                  y={p.y * graphH - 10}
                  width={20}
                  height={20}
                  fill={INK}
                  stroke={PAPER}
                  strokeWidth={3}
                  transform={`rotate(45 ${p.x * graphW} ${p.y * graphH})`}
                />
              );
            })}
            <rect
              x={cursorPt.x * graphW - 13}
              y={cursorPt.y * graphH - 13}
              width={26}
              height={26}
              fill={SIGNAL}
              stroke={PAPER}
              strokeWidth={3}
              transform={`rotate(45 ${cursorPt.x * graphW} ${cursorPt.y * graphH})`}
            />
          </svg>
          {/* cursor dragging the keyframe */}
          <svg
            width={54}
            height={70}
            viewBox="0 0 54 70"
            style={{
              position: 'absolute',
              left: cursorPt.x * graphW + 8,
              top: 46 + cursorPt.y * graphH + 4,
              filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.45))',
              transform: `rotate(${-8 + drag * 10}deg)`,
            }}
          >
            <path
              d="M8 4 L46 34 L28 38 L38 62 L28 66 L18 42 L8 54 Z"
              fill={PAPER}
              stroke={INK}
              strokeWidth={3}
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
      <Folio f={f} dark={false} word="03 / EDIT" />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Act 4 — kinetic type: MOTION / MOVE MORPH                           */
/* ------------------------------------------------------------------ */
const KineticType: React.FC<{f: number}> = ({f}) => {
  const open = envelope(f, 348, 492);
  if (open <= 0) return null;
  const local = f - 348;
  const marquee = ((f * 3.2) % 1400) - 700;
  return (
    <AbsoluteFill style={{background: PAPER, opacity: open, overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          top: 430,
          left: 0,
          whiteSpace: 'nowrap',
          fontFamily: GROTESQUE,
          fontWeight: 820,
          fontSize: 300,
          letterSpacing: -8,
          color: 'transparent',
          WebkitTextStroke: '2px rgba(20,19,18,0.14)',
          transform: `translateX(${-marquee}px)`,
        }}
      >
        MOTION MOTION MOTION
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 238,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {'MOTION'.split('').map((letter, i) =>
          letter === 'O' && i === 1 ? (
            <div
              key={i}
              style={{
                margin: '0 -18px',
                transform: `rotate(${Math.sin(f / 16) * 10}deg) scale(${pop(local, 10, 42)})`,
              }}
            >
              <Aperture size={252} />
            </div>
          ) : (
            <div
              key={i}
              style={{
                fontFamily: GROTESQUE,
                fontWeight: 820,
                fontSize: 252,
                lineHeight: 1,
                letterSpacing: -10,
                color: INK,
                transform: `translateY(${(1 - pop(local, i * 6, 40 + i * 6)) * 240}px) scaleX(${1 + 0.14 * Math.sin((f + i * 22) / 24)})`,
              }}
            >
              {letter}
            </div>
          )
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 560,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'baseline',
          gap: 44,
        }}
      >
        <div
          style={{
            fontFamily: GROTESQUE,
            fontWeight: 780,
            fontSize: 150,
            letterSpacing: -6,
            color: INK,
            transform: `translateX(${(1 - seg(local, 46, 82)) * -320}px)`,
            opacity: seg(local, 46, 70),
          }}
        >
          MOVE
        </div>
        <div
          style={{
            fontFamily: SERIF,
            fontStyle: 'italic',
            fontSize: 176,
            lineHeight: 1,
            color: SIGNAL,
            transform: `translateX(${(1 - seg(local, 58, 96)) * 320}px) rotate(${-3 + seg(local, 58, 110) * 3}deg)`,
            opacity: seg(local, 58, 84),
          }}
        >
          morph
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 792,
          textAlign: 'center',
          fontFamily: SERIF,
          fontStyle: 'italic',
          fontSize: 54,
          color: INK,
          opacity: seg(local, 92, 122) * 0.86,
          transform: `translateY(${(1 - seg(local, 92, 122)) * 26}px)`,
        }}
      >
        meaning, in motion
      </div>
      <Folio f={f} dark={false} word="04 / TYPE" />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Act 5 — real Three.js orbit                                         */
/* ------------------------------------------------------------------ */
const apertureGeometry = () => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.52, -0.78);
  shape.lineTo(-0.52, 0.78);
  shape.quadraticCurveTo(-0.52, 0.92, -0.34, 0.84);
  shape.lineTo(0.72, 0.14);
  shape.quadraticCurveTo(0.86, 0, 0.72, -0.14);
  shape.lineTo(-0.34, -0.84);
  shape.quadraticCurveTo(-0.52, -0.92, -0.52, -0.78);
  const bore = new THREE.Path();
  bore.moveTo(-0.2, -0.34);
  bore.lineTo(0.28, 0);
  bore.lineTo(-0.2, 0.34);
  bore.closePath();
  shape.holes.push(bore);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    curveSegments: 24,
  });
  geometry.center();
  return geometry;
};

const ThreeOrbit: React.FC<{f: number}> = ({f}) => {
  const open = envelope(f, 492, 636);
  const geometry = useMemo(apertureGeometry, []);
  if (open <= 0) return null;
  const local = f - 492;
  const camera = evalCameraRig3D(
    local,
    [
      {s: 0, e: 144, dry: 26, drx: -7, dx: -140, zoomFactor: 1.3},
      {s: 70, e: 144, dry: -12, dy: 60},
    ],
    {ry: -18, rx: 4}
  );
  const orbit = local / 60;
  return (
    <AbsoluteFill style={{background: INK, opacity: open}}>
      <ThreeStage
        camera={camera}
        background={INK}
        enableVelocityShader={false}
        pixelsPerUnit={100}
      >
        <StudioEnvironment intensity={0.72} />
        <ambientLight intensity={0.38} />
        <directionalLight position={[5, 7, 6]} intensity={1.7} color="#FFF6EC" />
        <pointLight position={[-5.5, 3, -2]} intensity={26} distance={26} color="#F4EFE6" />
        <pointLight position={[5.5, -2, -3]} intensity={30} distance={26} color={SIGNAL} />
        <fog attach="fog" args={[INK, 14, 30]} />
        {/* reflective-feeling studio floor */}
        <mesh position={[0, -2.35, -1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[34, 20]} />
          <meshStandardMaterial color="#141210" metalness={0.25} roughness={0.66} />
        </mesh>
        <gridHelper args={[30, 30, '#2E2A26', '#211E1B']} position={[0, -2.33, -1]} />
        {/* hero aperture */}
        <mesh
          geometry={geometry}
          position={[0, Math.sin(orbit * 2.1) * 0.16, 0]}
          rotation={[
            Math.sin(orbit * 1.7) * 0.18,
            Math.sin(orbit * 1.3) * 0.55,
            Math.sin(orbit) * 0.08,
          ]}
          scale={2.12 + Math.sin(orbit * 2.6) * 0.05}
        >
          <meshPhysicalMaterial
            color="#E63A14"
            metalness={0.0}
            roughness={0.42}
            clearcoat={0.45}
            clearcoatRoughness={0.22}
          />
        </mesh>
        {/* orbiting studio plates */}
        {Array.from({length: 9}, (_, i) => {
          const angle = orbit * 1.15 + (i / 9) * Math.PI * 2;
          const radiusX = 3.85;
          const radiusZ = 2.1;
          const x = Math.cos(angle) * radiusX;
          const z = Math.sin(angle) * radiusZ - 0.4;
          const y = Math.sin(angle * 2 + i) * 0.72;
          const entry = seg(local, i * 5, 44 + i * 5);
          return (
            <mesh
              key={i}
              geometry={geometry}
              position={[x * entry, y * entry, z]}
              rotation={[Math.sin(orbit * 2 + i * 1.7) * 0.5, -angle + Math.PI / 2, 0.24]}
              scale={0.8 * entry + 0.001}
            >
              <meshPhysicalMaterial
                color={i % 3 === 0 ? PAPER : i % 3 === 1 ? SIGNAL_DEEP : '#3A352F'}
                metalness={0.35}
                roughness={0.3}
                clearcoat={0.6}
                clearcoatRoughness={0.3}
              />
            </mesh>
          );
        })}
      </ThreeStage>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 84,
          textAlign: 'center',
          fontFamily: GROTESQUE,
          fontWeight: 720,
          fontSize: 64,
          letterSpacing: -2,
          color: PAPER,
          opacity: seg(local, 52, 84),
          transform: `translateY(${(1 - seg(local, 52, 84)) * 34}px)`,
        }}
      >
        Real depth. <span style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, color: SIGNAL}}>Real light.</span>
      </div>
      <Folio f={f} dark word="05 / THREE.JS" />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Act 6 — EQ / waveform, picture + sound lock                         */
/* ------------------------------------------------------------------ */
const SoundLock: React.FC<{f: number}> = ({f}) => {
  const open = envelope(f, 636, 744);
  if (open <= 0) return null;
  const local = f - 636;
  const beat = Math.pow(Math.max(0, Math.sin((local / 30) * Math.PI)), 3);
  const stamp = (at: number) => pop(local, at, at + 20);
  return (
    <AbsoluteFill style={{background: INK, opacity: open, overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 356,
          transform: `translate(-50%,-50%) scale(${1 + beat * 0.09}) rotate(${Math.sin(f / 22) * 4}deg)`,
          filter: 'drop-shadow(0 30px 50px rgba(255,72,32,0.3))',
        }}
      >
        <Aperture size={300} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 210,
          right: 210,
          top: 586,
          height: 190,
          display: 'flex',
          alignItems: 'center',
          gap: 9,
        }}
      >
        {Array.from({length: 72}, (_, i) => {
          const wave =
            0.34 +
            0.3 * Math.abs(Math.sin(i * 0.62 + f / 9)) +
            0.24 * Math.abs(Math.sin(i * 0.19 - f / 14)) +
            beat * 0.16 * Math.exp(-Math.abs(i - 36) / 14);
          const played = i / 72 <= seg(local, 6, 100);
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${Math.min(1, wave) * 100}%`,
                borderRadius: 6,
                background: played ? SIGNAL : 'rgba(244,239,230,0.28)',
              }}
            />
          );
        })}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 822,
          display: 'flex',
          justifyContent: 'center',
          gap: 36,
          fontFamily: MONO,
          fontWeight: 700,
          fontSize: 34,
          letterSpacing: 5,
        }}
      >
        <div
          style={{
            color: PAPER,
            border: `3px solid ${PAPER}`,
            borderRadius: 14,
            padding: '14px 26px',
            transform: `rotate(-3deg) scale(${stamp(58)})`,
            opacity: seg(local, 58, 66),
          }}
        >
          PICTURE LOCK
        </div>
        <div
          style={{
            color: SIGNAL,
            border: `3px solid ${SIGNAL}`,
            borderRadius: 14,
            padding: '14px 26px',
            transform: `rotate(2.5deg) scale(${stamp(78)})`,
            opacity: seg(local, 78, 86),
          }}
        >
          SOUND LOCK
        </div>
      </div>
      <Folio f={f} dark word="06 / SCORE" />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Act 7 — merge 9 -> 1, resolve wordmark                              */
/* ------------------------------------------------------------------ */
const Resolve: React.FC<{f: number}> = ({f}) => {
  const open = seg(f, 730, 758); // end card holds to the last frame, no fade-out
  if (open <= 0) return null;
  const local = f - 744;
  const merge = seg(local, 4, 44);
  const wordIn = seg(local, 34, 66);
  return (
    <AbsoluteFill style={{background: PAPER, opacity: open, overflow: 'hidden'}}>
      {Array.from({length: 9}, (_, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const startX = 960 + (col - 1) * 430;
        const startY = 430 + (row - 1) * 270;
        const x = lerp(startX, 960, merge);
        const y = lerp(startY, 392, merge) + Math.sin((f + i * 19) / 24) * 6 * (1 - merge);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              transform: `translate(-50%,-50%) rotate(${lerp((i - 4) * 16, 0, merge)}deg) scale(${lerp(0.72, 0.2, merge)})`,
              opacity: 1 - seg(local, 38, 52),
            }}
          >
            <Aperture size={220} color={i === 4 ? SIGNAL : i % 2 ? INK : SIGNAL_DEEP} />
          </div>
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 392,
          transform: `translate(-50%,-50%) scale(${pop(local, 40, 72) * (1 + 0.02 * Math.sin(f / 18))})`,
          opacity: seg(local, 40, 50),
          filter: 'drop-shadow(0 28px 44px rgba(255,72,32,0.28))',
        }}
      >
        <Aperture size={300} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 596,
          textAlign: 'center',
          fontFamily: GROTESQUE,
          fontWeight: 780,
          fontSize: 142,
          letterSpacing: -6,
          lineHeight: 1,
          color: INK,
          opacity: wordIn,
          transform: `translateY(${(1 - wordIn) * 54}px)`,
        }}
      >
        open-mograph<span style={{color: SIGNAL}}>.</span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 762,
          textAlign: 'center',
          fontFamily: SERIF,
          fontStyle: 'italic',
          fontSize: 56,
          color: INK,
          opacity: seg(local, 58, 84) * 0.9,
          transform: `translateY(${(1 - seg(local, 58, 84)) * 24}px)`,
        }}
      >
        The motion studio in your agent.
      </div>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 868,
          transform: `translateX(-50%) translateY(${(1 - seg(local, 70, 94)) * 30}px)`,
          opacity: seg(local, 70, 92),
          background: INK,
          color: PAPER,
          borderRadius: 18,
          padding: '20px 34px',
          fontFamily: MONO,
          fontSize: 31,
          whiteSpace: 'nowrap',
          boxShadow: '0 24px 44px rgba(20,19,18,0.22)',
        }}
      >
        <span style={{color: SIGNAL}}>$ </span>npx skills add Chrixtia/open-mograph
      </div>
      <Folio f={f} dark={false} word="07 / SHIP" />
    </AbsoluteFill>
  );
};

export const OneShapeEveryStudio: React.FC = () => {
  useWaitForFonts();
  const f = Math.min(useCurrentFrame(), FLAGSHIP_FRAMES - 1);
  return (
    <AbsoluteFill style={{background: INK, fontFamily: GROTESQUE, overflow: 'hidden'}}>
      <ColdOpen f={f} />
      <SplitPlates f={f} />
      <Timeline f={f} />
      <KineticType f={f} />
      <ThreeOrbit f={f} />
      <SoundLock f={f} />
      <Resolve f={f} />
    </AbsoluteFill>
  );
};
