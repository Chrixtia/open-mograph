import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  ChromaticSplit,
  CurvedLyricStage,
  Layer3D,
  OpticsCompensation,
  ShutterMotionBlur,
  Stage3D,
  evalCameraRig3D,
  handoffEnterToTarget,
  handoffExit,
  handoffExitVelocity,
  type CurvedLyricLine,
} from '@open-mograph';
import beatSync from '../beat-sync.json';

export const SCENE2_DURATION = 240;

const Scene2Inner: React.FC<{standalone: boolean}> = ({standalone}) => {
  const f = useCurrentFrame();
  const bass = beatSync.bass[Math.min(226 + f, beatSync.bass.length - 1)] ?? 0.2;

  // Carry Scene 1's outgoing horizontal whip momentum smoothly into Line 1
  const vIn = standalone ? 0 : handoffExitVelocity(20, -760, 2.2);
  const enterOffset = standalone
    ? {value: 0, velocity: 0}
    : handoffEnterToTarget(f, 0, 26, vIn, 480, 0);

  const exitWhipX = standalone ? 0 : handoffExit(f, SCENE2_DURATION, 18, -680, 2.2);

  // Overlapping 6-DOF relay tracking across 4 curved lyric lines (zero stops!)
  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 64, dx: 90, dy: 40, dry: 8, dLogZoom: Math.log(1.14), ez: AE_EASE.aeFlowTail},
      {s: 42, e: 112, dx: -150, dy: 110, dry: -14, dLogZoom: Math.log(1.12), ez: AE_EASE.aeFlowMid},
      {s: 84, e: 158, dx: 120, dy: 110, dry: 10, drx: 6, dLogZoom: Math.log(1.12), ez: AE_EASE.aeFlowSym},
      {s: 128, e: 204, dx: -60, dy: 60, dry: -6, dLogZoom: Math.log(0.84), ez: AE_EASE.aeFlowSmooth},
      {s: 212, e: 240, dx: exitWhipX * 0.25, ez: AE_EASE.linear},
    ],
    {
      x: enterOffset.value - 20,
      y: -140,
      z: 0,
      rx: -2,
      ry: -4,
      rz: 0,
      zoom: 1.0,
      focalLength: 920,
    },
    {
      autoBank: {gain: 0.085, maxDeg: 6.5},
    }
  );

  // Bass-driven subtle chromatic flash + speed-coupled chromatic split
  const chromaAmount = Math.min(8, cam.velocity.speed2D * 0.14 + (bass > 0.65 ? bass * 3.5 : 0));

  const bgShiftX = 50 + Math.sin(f * 0.03) * 18;
  const bgShiftY = 48 + Math.cos(f * 0.024) * 14;
  const bg = `radial-gradient(circle at ${bgShiftX}% ${bgShiftY}%, #131B2E 0%, #070910 56%, #030407 100%)`;

  const lines: CurvedLyricLine[] = [
    {
      words: ['MOTION', 'THAT', 'FLOWS'],
      startFrame: 6,
      stagger: 8,
      accent: {FLOWS: {color: '#38BDF8', glowColor: '#38BDF8', intensity: 1.25}},
    },
    {
      words: ['NEVER', 'STOPS', 'DEAD'],
      startFrame: 52,
      stagger: 8,
      accent: {STOPS: {color: '#FF3B30', glowColor: '#FF3B30', intensity: 1.35}},
    },
    {
      words: ['LOCKED', 'OPTICS', '3D'],
      startFrame: 100,
      stagger: 8,
      accent: {OPTICS: {color: '#38BDF8', glowColor: '#22D3EE', intensity: 1.25}},
    },
    {
      words: ['ZERO', 'DEAD', 'FRAMES'],
      startFrame: 148,
      stagger: 8,
      accent: {FRAMES: {color: '#F59E0B', glowColor: '#F59E0B', intensity: 1.25}},
    },
  ];

  const badgeAlpha = interpolate(f, [8, 28], [0, 1], CLAMP);

  return (
    <OpticsCompensation curvature={0.62} vignette={0.6} edgeBlur={0}>
      <Stage3D camera={cam} background={bg} overscan={1.06} shutterAngle={210}>
        <Layer3D x={0} y={0} z={0}>
          <ChromaticSplit
            amount={chromaAmount}
            angleDeg={cam.velocity.angleDeg}
            style={{width: 1080, height: 480}}
          >
            <CurvedLyricStage
              lines={lines}
              f={f}
              lineHeight={106}
              fontSize={60}
              curveDepthPx={100}
              canvasWidth={1080}
              color="#F8FAFC"
            />
          </ChromaticSplit>
        </Layer3D>
      </Stage3D>

      {/* Top Style Watermark */}
      <div
        style={{
          position: 'absolute',
          top: 44,
          left: 48,
          opacity: badgeAlpha * 0.72,
          fontFamily: '"Inter", sans-serif',
          fontSize: 15,
          fontWeight: 700,
          letterSpacing: '0.14em',
          color: '#7DD3FC',
          pointerEvents: 'none',
        }}
      >
        STYLE 02 // CURVED LYRIC FLOW + DEEP GLOW
      </div>
    </OpticsCompensation>
  );
};

export const Scene2KineticLyric: React.FC<{standalone?: boolean}> = ({
  standalone = false,
}) => {
  const f = useCurrentFrame();
  // Gate Tier 2 physical subframe shutter blur strictly to narrow hero whip windows
  const inWhipWindow = f <= 14 || f >= 220;

  return (
    <ShutterMotionBlur active={inWhipWindow} shutterAngle={200} samples={4}>
      <Scene2Inner standalone={standalone} />
    </ShutterMotionBlur>
  );
};
