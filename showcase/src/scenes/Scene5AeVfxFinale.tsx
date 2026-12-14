import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  CrtCollapse,
  DeepGlow,
  Layer3D,
  Stage3D,
  TurbulentReveal,
  evalCameraRig3D,
} from '@open-mograph';

export const SCENE5_DURATION = 146;

export const Scene5AeVfxFinale: React.FC = () => {
  const f = useCurrentFrame();

  const revealProgress = interpolate(f, [4, 62], [0, 1], CLAMP);
  const subSlide = interpolate(f, [32, 64], [38, 0], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  const subAlpha = interpolate(f, [32, 56], [0, 1], CLAMP);
  const lineWidth = interpolate(f, [36, 98], [0, 460], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });

  // Keep camera pushing optically all the way through the hold into CRT collapse
  const cam = evalCameraRig3D(
    f,
    [{s: 0, e: 120, dLogZoom: Math.log(1.18), ez: AE_EASE.aeFlowSmooth}],
    {zoom: 0.96, focalLength: 1100}
  );

  // CRT Anamorphic Collapse at end (f = 114 -> 144)
  const crtProgress = interpolate(f, [114, 144], [0, 1], CLAMP);
  const bgPulse = 16 + Math.sin(f * 0.08) * 6;

  return (
    <CrtCollapse progress={crtProgress} glowColor="#7DD3FC">
      <Stage3D
        camera={cam}
        background={`radial-gradient(circle at 50% 50%, rgba(56,189,248,0.16) 0%, #070A12 ${bgPulse + 38}%, #040508 100%)`}
        overscan={1.04}
      >
        <Layer3D x={0} y={0} z={0}>
          <div
            style={{
              width: 1080,
              height: 1080,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: '"Inter", -apple-system, sans-serif',
            }}
          >
            <TurbulentReveal
              progress={revealProgress}
              maxScale={64}
              baseFrequency={0.03}
              glowColor="#38BDF8"
              glowIntensity={1.15}
            >
              <div
                style={{
                  fontSize: 88,
                  fontWeight: 900,
                  letterSpacing: '-0.045em',
                  color: '#FFFFFF',
                  textAlign: 'center',
                  lineHeight: 1,
                }}
              >
                OPEN MOGRAPH
              </div>
            </TurbulentReveal>

            <div
              style={{
                height: 3,
                width: lineWidth,
                marginTop: 22,
                borderRadius: 99,
                background: 'linear-gradient(90deg, #38BDF8 0%, #F97316 100%)',
                boxShadow: '0 0 18px rgba(56,189,248,0.65)',
              }}
            />

            <div style={{overflow: 'hidden', marginTop: 22}}>
              <div
                style={{
                  opacity: subAlpha,
                  transform: `translateY(${subSlide.toFixed(1)}px)`,
                  fontSize: 19,
                  fontWeight: 700,
                  letterSpacing: '0.2em',
                  color: '#CBD5E1',
                }}
              >
                <DeepGlow color="#38BDF8" intensity={0.45} radius={4}>
                  <span>REMOTION + THREE.JS // MIT SKILL</span>
                </DeepGlow>
              </div>
            </div>
          </div>
        </Layer3D>
      </Stage3D>
    </CrtCollapse>
  );
};
