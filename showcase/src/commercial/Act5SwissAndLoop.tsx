import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  EditorialHeadline,
  FONT_STACKS,
  Layer3D,
  Stage3D,
  TurbulentReveal,
  VariableKineticText,
  evalCameraRig3D,
  evalTrack,
  lerp,
} from '@open-mograph';

export const ACT5_DURATION = 168; // Frames 732..900 (12.20s - 15.00s @ 60fps)

export const Act5SwissAndLoop: React.FC = () => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();

  // Phase A (0..76f): #F5F2EB Swiss editorial poster with continuous micro optical drift & hairlines
  const posterCam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 44, dx: -16, dy: 4, dLogZoom: Math.log(1.07), ez: AE_EASE.aeFlowTail},
      {s: 36, e: 88, dx: 16, dy: -6, dLogZoom: Math.log(1.1), ez: AE_EASE.aeFlowMid},
    ],
    {zoom: 0.96, focalLength: 1080},
    {autoBank: {gain: 0.04, maxDeg: 2.5}},
  );

  const posterLineW = interpolate(f, [0, 28], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  const posterDriftX = interpolate(f, [0, 76], [0, 22], CLAMP);
  const posterExitFade = interpolate(f, [64, 78], [1, 0], CLAMP);

  // Phase B (66..142f): Centered obsidian portal expands cleanly to full frame
  // Phase C (136..167f): Obsidian portal contracts smoothly back to exact 58x58 dot (matching Frame 0!)
  const portalIn = interpolate(f, [66, 94], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  const portalOut = interpolate(f, [136, 167], [0, 1], {
    easing: AE_EASE.snappyWhip,
    ...CLAMP,
  });

  // Portal dimensions seamlessly morph: 16 -> 1280x720 -> 58x58 (exact Frame 0 circle)
  const portalW =
    f < 136
      ? lerp(18, width + 40, portalIn)
      : lerp(width + 40, 58, portalOut);
  const portalH =
    f < 136
      ? lerp(18, height + 40, portalIn)
      : lerp(height + 40, 58, portalOut);
  const portalR =
    f < 136
      ? lerp(999, 0, Math.min(1, portalIn * 1.15))
      : lerp(0, 999, Math.pow(portalOut, 0.55));
  const portalOpacity = interpolate(f, [65, 69], [0, 1], CLAMP);
  const portalShadowAlpha =
    f >= 136 ? lerp(0, 0.22, portalOut) : lerp(0.18, 0, portalIn);

  // Lockup typography inside expanded obsidian stage (78..148f)
  const turbProg = interpolate(f, [80, 114], [0, 1], CLAMP);
  const lockupExit = interpolate(f, [132, 148], [0, 1], {
    easing: AE_EASE.expoIn,
    ...CLAMP,
  });
  const lockupZoom =
    interpolate(f, [80, 148], [0.94, 1.07], CLAMP) *
    interpolate(f, [132, 148], [1, 0.62], {easing: AE_EASE.expoIn, ...CLAMP});
  const lockupOpacity =
    interpolate(f, [78, 92], [0, 1], CLAMP) * (1 - lockupExit);

  // Signal Vermilion center dot rises during final loop convergence -> exact 18x18 dot at f=167 (Frame 899)
  const seedCoreIn = interpolate(f, [140, 162], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });

  // Smooth continuous kinetic breathing: lean slightly on whip entry/exit, crisp upright when settled
  const lockupEntryVel = Math.max(0, 1 - interpolate(f, [78, 102], [0, 1], CLAMP)) * 620;
  const lockupSpeed = f >= 128 ? (f - 128) * 65 : lockupEntryVel;

  return (
    <AbsoluteFill style={{backgroundColor: '#F5F2EB', overflow: 'hidden'}}>
      {/* Phase A: Warm Studio Paper Swiss Poster */}
      {posterExitFade > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: posterExitFade,
          }}
        >
          <Stage3D camera={posterCam} background="#F5F2EB" overscan={1.06} shutterAngle={190} maxBlurPx={24}>
            {/* Architectural Swiss Hairlines sweeping subtly across background */}
            <Layer3D x={0} y={0} z={-40}>
              <div style={{position: 'relative', width: 1120, height: 540}}>
                <div
                  style={{
                    position: 'absolute',
                    left: 40,
                    top: 74,
                    width: 1040 * posterLineW,
                    height: 1.5,
                    backgroundColor: 'rgba(10,10,12,0.16)',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: 40,
                    bottom: 74,
                    width: 1040 * posterLineW,
                    height: 1.5,
                    backgroundColor: 'rgba(10,10,12,0.16)',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: 40 + posterDriftX,
                    top: 52,
                    width: 1.5,
                    height: 436 * posterLineW,
                    backgroundColor: 'rgba(10,10,12,0.12)',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    right: 40 + posterDriftX,
                    top: 52,
                    width: 1.5,
                    height: 436 * posterLineW,
                    backgroundColor: 'rgba(10,10,12,0.12)',
                  }}
                />
              </div>
            </Layer3D>

            {/* Primary Editorial Swiss Lockup */}
            <Layer3D x={0} y={0} z={0}>
              <div
                style={{
                  width: 1040,
                  height: 360,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <EditorialHeadline
                  f={f}
                  startFrame={0}
                  stagger={7}
                  dur={18}
                  canvasWidth={1040}
                  fontSize={62}
                  gap={16}
                  defaultColor="#0A0A0C"
                  tokens={[
                    {text: 'Built', variant: 'serifItalic', color: '#0A0A0C', scale: 1.06},
                    {text: 'for', variant: 'serifItalic', color: '#FF3B1D', scale: 1.06},
                  ]}
                />

                <div style={{marginTop: -4}}>
                  <EditorialHeadline
                    f={f}
                    startFrame={6}
                    stagger={7}
                    dur={18}
                    canvasWidth={1040}
                    fontSize={96}
                    gap={20}
                    defaultColor="#0A0A0C"
                    tokens={[
                      {text: 'Remotion', variant: 'grotesque', wght: 860, wdth: 112},
                      {text: '&', variant: 'serifItalic', color: '#FF3B1D', scale: 1.1},
                      {text: 'Three.js', variant: 'grotesque', wght: 860, wdth: 112},
                    ]}
                  />
                </div>
              </div>
            </Layer3D>
          </Stage3D>
        </div>
      )}

      {/* Phase B & C: Centered Obsidian Portal (expands full-bleed -> contracts to exact Frame 0 seed dot) */}
      {portalOpacity > 0.005 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: portalW,
            height: portalH,
            marginLeft: -portalW / 2,
            marginTop: -portalH / 2,
            borderRadius: portalR,
            backgroundColor: '#0A0A0C',
            boxShadow: `0 12px 32px rgba(10,10,12,${portalShadowAlpha.toFixed(3)})`,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: portalOpacity,
            pointerEvents: 'none',
          }}
        >
          {/* Centered Brand Reveal */}
          {lockupOpacity > 0.01 && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: lockupOpacity,
                transform: `scale(${lockupZoom.toFixed(4)})`,
              }}
            >
              <TurbulentReveal
                progress={turbProg}
                maxScale={48}
                baseFrequency={0.028}
                seed={11}
                glowColor="#FFFFFF"
                glowIntensity={0.65}
              >
                <div style={{display: 'flex', alignItems: 'baseline'}}>
                  <VariableKineticText
                    text="open-mograph"
                    velocitySpeed={lockupSpeed}
                    baseAxes={{wght: 840, wdth: 108, slnt: 0}}
                    trackingEm={-0.04}
                    fontFamily={FONT_STACKS.editorialGrotesque}
                    fontSize={90}
                    color="#FFFFFF"
                  />
                  <span
                    style={{
                      fontFamily: FONT_STACKS.editorialGrotesque,
                      fontWeight: 900,
                      fontSize: 94,
                      color: '#FF3B1D',
                      marginLeft: 2,
                    }}
                  >
                    .
                  </span>
                </div>
              </TurbulentReveal>

              <div
                style={{
                  marginTop: 18,
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 14,
                  opacity: interpolate(f, [96, 114], [0, 1], CLAMP),
                  transform: `translateY(${lerp(14, 0, interpolate(f, [96, 118], [0, 1], {easing: AE_EASE.expoSnap, ...CLAMP})).toFixed(1)}px)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_STACKS.uiSans,
                    fontWeight: 500,
                    fontSize: 28,
                    letterSpacing: '-0.02em',
                    color: '#A1A1AA',
                  }}
                >
                  After Effects physics.
                </span>
                <span
                  style={{
                    fontFamily: FONT_STACKS.editorialSerif,
                    fontStyle: 'italic',
                    fontWeight: 400,
                    fontSize: 34,
                    letterSpacing: '-0.005em',
                    wordSpacing: '0.09em',
                    color: '#F5F2EB',
                  }}
                >
                  Open-source code.
                </span>
              </div>
            </div>
          )}

          {/* Inner Signal Vermilion Core Dot settling at exact Frame 0 coordinates */}
          {seedCoreIn > 0.005 && (
            <div
              style={{
                position: 'absolute',
                width: 18,
                height: 18,
                borderRadius: '50%',
                backgroundColor: '#FF3B1D',
                opacity: seedCoreIn,
                transform: `scale(${lerp(0.15, 1, seedCoreIn).toFixed(4)})`,
              }}
            />
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};
