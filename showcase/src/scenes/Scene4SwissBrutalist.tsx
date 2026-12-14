import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  Layer3D,
  MorphContainer,
  Stage3D,
  evalCameraRig3D,
  evalTrack,
} from '@open-mograph';

export const SCENE4_DURATION = 180;

const MaskedHeadline: React.FC<{
  indexLabel: string;
  title: string;
  f: number;
  start: number;
  accentColor?: string;
}> = ({indexLabel, title, f, start, accentColor = '#0E0F12'}) => {
  const slideP = interpolate(f, [start, start + 26], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  const yPct = (1 - slideP) * 118;

  return (
    <div style={{overflow: 'hidden', padding: '4px 0'}}>
      <div
        style={{
          transform: `translateY(${yPct.toFixed(2)}%)`,
          display: 'flex',
          alignItems: 'baseline',
          gap: 18,
          fontFamily: '"Inter", -apple-system, sans-serif',
        }}
      >
        <span
          style={{
            fontSize: 22,
            fontWeight: 700,
            color: '#FF3B1D',
            letterSpacing: '0.06em',
          }}
        >
          {indexLabel}
        </span>
        <span
          style={{
            fontSize: 64,
            fontWeight: 900,
            letterSpacing: '-0.045em',
            lineHeight: 0.98,
            color: accentColor,
          }}
        >
          {title}
        </span>
      </div>
    </div>
  );
};

export const Scene4SwissBrutalist: React.FC<{standalone?: boolean}> = () => {
  const f = useCurrentFrame();

  // Continuous non-stop C1 grid subdivisions kept >= 0.50 so left headlines stay crisp & unclipped
  const colRatio = evalTrack(f, [
    {frame: 0, value: 0.52, mode: 'stop'},
    {frame: 48, value: 0.68},
    {frame: 106, value: 0.52},
    {frame: 152, value: 0.64},
    {frame: 180, value: 0.58, mode: 'stop'},
  ]);
  const rowRatio = evalTrack(f, [
    {frame: 0, value: 0.58, mode: 'stop'},
    {frame: 54, value: 0.42},
    {frame: 118, value: 0.64},
    {frame: 180, value: 0.48, mode: 'stop'},
  ]);

  // Geometric morph tile inside right grid cell
  const shapeW = evalTrack(f, [
    {frame: 12, value: 96, mode: 'stop'},
    {frame: 58, value: 210},
    {frame: 116, value: 132},
    {frame: 170, value: 196, mode: 'stop'},
  ]);
  const shapeR = evalTrack(f, [
    {frame: 12, value: 999, mode: 'stop'},
    {frame: 68, value: 18},
    {frame: 124, value: 999},
    {frame: 170, value: 0, mode: 'stop'},
  ]);
  const shapeRot = interpolate(f, [0, 180], [0, 135], CLAMP);

  // Subtle living camera push + lateral arc so even flat editorial poster has continuous inertia
  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 96, dx: 10, dy: -8, dLogZoom: Math.log(1.05), ez: AE_EASE.aeFlowTail},
      {s: 64, e: 180, dx: -10, dy: 8, dLogZoom: Math.log(1.05), ez: AE_EASE.aeFlowMid},
    ],
    {zoom: 1.0, focalLength: 1200}
  );

  const canvasW = 1080;
  const canvasH = 1080;
  const pad = 56;
  const innerW = canvasW - pad * 2;
  const innerH = canvasH - pad * 2;
  const splitX = Math.round(innerW * colRatio);
  const splitY = Math.round(innerH * rowRatio);

  return (
    <Stage3D camera={cam} background="#F4F1EA" overscan={1.04} maxBlurPx={22}>
      <Layer3D x={0} y={0} z={0}>
        <div
          style={{
            boxSizing: 'border-box',
            width: canvasW,
            height: canvasH,
            padding: pad,
            backgroundColor: '#F4F1EA',
            color: '#0E0F12',
            fontFamily: '"Inter", -apple-system, sans-serif',
          }}
        >
        {/* Top Metadata Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 18,
            borderBottom: '2px solid #0E0F12',
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: '0.12em',
          }}
        >
          <span>STYLE 04 // SWISS BRUTALIST GRID</span>
          <span style={{color: '#FF3B1D'}}>OPEN-MOGRAPH SYSTEM</span>
        </div>

        {/* Dynamic 2x2 Kinetic Grid */}
        <div
          style={{
            position: 'relative',
            width: innerW,
            height: innerH - 46,
          }}
        >
          {/* Vertical Hairline */}
          <div
            style={{
              position: 'absolute',
              left: splitX,
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: '#0E0F12',
            }}
          />
          {/* Horizontal Hairline */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: splitY,
              height: 2,
              backgroundColor: '#0E0F12',
            }}
          />

          {/* Top-Left Cell: Hard-Masked Editorial Headlines */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: splitX - 24,
              height: splitY - 16,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <MaskedHeadline indexLabel="01" title="VELOCITY" f={f} start={6} />
            <MaskedHeadline indexLabel="02" title="3D DEPTH" f={f} start={16} />
            <MaskedHeadline
              indexLabel="03"
              title="NO STOPS"
              f={f}
              start={26}
              accentColor="#FF3B1D"
            />
          </div>

          {/* Top-Right Cell: Ink Black Contrast Block + Morphing Geometric Form */}
          <div
            style={{
              position: 'absolute',
              left: splitX + 18,
              right: 0,
              top: 18,
              height: splitY - 34,
              backgroundColor: '#0E0F12',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <div style={{transform: `rotate(${shapeRot.toFixed(1)}deg)`}}>
              <MorphContainer
                width={shapeW}
                height={shapeW}
                radius={shapeR}
                bg="#FF3B1D"
                border="none"
                shadow={false}
                blurBg={0}
              />
            </div>
          </div>

          {/* Bottom-Left Cell: Continuous Ratio Telemetry */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: splitY + 24,
              width: splitX - 24,
              bottom: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{fontSize: 16, fontWeight: 700, letterSpacing: '0.08em'}}>
              GRID RATIO {(colRatio * 100).toFixed(0)} / {(rowRatio * 100).toFixed(0)}
            </div>
            <div
              style={{
                fontSize: 132,
                fontWeight: 900,
                letterSpacing: '-0.06em',
                lineHeight: 0.84,
              }}
            >
              AE
            </div>
          </div>

          {/* Bottom-Right Cell: Vermilion Strip + Rotating Crosshair */}
          <div
            style={{
              position: 'absolute',
              left: splitX + 18,
              right: 0,
              top: splitY + 24,
              bottom: 0,
              border: '2px solid #0E0F12',
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 14, fontWeight: 800, letterSpacing: '0.1em'}}>
                C¹ HERMITE SPLINE
              </span>
              <svg
                width="36"
                height="36"
                viewBox="0 0 36 36"
                style={{transform: `rotate(${(f * 2.2).toFixed(1)}deg)`}}
              >
                <line x1="18" y1="2" x2="18" y2="34" stroke="#0E0F12" strokeWidth="2.5" />
                <line x1="2" y1="18" x2="34" y2="18" stroke="#0E0F12" strokeWidth="2.5" />
                <circle cx="18" cy="18" r="8" fill="none" stroke="#FF3B1D" strokeWidth="2.5" />
              </svg>
            </div>
            <div
              style={{
                height: 20,
                width: `${Math.round(45 + 48 * Math.abs(Math.sin(f * 0.04)))}%`,
                backgroundColor: '#FF3B1D',
              }}
            />
          </div>
        </div>
        </div>
      </Layer3D>
    </Stage3D>
  );
};
