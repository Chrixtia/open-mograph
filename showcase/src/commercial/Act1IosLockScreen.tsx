import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  EditorialHeadline,
  FONT_STACKS,
  Layer3D,
  Stage3D,
  clamp01,
  evalCameraRig3D,
  evalSpringTrack,
  evalTrack,
  handoffExit,
  safeSpring,
} from '@open-mograph';
import {
  DynamicIslandPill,
  GlassSurface25D,
  IosStatusBar,
  SunlitMeshBackdrop,
} from './IosChrome';

export const ACT1_DURATION = 168; // 0.00s - 2.80s @ 60fps (cut at Beat 169)

export const Act1IosLockScreen: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();

  // Seamless Frame 0 -> Frame 899 seed matching + continuous orbital 2.5D sweep
  const exitPanX = handoffExit(f, ACT1_DURATION, 26, 220, 2.1);
  const cam = evalCameraRig3D(
    f,
    [
      {s: 2, e: 66, drx: 10, dry: -12, dLogZoom: Math.log(1.08), ez: AE_EASE.aeFlowTail},
      {s: 44, e: 132, drx: -2, dry: 21, dy: -16, dLogZoom: Math.log(1.09), ez: AE_EASE.aeFlowMid},
      {s: 128, e: ACT1_DURATION, dx: exitPanX, drx: -3, dry: 5, dLogZoom: Math.log(1.24), ez: AE_EASE.expoIn},
    ],
    {zoom: 1.0, focalLength: 1100, focusZ: 60},
    {autoBank: {gain: 0.055, maxDeg: 4.5}}
  );

  // Defocused Lock Screen chrome fades in cleanly after Frame 0 seed
  const chromeReveal = interpolate(f, [6, 26], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });

  // Dynamic Island elastic lift & expansion on Beat 28
  const islandY = evalTrack(f, [
    {frame: 0, value: 0, mode: 'stop'},
    {frame: 22, value: -165},
    {frame: 52, value: -222},
    {frame: 140, value: -226},
    {frame: ACT1_DURATION, value: -252},
  ]);
  const islandZ = evalTrack(f, [
    {frame: 0, value: 0, mode: 'stop'},
    {frame: 24, value: 38},
    {frame: 56, value: 56},
    {frame: ACT1_DURATION, value: 78},
  ]);
  const islandWidth = evalSpringTrack(
    f,
    [
      {frame: 0, value: 210, mode: 'stop'},
      {frame: 26, value: 520},
      {frame: 138, value: 640},
    ],
    {stiffness: 195, damping: 16, fps}
  ).value;
  const islandHeight = evalSpringTrack(
    f,
    [
      {frame: 0, value: 54, mode: 'stop'},
      {frame: 26, value: 108},
      {frame: 138, value: 118},
    ],
    {stiffness: 205, damping: 17, fps}
  ).value;
  const islandContentOpacity = interpolate(f, [22, 42], [0, 1], CLAMP);

  // Lock screen notification card pops on Beat 57 with specular sweep
  const cardSpring = safeSpring(f, 54, fps, {stiffness: 185, damping: 15, mass: 0.9});
  const cardScale = 0.72 + 0.28 * cardSpring;
  const cardY = evalTrack(f, [
    {frame: 54, value: 230, mode: 'stop'},
    {frame: 92, value: 112},
    {frame: 136, value: 106},
    {frame: ACT1_DURATION, value: 58},
  ]);
  const sweepProg = clamp01((f - 78) / 48);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
      <SunlitMeshBackdrop frame={f} />

      <Stage3D camera={cam} background="transparent" overscan={1.06} shutterAngle={190} maxBlurPx={32}>
        {/* Background Lock Screen Plane (z=-42): defocused depth clock + status bar */}
        <Layer3D x={0} y={0} z={-42} opacity={chromeReveal}>
          <div
            style={{
              width: 960,
              height: 580,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '28px 0 24px',
              filter: 'blur(3.4px) brightness(0.96)',
            }}
          >
            <IosStatusBar mode="light" width={920} />

            <div style={{textAlign: 'center', marginTop: 18}}>
              <div
                style={{
                  fontFamily: FONT_STACKS.uiSans,
                  fontSize: 24,
                  fontWeight: 620,
                  color: 'rgba(17,17,20,0.68)',
                  letterSpacing: '0.02em',
                }}
              >
                Tuesday, December 15
              </div>
              <div
                style={{
                  fontFamily: FONT_STACKS.editorialGrotesque,
                  fontSize: 162,
                  fontWeight: 780,
                  color: 'rgba(17,17,20,0.82)',
                  letterSpacing: '-0.055em',
                  lineHeight: 0.92,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                9:41
              </div>
            </div>

            <div
              style={{
                width: 820,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0 40px',
              }}
            >
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255,255,255,0.58)',
                    border: '1px solid rgba(255,255,255,0.8)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 10px 24px rgba(0,0,0,0.08)',
                  }}
                >
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: idx === 0 ? 4 : '50%',
                      backgroundColor: 'rgba(17,17,20,0.72)',
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </Layer3D>

        {/* Raised Dynamic Island (z=0 -> +78): seamless Frame 0 seed morph */}
        <Layer3D x={0} y={islandY} z={islandZ}>
          <DynamicIslandPill
            width={Math.max(210, islandWidth)}
            height={Math.max(54, islandHeight)}
            radius={Math.max(27, islandHeight * 0.42)}
            frame={f}
            contentOpacity={islandContentOpacity}
            title="OPEN MOGRAPH · 2.5D"
            subtitle="LOCKED ZOOM · ZERO DEAD STOPS"
            accentColor="#FF3B1D"
          />
        </Layer3D>

        {/* Raised Hero #2 (z=+78): Frosted Light-Mode Notification Card */}
        {cardSpring > 0.02 && (
          <Layer3D x={0} y={cardY} z={78} scale={cardScale} opacity={clamp01(cardSpring * 1.4)}>
            <GlassSurface25D
              width={780}
              height={216}
              radius={36}
              mode="light"
              sweepProgress={sweepProg}
              padding="28px 34px"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      background: 'linear-gradient(145deg, #FF3B1D 0%, #EA580C 100%)',
                    }}
                  />
                  <span
                    style={{
                      fontFamily: FONT_STACKS.uiSans,
                      fontSize: 16,
                      fontWeight: 700,
                      color: '#52525B',
                      letterSpacing: '0.02em',
                    }}
                  >
                    STUDIO ENGINE · NOTIFICATION
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: FONT_STACKS.precisionMono,
                    fontSize: 14,
                    color: '#71717A',
                  }}
                >
                  now
                </span>
              </div>

              <EditorialHeadline
                f={f}
                startFrame={58}
                stagger={6}
                dur={16}
                canvasWidth={710}
                fontSize={46}
                gap={14}
                defaultColor="#0A0A0C"
                align="left"
                driftY={-0.02}
                tokens={[
                  {text: 'Motion in code', variant: 'grotesque', wght: 780, wdth: 102},
                  {text: 'that never', variant: 'grotesque', wght: 560, wdth: 100},
                  {
                    text: 'stops.',
                    variant: 'serifItalic',
                    color: '#FF3B1D',
                    scale: 1.22,
                  },
                ]}
              />
            </GlassSurface25D>
          </Layer3D>
        )}
      </Stage3D>
    </div>
  );
};
