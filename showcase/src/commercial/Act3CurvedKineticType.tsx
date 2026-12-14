import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  ChromaticSplit,
  DeepGlow,
  EditorialHeadline,
  Layer3D,
  OpticsCompensation,
  ShutterMotionBlur,
  Stage3D,
  VariableKineticText,
  FONT_STACKS,
  evalCameraRig3D,
  handoffExit,
} from '@open-mograph';

export const ACT3_DURATION = 186; // 6.20s - 9.30s @ 60fps

const Act3Inner: React.FC = () => {
  const f = useCurrentFrame();

  // Aggressive overlapping 6-DOF camera arcs (zero stops!)
  const exitWhipX = handoffExit(f, ACT3_DURATION, 22, -620, 2.2);
  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 56, dx: 85, dy: 12, dry: 8, dLogZoom: Math.log(1.08), ez: AE_EASE.aeFlowTail},
      {s: 38, e: 102, dx: -140, dy: 82, dry: -13, dLogZoom: Math.log(1.07), ez: AE_EASE.aeFlowMid},
      {s: 78, e: 146, dx: 95, dy: 80, dry: 10, drx: 6, dLogZoom: Math.log(1.06), ez: AE_EASE.aeFlowSym},
      {s: 124, e: 186, dx: -40 + exitWhipX * 0.25, dy: -46, dry: -5, dLogZoom: Math.log(0.88), ez: AE_EASE.snappyWhip},
    ],
    {
      x: -16,
      y: -96,
      z: 0,
      rx: -2,
      ry: -4,
      rz: 0,
      zoom: 0.96,
      focalLength: 960,
    },
    {autoBank: {gain: 0.09, maxDeg: 7.0}}
  );

  // Instantaneous speed drives live Roboto Flex wdth + slnt stretch AND chromatic dispersion
  const speed = cam.velocity.speed2D;
  const chromaAmt = Math.min(7.5, speed * 0.16);

  // Match-Cut 3 -> 4: Crisp glowing white 3D lens frame expanding to align with Act 4 slabs
  const frameOutP = interpolate(f, [152, 184], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  const textExitFade = interpolate(f, [152, 174], [1, 0], CLAMP);

  // Active line index for 3D curved depth feel
  const activeLine = f < 46 ? 0 : f < 94 ? 1 : 2;
  const lineStyle = (idx: number): React.CSSProperties => {
    const dist = idx - activeLine;
    return {
      transform: `translateZ(${(-Math.abs(dist) * 48).toFixed(1)}px) rotateX(${(dist * 7).toFixed(2)}deg)`,
      opacity: f < idx * 44 ? 0 : Math.max(0.26, 1 - Math.abs(dist) * 0.38) * textExitFade,
      transformStyle: 'preserve-3d',
    };
  };

  return (
    <OpticsCompensation curvature={0.62} vignette={0.62} edgeBlur={0}>
      <Stage3D camera={cam} background="#0A0A0C" overscan={1.06} shutterAngle={220} maxBlurPx={36}>
        <Layer3D x={0} y={0} z={0}>
          <ChromaticSplit
            amount={chromaAmt}
            angleDeg={cam.velocity.angleDeg}
            style={{width: 1180, height: 420}}
          >
            {/* Line 1: Zero dead stops. */}
            <div style={{position: 'absolute', top: 0, left: 0, width: 1180, ...lineStyle(0)}}>
              <EditorialHeadline
                f={f}
                startFrame={0}
                stagger={7}
                dur={16}
                canvasWidth={1180}
                fontSize={72}
                gap={20}
                defaultColor="#F4F4F5"
                tokens={[
                  {text: 'Zero', variant: 'grotesque', wght: 350, wdth: 96},
                  {
                    text: 'dead stops.',
                    variant: 'serifItalic',
                    color: '#FFFFFF',
                    scale: 1.18,
                    glowColor: '#FFFFFF',
                    glowIntensity: 0.55,
                  },
                ]}
              />
            </div>

            {/* Line 2: Locked optical zoom. */}
            <div style={{position: 'absolute', top: 116, left: 0, width: 1180, ...lineStyle(1)}}>
              <EditorialHeadline
                f={f}
                startFrame={46}
                stagger={7}
                dur={16}
                canvasWidth={1180}
                fontSize={74}
                gap={20}
                defaultColor="#F4F4F5"
                tokens={[
                  {text: 'Locked', variant: 'grotesque', wght: 820, wdth: 114},
                  {text: 'optical', variant: 'grotesque', wght: 500, wdth: 100},
                  {
                    text: 'zoom.',
                    variant: 'serifItalic',
                    color: '#FF3B1D',
                    scale: 1.22,
                    glowColor: '#FF3B1D',
                    glowIntensity: 1.05,
                  },
                ]}
              />
            </div>

            {/* Line 3: Velocity-coupled variable axes stretching live with camera speed */}
            <div
              style={{
                position: 'absolute',
                top: 236,
                left: 0,
                width: 1180,
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'center',
                gap: 22,
                ...lineStyle(2),
              }}
            >
              <VariableKineticText
                text="True"
                axes={{wght: 420, wdth: 100}}
                fontSize={72}
                color="#A1A1AA"
              />
              <DeepGlow color="#FFFFFF" intensity={0.45} radius={6}>
                <VariableKineticText
                  text="velocity"
                  velocitySpeed={speed * 1.45}
                  baseAxes={{wght: 780, wdth: 108, slnt: 0}}
                  fontSize={78}
                  color="#FFFFFF"
                />
              </DeepGlow>
              <VariableKineticText
                text="blur."
                fontFamily={FONT_STACKS.editorialSerif}
                italic
                axes={{wght: 400}}
                fontSize={88}
                color="#FF3B1D"
              />
            </div>
          </ChromaticSplit>
        </Layer3D>
      </Stage3D>

      {/* Match-Cut 3 -> 4 Lens Frame Portal */}
      {frameOutP > 0.01 && (
        <AbsoluteFill
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 440,
              height: 276,
              borderRadius: 20,
              border: '2px solid rgba(255,255,255,0.72)',
              boxShadow: '0 0 36px rgba(255,255,255,0.18)',
              opacity: frameOutP,
              transform: `scale(${(0.35 + frameOutP * 0.65).toFixed(4)})`,
            }}
          />
        </AbsoluteFill>
      )}
    </OpticsCompensation>
  );
};

export const Act3CurvedKineticType: React.FC = () => {
  const f = useCurrentFrame();
  // Gate Tier 2 physical subframe shutter blur strictly onto the outgoing whip
  const inWhip = f >= 156;
  return (
    <ShutterMotionBlur active={inWhip} shutterAngle={210} samples={4}>
      <Act3Inner />
    </ShutterMotionBlur>
  );
};
