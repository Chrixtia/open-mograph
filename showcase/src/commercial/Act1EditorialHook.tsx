import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  EditorialHeadline,
  Layer3D,
  MorphContainer,
  ScaleSlamText,
  Stage3D,
  evalCameraRig3D,
  evalTrack,
  handoffExit,
  safeSpring,
} from '@open-mograph';

export const ACT1_DURATION = 180; // 0.00s - 3.00s @ 60fps

export const Act1EditorialHook: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();

  // Frame 0 starts from the exact 58x58 optical dot matching Frame 899 (seamless loop!)
  const seedScale = interpolate(f, [0, 12], [1, 0], {
    easing: AE_EASE.expoIn,
    ...CLAMP,
  });
  const seedOpacity = interpolate(f, [8, 14], [1, 0], CLAMP);

  // Editorial Hook Copy choreography
  const topLiftY = evalTrack(f, [
    {frame: 0, value: 0, mode: 'stop'},
    {frame: 28, value: 0},
    {frame: 52, value: -54, mode: 'stop'},
  ]);

  const strikeP = interpolate(f, [76, 108], [0, 1], CLAMP);

  // Match-Cut 1 -> 2: Whip camera left while obsidian pill expands from center
  const exitWhipX = handoffExit(f, ACT1_DURATION, 26, -1240, 2.3);
  const cam = evalCameraRig3D(
    f,
    [
      {s: 6, e: 44, dLogZoom: Math.log(1.06), ez: AE_EASE.aeFlowTail},
      {s: 36, e: 146, dy: -6, dLogZoom: Math.log(1.05), ez: AE_EASE.aeFlowMid},
      {s: 142, e: 180, dx: exitWhipX, dLogZoom: Math.log(1.16), ez: AE_EASE.linear},
    ],
    {zoom: 1.0, focalLength: 1100},
    {autoBank: {gain: 0.06, maxDeg: 5.5}}
  );

  // Centered match-cut pill expanding to match Act 2 entry (340x68 obsidian pill)
  const pillActive = f >= 138;
  const pillPop = safeSpring(f, 138, fps, {damping: 14, stiffness: 190, mass: 0.85});
  const pillW = evalTrack(f, [
    {frame: 138, value: 58, mode: 'stop'},
    {frame: 160, value: 240},
    {frame: 180, value: 340, mode: 'stop'},
  ]);
  const pillH = evalTrack(f, [
    {frame: 138, value: 58, mode: 'stop'},
    {frame: 180, value: 68, mode: 'stop'},
  ]);
  const copyFadeOut = interpolate(f, [118, 138], [1, 0], CLAMP);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', backgroundColor: '#F5F2EB'}}>
      <Stage3D camera={cam} background="#F5F2EB" overscan={1.06} shutterAngle={210} maxBlurPx={36}>
        {/* Main Editorial Typography Layer */}
        <Layer3D x={0} y={0} z={0} opacity={copyFadeOut}>
          <div
            style={{
              width: 1160,
              height: 360,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div style={{transform: `translateY(${topLiftY.toFixed(1)}px)`}}>
              <ScaleSlamText
                text="Motion in code"
                f={f}
                startFrame={8}
                dur={28}
                fromScale={4.2}
                toScale={1.0}
                fromTrackingEm={0.14}
                toTrackingEm={-0.04}
                fromWdth={146}
                toWdth={104}
                fromWght={920}
                toWght={760}
                fontSize={88}
                color="#0A0A0C"
              />
            </div>

            <div style={{marginTop: -12}}>
              <EditorialHeadline
                f={f}
                startFrame={36}
                stagger={8}
                dur={18}
                canvasWidth={1160}
                fontSize={72}
                gap={20}
                defaultColor="#0A0A0C"
                tokens={[
                  {text: "shouldn't", variant: 'grotesque', wght: 520, wdth: 100},
                  {text: 'feel like', variant: 'grotesque', wght: 520, wdth: 100},
                  {
                    text: 'slides.',
                    variant: 'serifItalic',
                    color: '#FF3B1D',
                    scale: 1.24,
                    strikeProgress: strikeP,
                    strikeColor: '#0A0A0C',
                  },
                ]}
              />
            </div>
          </div>
        </Layer3D>
      </Stage3D>

      {/* Frame 0 Seamless Loop Seed Dot (matches Frame 899 pixel-for-pixel) */}
      {seedOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 58,
            height: 58,
            marginLeft: -29,
            marginTop: -29,
            borderRadius: 999,
            backgroundColor: '#0A0A0C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: seedOpacity,
            transform: `scale(${seedScale.toFixed(4)})`,
            boxShadow: '0 12px 32px rgba(10,10,12,0.22)',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              backgroundColor: '#FF3B1D',
            }}
          />
        </div>
      )}

      {/* Match-Cut 1 -> 2 Centered Obsidian Pill (reaches 340x68 at frame 180) */}
      {pillActive && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: `translate(-50%, -50%) scale(${clampMin(pillPop, 0.2).toFixed(4)})`,
            pointerEvents: 'none',
          }}
        >
          <MorphContainer
            width={pillW}
            height={pillH}
            radius={999}
            bg="#0E0F13"
            border="1px solid rgba(255,255,255,0.16)"
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                opacity: interpolate(f, [150, 168], [0, 1], CLAMP),
              }}
            >
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  backgroundColor: '#FF3B1D',
                }}
              />
              <span
                style={{
                  fontFamily: '"Inter Variable", sans-serif',
                  fontSize: 18,
                  fontWeight: 600,
                  color: '#F8FAFC',
                  letterSpacing: '-0.02em',
                  whiteSpace: 'nowrap',
                }}
              >
                open-mograph
              </span>
            </div>
          </MorphContainer>
        </div>
      )}
    </div>
  );
};

function clampMin(v: number, min: number): number {
  return Math.max(min, v);
}
