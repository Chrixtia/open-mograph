import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  CursorTypewriter,
  FONT_STACKS,
  GlossyFloor,
  Layer3D,
  MorphContainer,
  SpecularSweep,
  Stage3D,
  clamp01,
  evalCameraRig3D,
  evalTrack,
  lerp,
} from '@open-mograph';

export const ACT2_DURATION = 192; // 3.00s - 6.20s @ 60fps

export const Act2TactileComposer: React.FC = () => {
  const f = useCurrentFrame();

  // Match-Cut 1 -> 2: Unfold from centered 340x68 pill into full 820x456 studio composer
  const cardW = evalTrack(f, [
    {frame: 0, value: 340, mode: 'stop'},
    {frame: 18, value: 640},
    {frame: 38, value: 820, mode: 'stop'},
  ]);
  const cardH = evalTrack(f, [
    {frame: 0, value: 68, mode: 'stop'},
    {frame: 22, value: 320},
    {frame: 40, value: 456, mode: 'stop'},
  ]);
  const cardR = evalTrack(f, [
    {frame: 0, value: 34, mode: 'stop'},
    {frame: 38, value: 24, mode: 'stop'},
  ]);

  // Card 3D tilt: tilts into perspective, then squares up before Locked Optical Zoom dive
  const tiltRx = evalTrack(f, [
    {frame: 0, value: 0, mode: 'stop'},
    {frame: 34, value: 11},
    {frame: 110, value: 8},
    {frame: 158, value: 0, mode: 'stop'},
  ]);
  const tiltRy = evalTrack(f, [
    {frame: 0, value: 0, mode: 'stop'},
    {frame: 34, value: -13},
    {frame: 110, value: -9},
    {frame: 158, value: 0, mode: 'stop'},
  ]);

  // Match-Cut 2 -> 3: Locked Optical Zoom locking dead-center onto dark right preview pane (192, 0)
  const cam = evalCameraRig3D(
    f,
    [
      {s: 8, e: 88, dry: 5, dLogZoom: Math.log(1.08), ez: AE_EASE.aeFlowTail},
      {s: 60, e: 120, dry: -5, ez: AE_EASE.aeFlowMid},
    ],
    {zoom: 1.0, focalLength: 1100},
    {
      autoBank: {gain: 0.04, maxDeg: 3.0},
      lockedZooms: [
        {
          s: 106,
          e: 186,
          fromFocus: {x: 0, y: 0},
          toFocus: {x: 194, y: 0},
          fromZoom: 1.0,
          toZoom: 4.35,
          ez: AE_EASE.expoIn,
        },
      ],
    }
  );

  const pillFade = interpolate(f, [0, 12], [1, 0], CLAMP);
  const uiFade = interpolate(f, [16, 32], [0, 1], CLAMP);
  const sweepProg = interpolate(f, [28, 92], [0, 1], CLAMP);
  const hlProg = interpolate(f, [78, 106], [0, 1], CLAMP);

  // Interactive AE Speed Graph Bezier drag inside right dark preview pane
  const dragP = interpolate(f, [48, 108], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  // Handle moves from stiff corner (0.20, 0.80) -> aggressive AE whip curve (0.88, 0.14)
  const h1x = lerp(64, 245, dragP);
  const h1y = lerp(195, 224, dragP);
  const h2x = lerp(266, 95, dragP);
  const h2y = lerp(65, 36, dragP);

  // Continuous playhead bead traveling smoothly along the Bezier curve
  const beadRaw = ((f - 30) % 72) / 72;
  const beadT = beadRaw < 0 ? 0 : AE_EASE.snappyWhip(clamp01(beadRaw));
  const mt = 1 - beadT;
  const p0 = {x: 34, y: 224};
  const p1 = {x: h1x, y: h1y};
  const p2 = {x: h2x, y: h2y};
  const p3 = {x: 306, y: 36};
  const beadX =
    mt * mt * mt * p0.x +
    3 * mt * mt * beadT * p1.x +
    3 * mt * beadT * beadT * p2.x +
    beadT * beadT * beadT * p3.x;
  const beadY =
    mt * mt * mt * p0.y +
    3 * mt * mt * beadT * p1.y +
    3 * mt * beadT * beadT * p2.y +
    beadT * beadT * beadT * p3.y;

  // Pointer cursor flies in to grab & pull handle h1
  const cursorAlpha = interpolate(f, [32, 42, 122, 138], [0, 1, 1, 0], CLAMP);
  const cursorX = f < 48 ? lerp(320, h1x, clamp01((f - 32) / 16)) : h1x;
  const cursorY = f < 48 ? lerp(250, h1y, clamp01((f - 32) / 16)) : h1y;

  // Fade graph strokes cleanly in final 24 frames so Act 2 -> Act 3 lands on pure #0A0A0C
  const innerGraphFade = interpolate(f, [154, 182], [1, 0], CLAMP);

  // Background transitions cleanly from #F5F2EB paper to #0A0A0C once dive fills viewport
  const diveFill = interpolate(f, [168, 190], [0, 1], CLAMP);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', backgroundColor: '#F5F2EB'}}>
      <Stage3D camera={cam} background="#F5F2EB" overscan={1.04} shutterAngle={190}>
        <Layer3D x={0} y={0} z={0} rx={tiltRx} ry={tiltRy}>
          <GlossyFloor
            reflectionOpacity={0.16 * (1 - diveFill)}
            blurPx={2}
            gap={14}
            shadowOpacity={0.26 * (1 - diveFill)}
          >
            <MorphContainer
              width={cardW}
              height={cardH}
              radius={cardR}
              bg="#121318"
              border="1.5px solid rgba(255,255,255,0.14)"
              blurBg={0}
            >
              {/* Entry pill bridge content (fades smoothly out as window opens) */}
              {pillFade > 0.02 && (
                <div
                  style={{
                    position: 'absolute',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    opacity: pillFade,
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
                      fontFamily: FONT_STACKS.uiSans,
                      fontSize: 18,
                      fontWeight: 600,
                      color: '#F8FAFC',
                      letterSpacing: '-0.02em',
                    }}
                  >
                    open-mograph
                  </span>
                </div>
              )}

              {/* Studio Composer Layout */}
              {uiFade > 0.02 && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    padding: 26,
                    opacity: uiFade,
                    display: 'flex',
                    gap: 24,
                    alignItems: 'center',
                  }}
                >
                  {/* Left Editorial Typography Pane */}
                  <div
                    style={{
                      flex: 1,
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: '8px 6px',
                    }}
                  >
                    <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                      <span style={{width: 10, height: 10, borderRadius: '50%', background: '#3F3F46'}} />
                      <span style={{width: 10, height: 10, borderRadius: '50%', background: '#3F3F46'}} />
                      <span style={{width: 10, height: 10, borderRadius: '50%', background: '#FF3B1D'}} />
                    </div>

                    <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                      <CursorTypewriter
                        text="Every keyframe"
                        f={f}
                        startFrame={20}
                        charsPerSec={28}
                        fontSize={38}
                        fontWeight={600}
                        color="#E4E4E7"
                        cursorColor="transparent"
                      />
                      <CursorTypewriter
                        text="flows."
                        f={f}
                        startFrame={50}
                        charsPerSec={22}
                        fontSize={44}
                        fontWeight={700}
                        color="#FFFFFF"
                        cursorColor="#FF3B1D"
                        highlightWord="flows."
                        highlightProgress={hlProg}
                        highlightColor="#FF3B1D"
                        highlightTextColor="#FFFFFF"
                      />
                    </div>

                    <div
                      style={{
                        fontFamily: FONT_STACKS.precisionMono,
                        fontSize: 13,
                        color: '#71717A',
                        letterSpacing: '0.02em',
                      }}
                    >
                      cubic-bezier(0.85, 0, 0.15, 1)
                    </div>
                  </div>

                  {/* Right Obsidian Viewport (Locked Optical Zoom Target centered at local x=+194) */}
                  <div
                    style={{
                      position: 'relative',
                      width: 382,
                      height: 400,
                      borderRadius: 18,
                      backgroundColor: '#0A0A0C',
                      border: '1px solid rgba(255,255,255,0.1)',
                      overflow: 'hidden',
                    }}
                  >
                    <svg
                      width="340"
                      height="260"
                      viewBox="0 0 340 260"
                      style={{
                        position: 'absolute',
                        left: 21,
                        top: 70,
                        opacity: innerGraphFade,
                      }}
                    >
                      {/* Subtle grid lines */}
                      <line x1="34" y1="224" x2="306" y2="224" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                      <line x1="34" y1="36" x2="34" y2="224" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                      <line x1="34" y1="130" x2="306" y2="130" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />

                      {/* Bezier handles */}
                      <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#FF3B1D" strokeWidth="2" opacity="0.85" />
                      <line x1={p3.x} y1={p3.y} x2={p2.x} y2={p2.y} stroke="rgba(255,255,255,0.45)" strokeWidth="2" />

                      {/* Curve path */}
                      <path
                        d={`M ${p0.x} ${p0.y} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x} ${p3.y}`}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />

                      {/* Handle knots */}
                      <circle cx={p1.x} cy={p1.y} r="7" fill="#FF3B1D" stroke="#FFFFFF" strokeWidth="2" />
                      <circle cx={p2.x} cy={p2.y} r="6" fill="#0A0A0C" stroke="#FFFFFF" strokeWidth="2" />

                      {/* Travelling motion bead */}
                      <circle cx={beadX} cy={beadY} r="7.5" fill="#FF3B1D" />
                      <circle cx={beadX} cy={beadY} r="14" fill="rgba(255,59,29,0.28)" />

                      {/* Interactive Pointer Cursor dragging handle */}
                      {cursorAlpha > 0.02 && (
                        <g
                          transform={`translate(${cursorX.toFixed(1)}, ${cursorY.toFixed(1)})`}
                          opacity={cursorAlpha}
                        >
                          <path
                            d="M 0 0 L 0 22 L 6 17 L 11 27 L 14.5 25.5 L 9.5 15.5 L 17 15.5 Z"
                            fill="#FFFFFF"
                            stroke="#0A0A0C"
                            strokeWidth="1.6"
                          />
                        </g>
                      )}
                    </svg>
                  </div>
                </div>
              )}

              {sweepProg > 0.01 && sweepProg < 0.99 && (
                <SpecularSweep progress={sweepProg} opacity={0.28} />
              )}
            </MorphContainer>
          </GlossyFloor>
        </Layer3D>
      </Stage3D>

      {/* Solid #0A0A0C veil in final frames guarantees pixel-clean Match-Cut 2 -> 3 */}
      {diveFill > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#0A0A0C',
            opacity: diveFill,
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
};
