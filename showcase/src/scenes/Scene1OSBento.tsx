import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  GlossyFloor,
  Layer3D,
  MorphContainer,
  SpecularSweep,
  Stage3D,
  evalCameraRig3D,
  evalTrack,
  handoffExit,
  safeSpring,
} from '@open-mograph';
import beatSync from '../beat-sync.json';

export const SCENE1_DURATION = 240;

export const Scene1OSBento: React.FC<{standalone?: boolean}> = ({
  standalone = false,
}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();

  const bass = beatSync.bass[Math.min(f, beatSync.bass.length - 1)] ?? 0.2;

  // 1. Dynamic Island -> Bento Glass Card continuous C1 morph
  const cardWidth = evalTrack(f, [
    {frame: 0, value: 78, mode: 'stop'},
    {frame: 22, value: 368},
    {frame: 52, value: 680},
    {frame: 84, value: 700, mode: 'stop'},
  ]);
  const cardHeight = evalTrack(f, [
    {frame: 0, value: 78, mode: 'stop'},
    {frame: 28, value: 84},
    {frame: 60, value: 420, mode: 'stop'},
  ]);
  const cardRadius = evalTrack(f, [
    {frame: 0, value: 39, mode: 'stop'},
    {frame: 28, value: 42},
    {frame: 64, value: 32, mode: 'stop'},
  ]);

  // 2. 6-DOF Camera Rig with orbital drift + locked optical zoom onto KPI tile (165, -62)
  const exitWhipX = standalone ? 0 : handoffExit(f, SCENE1_DURATION, 20, -760, 2.2);

  const cam = evalCameraRig3D(
    f,
    [
      {s: 12, e: 86, dry: 14, drx: -6, dLogZoom: Math.log(1.12), ez: AE_EASE.aeFlowTail},
      {s: 62, e: 146, dry: 10, drx: -4, dFocusZ: 60, ez: AE_EASE.aeFlowMid},
      {s: 196, e: 240, dx: exitWhipX, ez: AE_EASE.linear},
    ],
    {
      x: exitWhipX * 0.2,
      y: 0,
      z: 0,
      rx: 10,
      ry: -16,
      rz: 0,
      zoom: 1.0,
      focalLength: 1100,
      focusZ: -10,
    },
    {
      autoBank: {gain: 0.06, maxDeg: 4.5},
      lockedZooms: [
        {
          s: 124,
          e: 210,
          fromFocus: {x: 0, y: 0},
          toFocus: {x: 162, y: -58},
          fromZoom: 1.0,
          toZoom: 2.35,
          ez: AE_EASE.expoSnap,
        },
      ],
    }
  );

  // Subtle living background drift
  const bgX = 48 + Math.sin(f * 0.025) * 14;
  const bgY = 38 + Math.cos(f * 0.02) * 12;
  const bgGrad = `radial-gradient(circle at ${bgX}% ${bgY}%, #FFFFFF 0%, #E7EEF8 48%, #CFD9E8 100%)`;

  const lockFade = interpolate(f, [18, 32], [1, 0], CLAMP);
  const pillOpacity = interpolate(f, [16, 26, 46, 58], [0, 1, 1, 0], CLAMP);
  const bentoOpacity = interpolate(f, [44, 62], [0, 1], CLAMP);
  const badgePop = safeSpring(f, 76, fps, {damping: 13, stiffness: 170, mass: 0.85});
  const sweepProgress = interpolate(f, [60, 118], [0, 1], CLAMP);
  const sweepProgress2 = interpolate(f, [136, 194], [0, 1], CLAMP);

  // Live animated metric counter (keeps pixels alive even during zoom lock)
  const blurCounter = Math.round(interpolate(f, [56, 210], [120, 360], CLAMP));
  const driftVal = (Math.max(0, 1 - interpolate(f, [120, 200], [0, 1], CLAMP)) * 0.009).toFixed(3);

  return (
    <Stage3D camera={cam} background={bgGrad} overscan={1.05} shutterAngle={190}>
      {/* Subtle drifting architectural grid at Z = -220 for depth parallax */}
      <Layer3D x={0} y={0} z={-220} opacity={0.42} dofAperture={0}>
        <div
          style={{
            width: 1200,
            height: 1200,
            backgroundImage:
              'radial-gradient(rgba(15, 23, 42, 0.16) 1.5px, transparent 1.5px)',
            backgroundSize: '42px 42px',
          }}
        />
      </Layer3D>

      {/* Main 3D tilted Glass Bento Window + Glossy Floor Reflection */}
      <Layer3D x={0} y={-10} z={0} rx={4} ry={-6} dofAperture={0.012}>
        <GlossyFloor reflectionOpacity={0.22} blurPx={2} gap={14} shadowOpacity={0.28}>
          <MorphContainer
            width={cardWidth}
            height={cardHeight}
            radius={cardRadius}
            bg="linear-gradient(145deg, rgba(16,19,27,0.96) 0%, rgba(26,31,44,0.94) 100%)"
            border="1.5px solid rgba(255,255,255,0.18)"
            blurBg={0}
          >
            {/* Phase 1: Lock Icon */}
            {lockFade > 0.02 && (
              <div
                style={{
                  position: 'absolute',
                  opacity: lockFade,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
                  <rect
                    x="5"
                    y="11"
                    width="14"
                    height="10"
                    rx="3"
                    fill="#34D399"
                  />
                  <path
                    d="M8 11V7a4 4 0 0 1 8 0v1.5"
                    stroke="#34D399"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            )}

            {/* Phase 2: Dynamic Island Unlocked Pill */}
            {pillOpacity > 0.02 && (
              <div
                style={{
                  position: 'absolute',
                  opacity: pillOpacity,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '0 24px',
                  whiteSpace: 'nowrap',
                }}
              >
                <div
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    backgroundColor: '#34D399',
                    boxShadow: '0 0 14px #34D399',
                  }}
                />
                <span
                  style={{
                    fontFamily: '"Inter", sans-serif',
                    fontSize: 22,
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                    color: '#F8FAFC',
                  }}
                >
                  OPEN-MOGRAPH ENGINE
                </span>
              </div>
            )}

            {/* Phase 3: Full Bento Glass Telemetry UI */}
            {bentoOpacity > 0.02 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  padding: 28,
                  opacity: bentoOpacity,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  fontFamily: '"Inter", -apple-system, sans-serif',
                }}
              >
                {/* Header Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: '#FF5F56',
                      }}
                    />
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: '#FFBD2E',
                      }}
                    />
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: '#27C93F',
                      }}
                    />
                    <span
                      style={{
                        marginLeft: 10,
                        fontSize: 16,
                        fontWeight: 600,
                        color: 'rgba(248,250,252,0.72)',
                        letterSpacing: '0.02em',
                      }}
                    >
                      AE RIG // 6-DOF CAMERA
                    </span>
                  </div>
                  <div
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(52, 211, 153, 0.16)',
                      border: '1px solid rgba(52, 211, 153, 0.4)',
                      color: '#34D399',
                      fontSize: 14,
                      fontWeight: 700,
                    }}
                  >
                    60 FPS LIVE
                  </div>
                </div>

                {/* Bento Grid */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.15fr 1fr',
                    gap: 16,
                    height: 292,
                  }}
                >
                  {/* Left Panel: Live Audio Reactive Bars */}
                  <div
                    style={{
                      borderRadius: 20,
                      padding: 20,
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: '#38BDF8',
                          letterSpacing: '0.08em',
                        }}
                      >
                        CONTINUOUS SPLINE
                      </div>
                      <div
                        style={{
                          fontSize: 32,
                          fontWeight: 800,
                          color: '#FFFFFF',
                          marginTop: 6,
                          letterSpacing: '-0.03em',
                        }}
                      >
                        Zero Dead-Stops
                      </div>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-end',
                        gap: 8,
                        height: 86,
                      }}
                    >
                      {Array.from({length: 12}).map((_, idx) => {
                        const wave =
                          0.35 +
                          0.55 *
                            Math.abs(Math.sin(f * 0.11 + idx * 0.55)) *
                            (0.65 + bass * 0.65);
                        return (
                          <div
                            key={idx}
                            style={{
                              flex: 1,
                              height: `${Math.round(wave * 100)}%`,
                              borderRadius: 6,
                              background:
                                idx > 8
                                  ? 'linear-gradient(180deg, #38BDF8 0%, #2563EB 100%)'
                                  : 'rgba(255,255,255,0.22)',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Column: Locked Optical Zoom Hero Target + Shutter */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 16,
                    }}
                  >
                    <div
                      style={{
                        flex: 1,
                        borderRadius: 20,
                        padding: 18,
                        background:
                          'linear-gradient(135deg, rgba(56,189,248,0.22) 0%, rgba(37,99,235,0.14) 100%)',
                        border: '1px solid rgba(56,189,248,0.42)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: '#7DD3FC',
                          letterSpacing: '0.09em',
                        }}
                      >
                        LOCKED OPTICAL ZOOM
                      </div>
                      <div
                        style={{
                          fontSize: 42,
                          fontWeight: 800,
                          color: '#FFFFFF',
                          letterSpacing: '-0.03em',
                          lineHeight: 1,
                        }}
                      >
                        {cam.state.zoom.toFixed(2)}×
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          color: 'rgba(224,242,254,0.78)',
                          fontWeight: 600,
                        }}
                      >
                        DRIFT &lt; {driftVal} px
                      </div>
                    </div>

                    <div
                      style={{
                        height: 112,
                        borderRadius: 20,
                        padding: 18,
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#94A3B8',
                            letterSpacing: '0.08em',
                          }}
                        >
                          SHUTTER BLUR
                        </div>
                        <div
                          style={{
                            fontSize: 28,
                            fontWeight: 800,
                            color: '#F8FAFC',
                            marginTop: 4,
                          }}
                        >
                          {blurCounter}°
                        </div>
                      </div>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: '50%',
                          border: '3px solid #38BDF8',
                          borderTopColor: 'transparent',
                          transform: `rotate(${(f * 7) % 360}deg)`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Diagonal Glass Specular Sweeps */}
            {sweepProgress > 0.01 && sweepProgress < 0.99 && (
              <SpecularSweep progress={sweepProgress} opacity={0.34} />
            )}
            {sweepProgress2 > 0.01 && sweepProgress2 < 0.99 && (
              <SpecularSweep progress={sweepProgress2} opacity={0.28} />
            )}
          </MorphContainer>
        </GlossyFloor>
      </Layer3D>

      {/* Foreground Floating 3D Badge at Z = +110 for unmistakable parallax + rack focus */}
      <Layer3D
        x={-260 + Math.sin(f * 0.06) * 8}
        y={-185 + Math.cos(f * 0.05) * 6}
        z={110}
        scale={badgePop}
        opacity={badgePop}
        dofAperture={0.012}
      >
        <div
          style={{
            padding: '12px 22px',
            borderRadius: 999,
            background: '#0F172A',
            color: '#F8FAFC',
            fontFamily: '"Inter", sans-serif',
            fontSize: 18,
            fontWeight: 700,
            boxShadow: '0 18px 36px rgba(15,23,42,0.32)',
            border: '1px solid rgba(56,189,248,0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              background: '#38BDF8',
            }}
          />
          STYLE 01 // BENTO UI
        </div>
      </Layer3D>
    </Stage3D>
  );
};
