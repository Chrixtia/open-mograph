import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {
  AE_EASE,
  AutoFitText,
  CLAMP,
  DeepGlow,
  FONT_STACKS,
  Layer3D,
  Stage3D,
  clamp01,
  evalCameraRig3D,
  evalTrack,
  lerp,
} from '@open-mograph';
import {
  DynamicIslandPill,
  GlassSurface25D,
  ObsidianMeshBackdrop,
  SunlitMeshBackdrop,
} from './IosChrome';

export const ACT5_DURATION = 169; // 12.18s - 15.00s @ 60fps (Beats 731 -> 899)
const ACT5_GLOBAL_START = 731;

export const Act5IosSpatialLoop: React.FC = () => {
  const f = useCurrentFrame();
  useVideoConfig();

  // Returns smoothly back to exact camera pose (0,0,0, rx=0, ry=0, rz=0, zoom=1) at local f=168 (Frame 899)
  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 56, drx: 8, dry: 10, dLogZoom: Math.log(0.84), ez: AE_EASE.expoSnap},
      {s: 40, e: 112, dx: 0, drx: -2, dry: -16, dLogZoom: Math.log(1.03), ez: AE_EASE.aeFlowMid},
      {s: 106, e: ACT5_DURATION - 1, drx: -6, dry: 6, dLogZoom: Math.log(1 / (1.22 * 0.84 * 1.03)), ez: AE_EASE.aeFlowTail},
    ],
    {zoom: 1.22, focalLength: 1100, focusZ: 50},
    {autoBank: false}
  );

  // Seamless wallpaper transition Obsidian -> Sunlit matching Frame 0 identically at f=168 (Frame 899)
  const sunlitFade = interpolate(f, [110, 152], [0, 1], {
    easing: AE_EASE.aeFlowMid,
    ...CLAMP,
  });
  const sunlitSampleFrame = Math.round(
    lerp(ACT5_GLOBAL_START + f, 0, clamp01((f - 122) / 46))
  );

  // Content inside Spatial Card fades before morphing into Dynamic Island capsule
  const brandOpacity = interpolate(f, [104, 128], [1, 0], CLAMP);

  // Card dimensions morph continuously down to exact Frame 0 seed: 210 x 54, radius 27, z=0
  const morphW = evalTrack(f, [
    {frame: 0, value: 780, mode: 'stop'},
    {frame: 108, value: 780},
    {frame: 146, value: 360},
    {frame: ACT5_DURATION - 1, value: 210, mode: 'stop'},
  ]);
  const morphH = evalTrack(f, [
    {frame: 0, value: 348, mode: 'stop'},
    {frame: 108, value: 348},
    {frame: 146, value: 104},
    {frame: ACT5_DURATION - 1, value: 54, mode: 'stop'},
  ]);
  const morphR = evalTrack(f, [
    {frame: 0, value: 38, mode: 'stop'},
    {frame: 108, value: 38},
    {frame: ACT5_DURATION - 1, value: 27, mode: 'stop'},
  ]);
  const morphZ = evalTrack(f, [
    {frame: 0, value: 58, mode: 'stop'},
    {frame: 108, value: 58},
    {frame: ACT5_DURATION - 1, value: 0, mode: 'stop'},
  ]);

  // Seed hardware dot + camera lens fades in smoothly during capsule shrink
  const capsuleFade = interpolate(f, [110, 138], [0, 1], CLAMP);
  const sweepProg = clamp01((f - 22) / 54);
  const playhead = clamp01(f / 110);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
      <ObsidianMeshBackdrop frame={ACT5_GLOBAL_START + f} opacity={1 - sunlitFade} />
      {sunlitFade > 0.005 && (
        <SunlitMeshBackdrop frame={sunlitSampleFrame} opacity={sunlitFade} />
      )}

      <Stage3D camera={cam} background="transparent" overscan={1.06} shutterAngle={190} maxBlurPx={30}>
        <Layer3D x={0} y={0} z={morphZ}>
          {capsuleFade < 0.99 ? (
            <GlassSurface25D
              width={Math.max(210, morphW)}
              height={Math.max(54, morphH)}
              radius={Math.max(27, morphR)}
              mode="dark"
              sweepProgress={sweepProg}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: brandOpacity > 0.02 ? '32px 36px' : 0,
              }}
            >
              {brandOpacity > 0.01 && (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    opacity: brandOpacity,
                  }}
                >
                  {/* Top Row: Vermilion App Icon + Title + Editorial Subline */}
                  <div style={{display: 'flex', alignItems: 'center', gap: 24}}>
                    <DeepGlow color="#FF3B1D" intensity={0.75} radius={8} mode="css">
                      <div
                        style={{
                          width: 92,
                          height: 92,
                          borderRadius: 24,
                          background: 'linear-gradient(145deg, #FF3B1D 0%, #EA580C 100%)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 12px 30px rgba(255,59,29,0.4)',
                          flexShrink: 0,
                        }}
                      >
                        <div
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: '50%',
                            border: '6px solid #FFFFFF',
                          }}
                        />
                      </div>
                    </DeepGlow>

                    <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
                      <AutoFitText
                        text="open-mograph"
                        maxWidth={560}
                        maxFontSize={58}
                        minFontSize={32}
                        fontWeight={800}
                        color="#FFFFFF"
                        align="left"
                      />
                      <div
                        style={{
                          fontFamily: FONT_STACKS.editorialSerif,
                          fontStyle: 'italic',
                          fontSize: 30,
                          color: '#D4D4D8',
                          letterSpacing: '-0.01em',
                        }}
                      >
                        After Effects physics for every AI.
                      </div>
                    </div>
                  </div>

                  {/* Middle Row: CLI Install Pill + Live Spectrum */}
                  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16}}>
                    <div
                      style={{
                        padding: '10px 18px',
                        borderRadius: 14,
                        backgroundColor: 'rgba(255,255,255,0.08)',
                        border: '1px solid rgba(255,255,255,0.14)',
                        fontFamily: FONT_STACKS.precisionMono,
                        fontSize: 16,
                        fontWeight: 600,
                        color: '#F8FAFC',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      npx skills add Chrixtia/open-mograph
                    </div>

                    <div style={{display: 'flex', alignItems: 'center', gap: 5, height: 34}}>
                      {[0.45, 0.9, 0.65, 1.0, 0.72, 0.55].map((b, i) => {
                        const bh = Math.round(10 + b * (0.4 + 0.6 * Math.abs(Math.sin(f * 0.25 + i))) * 24);
                        return (
                          <div
                            key={i}
                            style={{
                              width: 5,
                              height: bh,
                              borderRadius: 999,
                              backgroundColor: i % 2 === 0 ? '#FF3B1D' : '#F8FAFC',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Scrubbing Progress Track */}
                  <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                    <div
                      style={{
                        width: '100%',
                        height: 6,
                        borderRadius: 999,
                        backgroundColor: 'rgba(255,255,255,0.14)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${(playhead * 100).toFixed(1)}%`,
                          height: '100%',
                          borderRadius: 999,
                          backgroundColor: '#FFFFFF',
                        }}
                      />
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontFamily: FONT_STACKS.precisionMono,
                        fontSize: 12,
                        color: '#A1A1AA',
                      }}
                    >
                      <span>REMOTION + THREE.JS + HTML CANVAS</span>
                      <span>MIT OPEN SOURCE</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Cross-fade directly into seamless Frame 0 Dynamic Island Pill geometry */}
              {capsuleFade > 0.01 && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    opacity: capsuleFade,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DynamicIslandPill
                    width={Math.max(210, morphW)}
                    height={Math.max(54, morphH)}
                    radius={Math.max(27, morphR)}
                    frame={f}
                    contentOpacity={0}
                    accentColor="#FF3B1D"
                  />
                </div>
              )}
            </GlassSurface25D>
          ) : (
            <DynamicIslandPill
              width={210}
              height={54}
              radius={27}
              frame={f}
              contentOpacity={0}
              accentColor="#FF3B1D"
            />
          )}
        </Layer3D>
      </Stage3D>
    </div>
  );
};
