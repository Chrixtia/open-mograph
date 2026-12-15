import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  FONT_STACKS,
  Layer3D,
  Stage3D,
  clamp01,
  evalCameraRig3D,
  evalSpringTrack,
  evalTrack,
  handoffEnter,
  handoffExit,
  safeSpring,
} from '@open-mograph';
import {
  GlassSurface25D,
  IosSpeechTail,
  IosStatusBar,
  SunlitMeshBackdrop,
} from './IosChrome';

export const ACT2_DURATION = 197; // 2.80s - 6.08s @ 60fps (Beats 169 -> 365)

export const Act2IosMessages: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();

  // Continuous incoming glide + leftward whip bridge into Act 3
  const enterPanX = handoffEnter(f, 0, 28, 7.2);
  const exitWhipX = handoffExit(f, ACT2_DURATION, 26, -780, 2.25);

  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 88, dx: enterPanX - 115, drx: 9, dry: 12, dLogZoom: Math.log(0.94), ez: AE_EASE.aeFlowTail},
      {s: 64, e: 168, dx: 24, dy: -8, drx: -2, dry: -22, dLogZoom: Math.log(1.08), ez: AE_EASE.aeFlowMid},
      {s: 162, e: ACT2_DURATION, dx: exitWhipX, drx: -3, dry: -8, dLogZoom: Math.log(1.16), ez: AE_EASE.linear},
    ],
    {x: 80, rx: 2, ry: -3, zoom: 1.0, focalLength: 1080, focusZ: 45},
    {autoBank: {gain: 0.048, maxDeg: 5.5}}
  );

  // Curved-tail iMessage bubble pops locked to local beats 10, 48, 84
  const b1 = safeSpring(f, 6, fps, {stiffness: 220, damping: 16, mass: 0.85});
  const b2 = safeSpring(f, 44, fps, {stiffness: 205, damping: 15, mass: 0.9});
  const b3 = safeSpring(f, 82, fps, {stiffness: 205, damping: 15, mass: 0.9});

  // Elevated Tapback Heart Pill slams on local Beat 113 (global 281)
  const tapSpring = evalSpringTrack(
    f,
    [
      {frame: 108, value: 0, mode: 'stop'},
      {frame: 113, value: 1.14},
      {frame: 142, value: 1.0},
    ],
    {stiffness: 260, damping: 12, fps}
  ).value;

  const sweepP = clamp01((f - 32) / 56);
  const cardTiltZ = evalTrack(f, [
    {frame: 0, value: 36, mode: 'stop'},
    {frame: 95, value: 44},
    {frame: ACT2_DURATION, value: 52},
  ]);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
      <SunlitMeshBackdrop frame={168 + f} />

      <Stage3D camera={cam} background="transparent" overscan={1.06} shutterAngle={200} maxBlurPx={34}>
        {/* Peripheral iMessage Window Chrome (z=-26, softly blurred) */}
        <Layer3D x={0} y={0} z={-26}>
          <GlassSurface25D
            width={780}
            height={528}
            radius={40}
            mode="light"
            sweepProgress={sweepP}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            {/* Light HIG Nav Header */}
            <div
              style={{
                width: '100%',
                padding: '10px 22px 14px',
                backgroundColor: 'rgba(247,247,249,0.88)',
                borderBottom: '1px solid rgba(0,0,0,0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                filter: 'blur(2.0px)',
              }}
            >
              <IosStatusBar mode="light" width={736} />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 6px',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 6, color: '#007AFF'}}>
                  <span style={{fontSize: 28, fontWeight: 500, lineHeight: 1}}>‹</span>
                  <span
                    style={{
                      backgroundColor: '#007AFF',
                      color: '#FFFFFF',
                      borderRadius: 999,
                      padding: '2px 9px',
                      fontSize: 13,
                      fontWeight: 700,
                      fontFamily: FONT_STACKS.uiSans,
                    }}
                  >
                    12
                  </span>
                </div>

                <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4}}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: 'linear-gradient(145deg, #FF3B1D 0%, #FB7185 100%)',
                      color: '#FFFFFF',
                      fontFamily: FONT_STACKS.uiSans,
                      fontWeight: 700,
                      fontSize: 14,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    AE
                  </div>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.uiSans,
                      fontSize: 13,
                      fontWeight: 650,
                      color: '#111114',
                    }}
                  >
                    AE Studio ›
                  </span>
                </div>

                <svg width="26" height="18" viewBox="0 0 26 18" fill="none">
                  <rect x="1" y="2" width="16" height="14" rx="3.5" stroke="#007AFF" strokeWidth="2" />
                  <path d="M18 6L24.5 3V15L18 12V6Z" stroke="#007AFF" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </div>
            </div>

            {/* Thread Spacer */}
            <div style={{height: 292}} />

            {/* Explicit marginTop Composer Bar (No void!) */}
            <div
              style={{
                width: 720,
                marginTop: 20,
                height: 48,
                borderRadius: 999,
                backgroundColor: '#FFFFFF',
                border: '1px solid rgba(0,0,0,0.1)',
                padding: '0 8px 0 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                filter: 'blur(2.2px)',
              }}
            >
              <span
                style={{
                  fontFamily: FONT_STACKS.uiSans,
                  fontSize: 17,
                  color: '#A1A1AA',
                }}
              >
                iMessage · Storyboard IR verified
              </span>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  backgroundColor: '#007AFF',
                  color: '#FFFFFF',
                  fontSize: 18,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ↑
              </div>
            </div>
          </GlassSurface25D>
        </Layer3D>

        {/* Raised Mid-Plane Bubbles (z=+36..+52) */}
        <Layer3D x={0} y={24} z={cardTiltZ}>
          <div
            style={{
              width: 720,
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
              padding: '12px 10px',
            }}
          >
            {/* Bubble 1: Incoming Grey */}
            <div
              style={{
                alignSelf: 'flex-start',
                position: 'relative',
                maxWidth: 500,
                padding: '16px 22px',
                borderRadius: 24,
                backgroundColor: '#E9E9EB',
                color: '#111114',
                fontFamily: FONT_STACKS.uiSans,
                fontSize: 23,
                fontWeight: 560,
                letterSpacing: '-0.02em',
                boxShadow: '0 10px 26px rgba(0,0,0,0.08)',
                opacity: clamp01(b1 * 1.6),
                transform: `translateY(${((1 - b1) * 26).toFixed(1)}px) scale(${(0.86 + 0.14 * b1).toFixed(4)})`,
              }}
            >
              Can AI code After Effects curves?
              <IosSpeechTail side="left" color="#E9E9EB" />
            </div>

            {/* Bubble 2: Outgoing System Blue */}
            <div
              style={{
                alignSelf: 'flex-end',
                position: 'relative',
                maxWidth: 540,
                padding: '18px 24px',
                borderRadius: 24,
                background: 'linear-gradient(180deg, #0A84FF 0%, #007AFF 100%)',
                color: '#FFFFFF',
                fontFamily: FONT_STACKS.uiSans,
                fontSize: 24,
                fontWeight: 620,
                letterSpacing: '-0.025em',
                boxShadow: '0 14px 32px rgba(0,122,255,0.28)',
                opacity: clamp01(b2 * 1.6),
                transform: `translateY(${((1 - b2) * 26).toFixed(1)}px) scale(${(0.84 + 0.16 * b2).toFixed(4)})`,
              }}
            >
              C¹ splines. Locked zoom. Zero dead stops.
              <IosSpeechTail side="right" color="#007AFF" />
            </div>

            {/* Bubble 3: Incoming Grey */}
            <div
              style={{
                alignSelf: 'flex-start',
                position: 'relative',
                maxWidth: 490,
                padding: '16px 22px',
                borderRadius: 24,
                backgroundColor: '#E9E9EB',
                color: '#111114',
                fontFamily: FONT_STACKS.uiSans,
                fontSize: 23,
                fontWeight: 560,
                letterSpacing: '-0.02em',
                boxShadow: '0 10px 26px rgba(0,0,0,0.08)',
                opacity: clamp01(b3 * 1.6),
                transform: `translateY(${((1 - b3) * 26).toFixed(1)}px) scale(${(0.86 + 0.14 * b3).toFixed(4)})`,
              }}
            >
              With real 3D blur &amp; stereo SFX?
              <IosSpeechTail side="left" color="#E9E9EB" />
            </div>
          </div>
        </Layer3D>

        {/* Raised Hero #2 (z=+88): #FF2D55 Spring-Overshooting Tapback Heart Pill */}
        {f >= 106 && (
          <Layer3D
            x={268}
            y={-28}
            z={88}
            scale={Math.max(0.05, tapSpring)}
            opacity={interpolate(f, [106, 114], [0, 1], CLAMP)}
          >
            <div
              style={{
                width: 82,
                height: 68,
                borderRadius: 34,
                background: 'linear-gradient(145deg, #FF3B6B 0%, #FF2D55 100%)',
                border: '3px solid #FFFFFF',
                boxShadow: '0 16px 36px rgba(255,45,85,0.42)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="34" height="32" viewBox="0 0 24 22" fill="none">
                <path
                  d="M12 20.5C12 20.5 2 13.8 2 6.8C2 3.6 4.5 1 7.6 1C9.5 1 11.2 2 12 3.5C12.8 2 14.5 1 16.4 1C19.5 1 22 3.6 22 6.8C22 13.8 12 20.5 12 20.5Z"
                  fill="#FFFFFF"
                />
              </svg>
            </div>
          </Layer3D>
        )}
      </Stage3D>
    </div>
  );
};
