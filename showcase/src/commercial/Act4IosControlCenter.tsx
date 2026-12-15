import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  FONT_STACKS,
  Layer3D,
  Stage3D,
  clamp01,
  evalCameraRig3D,
  evalSpringTrack,
  evalTrack,
  handoffEnter,
  handoffExit,
} from '@open-mograph';
import {
  GlassSurface25D,
  IosStatusBar,
  ObsidianMeshBackdrop,
} from './IosChrome';

export const ACT4_DURATION = 169; // 9.37s - 12.18s @ 60fps (Beats 562 -> 731)

export const Act4IosControlCenter: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();

  // Continuous whip entry + smooth forward optical dolly into Act 5
  const enterPanX = handoffEnter(f, 0, 26, 12.0);
  const exitZ = handoffExit(f, ACT4_DURATION, 26, 150, 2.0);

  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 84, dx: enterPanX - 180, drx: 10, dry: -11, dLogZoom: Math.log(0.94), ez: AE_EASE.aeFlowTail},
      {s: 60, e: 146, dx: 24, dy: -12, dry: 20, dLogZoom: Math.log(1.08), ez: AE_EASE.aeFlowMid},
      {s: 138, e: ACT4_DURATION, dy: 10, dz: exitZ, drx: -5, dry: -4, dLogZoom: Math.log(1.18), ez: AE_EASE.aeFlowSmooth},
    ],
    {x: 165, rx: 2, ry: -5, zoom: 1.05, focalLength: 1080, focusZ: 68},
    {autoBank: {gain: 0.045, maxDeg: 5}}
  );

  // Beat 590 (local 28): Velocity Blur Shutter slider fills smoothly below header (max 68%)
  const shutterFill = evalSpringTrack(
    f,
    [
      {frame: 0, value: 0.34, mode: 'stop'},
      {frame: 26, value: 0.68},
      {frame: 120, value: 0.64},
    ],
    {stiffness: 175, damping: 15, fps}
  ).value;

  // Beat 618 (local 56): 3D Depth toggle snaps to System Green (#34C759)
  const toggleOn = evalSpringTrack(
    f,
    [
      {frame: 0, value: 0, mode: 'stop'},
      {frame: 54, value: 1},
    ],
    {stiffness: 230, damping: 14, fps}
  ).value;

  // Beat 646 (local 84): Procedural Stereo SFX level ramps
  const sfxBoost = evalTrack(f, [
    {frame: 0, value: 0.45, mode: 'stop'},
    {frame: 84, value: 1.0},
    {frame: ACT4_DURATION, value: 0.88},
  ]);

  const sweepA = clamp01((f - 18) / 48);
  const sweepB = clamp01((f - 48) / 48);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
      <ObsidianMeshBackdrop frame={562 + f} />

      <Stage3D camera={cam} background="transparent" overscan={1.06} shutterAngle={190} maxBlurPx={32}>
        {/* Peripheral Control Center Backdrop Chrome (z=-26, softly blurred) */}
        <Layer3D x={0} y={-236} z={-26}>
          <div style={{filter: 'blur(2.4px)', opacity: 0.88}}>
            <IosStatusBar mode="dark" width={860} />
          </div>
        </Layer3D>

        <Layer3D x={-258} y={-88} z={-20}>
          <div style={{filter: 'blur(2.6px)'}}>
            <GlassSurface25D
              width={248}
              height={224}
              radius={36}
              mode="dark"
              padding={22}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 16,
                alignItems: 'center',
                justifyItems: 'center',
              }}
            >
              {['#FF9500', '#0A84FF', '#34C759', '#0A84FF'].map((bg, i) => (
                <div
                  key={i}
                  style={{
                    width: 78,
                    height: 78,
                    borderRadius: '50%',
                    backgroundColor: i === 2 ? 'rgba(255,255,255,0.14)' : bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: i === 1 ? '50%' : 6,
                      border: '3px solid #FFFFFF',
                    }}
                  />
                </div>
              ))}
            </GlassSurface25D>
          </div>
        </Layer3D>

        <Layer3D x={-258} y={124} z={-20}>
          <div style={{filter: 'blur(2.6px)'}}>
            <GlassSurface25D
              width={248}
              height={148}
              radius={36}
              mode="dark"
              padding="22px 24px"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <span
                style={{
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 13,
                  color: '#A1A1AA',
                }}
              >
                FOCUS HIERARCHY
              </span>
              <span
                style={{
                  fontFamily: FONT_STACKS.uiSans,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#FFFFFF',
                }}
              >
                Rack Focus Lock
              </span>
            </GlassSurface25D>
          </div>
        </Layer3D>

        {/* Raised Hero #1 (z=+64): Liquid White Velocity Blur 180° Shutter Slider */}
        <Layer3D x={18} y={14} z={64}>
          <GlassSurface25D
            width={236}
            height={386}
            radius={42}
            mode="dark"
            sweepProgress={sweepA}
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
            }}
          >
            {/* Dark upper track metadata — always clear above liquid white edge */}
            <div
              style={{
                position: 'absolute',
                top: 22,
                left: 22,
                right: 22,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                zIndex: 2,
              }}
            >
              <span
                style={{
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#A1A1AA',
                  letterSpacing: '0.04em',
                }}
              >
                VELOCITY BLUR
              </span>
              <span
                style={{
                  fontFamily: FONT_STACKS.uiSans,
                  fontSize: 32,
                  fontWeight: 800,
                  color: '#FFFFFF',
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1.05,
                }}
              >
                {Math.round((shutterFill / 0.68) * 180)}°
              </span>
            </div>

            {/* Liquid White Fill Bar */}
            <div
              style={{
                width: '100%',
                height: `${clamp01(shutterFill) * 100}%`,
                background: 'linear-gradient(180deg, #FFFFFF 0%, #E5E7EB 100%)',
                borderRadius: '20px 20px 0 0',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                paddingBottom: 24,
              }}
            >
              <div
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  backgroundColor: '#0A0A0C',
                  color: '#FFFFFF',
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                SHUTTER ANGLE
              </div>
            </div>
          </GlassSurface25D>
        </Layer3D>

        {/* Raised Hero #2 (z=+82): Interactive System Green Depth Toggle */}
        <Layer3D x={294} y={-88} z={82}>
          <GlassSurface25D
            width={276}
            height={180}
            radius={38}
            mode="dark"
            sweepProgress={sweepB}
            padding="22px 24px"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <span
                style={{
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#A1A1AA',
                }}
              >
                LAYER3D DOF
              </span>

              {/* Apple iOS Toggle Switch */}
              <div
                style={{
                  width: 78,
                  height: 44,
                  borderRadius: 999,
                  padding: 4,
                  backgroundColor: toggleOn > 0.45 ? '#34C759' : 'rgba(255,255,255,0.2)',
                  boxShadow: toggleOn > 0.45 ? '0 0 24px rgba(52,199,89,0.52)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    backgroundColor: '#FFFFFF',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.32)',
                    transform: `translateX(${(clamp01(toggleOn) * 34).toFixed(1)}px)`,
                  }}
                />
              </div>
            </div>

            <div>
              <div
                style={{
                  fontFamily: FONT_STACKS.uiSans,
                  fontSize: 22,
                  fontWeight: 760,
                  color: '#FFFFFF',
                  letterSpacing: '-0.02em',
                }}
              >
                Spatial Depth
              </div>
              <div
                style={{
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 13,
                  color: toggleOn > 0.45 ? '#34C759' : '#71717A',
                  marginTop: 2,
                }}
              >
                {toggleOn > 0.45 ? 'ACTIVE · RACK LOCKED' : 'STANDBY'}
              </div>
            </div>
          </GlassSurface25D>
        </Layer3D>

        {/* Raised Hero #3 (z=+58): Stereo 48kHz Foley Equalizer Pill */}
        <Layer3D x={294} y={118} z={58}>
          <GlassSurface25D
            width={276}
            height={176}
            radius={38}
            mode="dark"
            padding="22px 24px"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <span
                style={{
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#FF3B1D',
                }}
              >
                48 KHZ FOLEY
              </span>
              <span
                style={{
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 12,
                  color: '#A1A1AA',
                }}
              >
                STEREO WAV
              </span>
            </div>

            <div style={{display: 'flex', alignItems: 'flex-end', gap: 10, height: 58}}>
              {[0.58, 0.92, 0.72, 1.0, 0.66, 0.84, 0.54].map((base, idx) => {
                const wave = 0.45 + 0.55 * Math.abs(Math.sin(f * 0.28 + idx * 0.95));
                const hPx = Math.round(14 + base * wave * sfxBoost * 42);
                return (
                  <div
                    key={idx}
                    style={{
                      flex: 1,
                      height: hPx,
                      borderRadius: 999,
                      background: idx % 2 === 0 ? '#FF3B1D' : '#FFFFFF',
                    }}
                  />
                );
              })}
            </div>

            <div
              style={{
                fontFamily: FONT_STACKS.uiSans,
                fontSize: 17,
                fontWeight: 640,
                color: '#E4E4E7',
              }}
            >
              Whoosh &middot; Tap &middot; Impact
            </div>
          </GlassSurface25D>
        </Layer3D>
      </Stage3D>
    </div>
  );
};
