import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  AnimatedCounter,
  CLAMP,
  CursorTypewriter,
  FONT_STACKS,
  Layer3D,
  Stage3D,
  clamp01,
  evalCameraRig3D,
  evalTrack,
  handoffEnter,
  handoffExit,
  safeSpring,
} from '@open-mograph';
import {
  GlassSurface25D,
  IOS_APP_ICONS,
  SunlitMeshBackdrop,
} from './IosChrome';

export const ACT3_DURATION = 197; // 6.08s - 9.37s @ 60fps (Beats 365 -> 562)

export const Act3IosSpotlightStack: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();

  // Left-entry inertia from Act 2 whip + oblique yaw swing whip into Dark Control Center
  const enterPanX = handoffEnter(f, 0, 26, -12.0);
  const exitWhipX = handoffExit(f, ACT3_DURATION, 26, 620, 2.3);

  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 82, dx: enterPanX + 185, drx: 10, dry: -11, dLogZoom: Math.log(0.95), ez: AE_EASE.aeFlowTail},
      {s: 62, e: 164, dx: -16, dy: 10, drx: -2, dry: 20, dLogZoom: Math.log(1.06), ez: AE_EASE.aeFlowMid},
      {s: 158, e: ACT3_DURATION, dx: exitWhipX, drx: 4, dry: 14, dLogZoom: Math.log(1.2), ez: AE_EASE.expoIn},
    ],
    {x: -170, rx: 0, ry: -1, zoom: 1.04, focalLength: 1080, focusZ: 74},
    {autoBank: {gain: 0.045, maxDeg: 5.5}}
  );

  // Smart Stack 3D card flip between Spline Graph Slide & QA Score Slide on Beat 85 (global 450)
  const flipDeg = evalTrack(f, [
    {frame: 0, value: 0, mode: 'stop'},
    {frame: 74, value: 0},
    {frame: 98, value: 180},
    {frame: 156, value: 180},
    {frame: ACT3_DURATION, value: 196},
  ]);
  const showBackSlide = flipDeg >= 90;
  const counterStart = 96;
  const drawProg = clamp01((f - 18) / 52);

  // Subtle floating lift on Spotlight bar
  const spotSpring = safeSpring(f, 4, fps, {stiffness: 195, damping: 16});
  const hlProg = clamp01((f - 54) / 24);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
      <SunlitMeshBackdrop frame={365 + f} />

      <Stage3D camera={cam} background="transparent" overscan={1.06} shutterAngle={200} maxBlurPx={34}>
        {/* Defocused 4x4 Apple Home Screen Icon Grid + Dock (z=-52) */}
        <Layer3D x={0} y={14} z={-52}>
          <div
            style={{
              width: 780,
              padding: '26px 36px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 32,
              filter: 'blur(5.4px) brightness(0.86)',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 118px)',
                gap: '26px 56px',
              }}
            >
              {IOS_APP_ICONS.slice(0, 12).map((app) => (
                <div
                  key={app.name}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      width: 102,
                      height: 102,
                      borderRadius: 24,
                      background: app.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 10px 24px rgba(0,0,0,0.16)',
                      overflow: 'hidden',
                    }}
                  >
                    {app.glyph}
                  </div>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.uiSans,
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'rgba(17,17,20,0.85)',
                    }}
                  >
                    {app.name}
                  </span>
                </div>
              ))}
            </div>

            {/* Frosted Home Dock */}
            <div
              style={{
                width: 640,
                height: 118,
                borderRadius: 34,
                backgroundColor: 'rgba(255,255,255,0.52)',
                border: '1px solid rgba(255,255,255,0.72)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-around',
                padding: '0 22px',
              }}
            >
              {IOS_APP_ICONS.slice(12, 16).map((app) => (
                <div
                  key={app.name}
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 20,
                    background: app.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 8px 18px rgba(0,0,0,0.14)',
                  }}
                >
                  {app.glyph}
                </div>
              ))}
            </div>
          </div>
        </Layer3D>

        {/* Raised Hero #1 (z=+62): Frosted Spotlight Search Pill */}
        <Layer3D
          x={0}
          y={-156}
          z={62}
          scale={0.9 + 0.1 * spotSpring}
          opacity={clamp01(spotSpring * 1.5)}
        >
          <GlassSurface25D
            width={710}
            height={86}
            radius={28}
            mode="light"
            sweepProgress={clamp01((f - 18) / 48)}
            padding="0 26px"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
              <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
                <circle cx="12.5" cy="12.5" r="8" stroke="#52525B" strokeWidth="2.8" />
                <path d="M18.5 18.5L24.5 24.5" stroke="#52525B" strokeWidth="2.8" strokeLinecap="round" />
              </svg>
              <CursorTypewriter
                text="open-mograph --ae-physics"
                f={f}
                startFrame={8}
                charsPerSec={32}
                fps={fps}
                fontSize={28}
                fontWeight={680}
                color="#111114"
                cursorColor="#FF3B1D"
                highlightWord="open-mograph"
                highlightProgress={hlProg}
                highlightColor="#FF3B1D"
                highlightTextColor="#FFFFFF"
              />
            </div>

            <div
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                backgroundColor: 'rgba(10,10,12,0.08)',
                fontFamily: FONT_STACKS.precisionMono,
                fontSize: 13,
                fontWeight: 600,
                color: '#3F3F46',
              }}
            >
              ⌘ K
            </div>
          </GlassSurface25D>
        </Layer3D>

        {/* Raised Hero #2 (z=+84): 2.5D Smart Stack Flipping Widget */}
        <Layer3D
          x={0}
          y={72}
          z={84}
          ry={showBackSlide ? flipDeg - 180 : flipDeg}
        >
          <GlassSurface25D
            width={650}
            height={280}
            radius={38}
            mode="light"
            sweepProgress={clamp01((f - 86) / 44)}
            padding="26px 32px"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {!showBackSlide ? (
              <>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.precisionMono,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#71717A',
                      letterSpacing: '0.06em',
                    }}
                  >
                    SMART STACK · C¹ HERMITE VELOCITY
                  </span>
                  <span
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(255,59,29,0.12)',
                      color: '#FF3B1D',
                      fontFamily: FONT_STACKS.precisionMono,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    V ≠ 0 CONTINUOUS
                  </span>
                </div>

                {/* Live Animated C1 Spline Trace */}
                <svg width="584" height="140" viewBox="0 0 620 145" fill="none">
                  <line x1="0" y1="125" x2="620" y2="125" stroke="rgba(17,17,20,0.1)" strokeWidth="2" />
                  <line x1="0" y1="68" x2="620" y2="68" stroke="rgba(17,17,20,0.08)" strokeWidth="1.5" strokeDasharray="6 6" />
                  <path
                    d="M 10 120 C 95 120, 115 24, 210 24 C 295 24, 330 82, 415 36 C 490 0, 535 16, 610 16"
                    stroke="#FF3B1D"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="780"
                    strokeDashoffset={(1 - drawProg) * 780}
                  />
                  <circle
                    cx={10 + 600 * drawProg}
                    cy={interpolate(drawProg, [0, 0.34, 0.67, 1], [120, 24, 36, 16], CLAMP)}
                    r="10"
                    fill="#FF3B1D"
                    stroke="#FFFFFF"
                    strokeWidth="3.5"
                  />
                </svg>

                <div
                  style={{
                    fontFamily: FONT_STACKS.uiSans,
                    fontSize: 18,
                    fontWeight: 620,
                    color: '#27272A',
                  }}
                >
                  Analytical springs &amp; locked zoom hold sub-pixel accuracy.
                </div>
              </>
            ) : (
              <>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.precisionMono,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#71717A',
                      letterSpacing: '0.06em',
                    }}
                  >
                    PROGRAMMATIC QA BENCHMARK
                  </span>
                  <span
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(52,199,89,0.16)',
                      color: '#15803D',
                      fontFamily: FONT_STACKS.precisionMono,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    STRICT PASS
                  </span>
                </div>

                <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
                  <AnimatedCounter
                    value={98}
                    from={62}
                    f={f}
                    startFrame={counterStart}
                    dur={32}
                    suffix="/100"
                    fontSize={80}
                    color="#0A0A0C"
                  />
                  <div style={{display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0}}>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.uiSans,
                        fontSize: 20,
                        fontWeight: 740,
                        color: '#111114',
                      }}
                    >
                      Zero dead stops &middot; 0 edge bleeds
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.precisionMono,
                        fontSize: 13,
                        color: '#52525B',
                      }}
                    >
                      0.00 px drift across 1x → 5x zoom
                    </span>
                  </div>
                </div>

                <div style={{width: '100%', height: 10, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.08)', overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${clamp01((f - counterStart) / 36) * 98}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: 'linear-gradient(90deg, #FF3B1D 0%, #34C759 100%)',
                    }}
                  />
                </div>
              </>
            )}
          </GlassSurface25D>
        </Layer3D>
      </Stage3D>
    </div>
  );
};
