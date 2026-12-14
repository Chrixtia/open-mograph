import React, {useEffect, useMemo} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  AE_EASE,
  CLAMP,
  FONT_STACKS,
  VariableKineticText,
  clamp01,
  evalCameraRig3D,
  evalTrack,
} from '@open-mograph';
import {StudioEnvironment, StudioLighting, ThreeStage} from '@open-mograph/three';

export const ACT4_DURATION = 174; // Frames 558..732 (2.90s @ 60fps)

interface StudioAssemblyProps {
  f: number;
  orbitProgress: number;
  squareUpProgress: number;
}

const StudioAssembly: React.FC<StudioAssemblyProps> = ({
  f,
  orbitProgress,
  squareUpProgress,
}) => {
  const geometries = useMemo(() => {
    const obsidianSlab = new RoundedBoxGeometry(3.35, 2.12, 0.14, 6, 0.09);
    const glassSlab = new RoundedBoxGeometry(2.86, 1.80, 0.09, 6, 0.08);
    const frameHorizontal = new RoundedBoxGeometry(2.44, 0.068, 0.08, 5, 0.025);
    const frameVertical = new RoundedBoxGeometry(0.068, 1.44, 0.08, 5, 0.025);
    const accentBar = new RoundedBoxGeometry(0.42, 0.036, 0.045, 4, 0.018);
    const torusCore = new THREE.TorusGeometry(0.50, 0.042, 32, 96);
    const innerRing = new THREE.TorusGeometry(0.31, 0.020, 24, 80);
    const studioCyclorama = new THREE.CircleGeometry(6.5, 64);
    return {
      obsidianSlab,
      glassSlab,
      frameHorizontal,
      frameVertical,
      accentBar,
      torusCore,
      innerRing,
      studioCyclorama,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Subtle dark slate studio cyclorama texture so refractive/frosted glass has tonal depth
  const cycTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
      grad.addColorStop(0, '#232632');
      grad.addColorStop(0.5, '#13141B');
      grad.addColorStop(1, '#0A0A0C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      cycTexture?.dispose();
    };
  }, [cycTexture]);

  // Continuous tactile breathing + core rotation so center pixels never stall
  const driftX = Math.sin(f * 0.038) * 0.045;
  const driftY = Math.cos(f * 0.031) * 0.035;
  const torusRotY = f * 0.028 + orbitProgress * 0.85;
  const torusRotX = 0.42 + Math.sin(f * 0.025) * 0.18;

  // Stack tightens smoothly on camera square-up
  const depthSpread = interpolate(squareUpProgress, [0, 1], [1.0, 0.65], CLAMP);
  const assembleX = interpolate(squareUpProgress, [0, 1], [0.76, 0.18], CLAMP);

  return (
    <>
      {/* Subtle soft slate studio backdrop disk so glass & edges separate cleanly from pure black */}
      {cycTexture && (
        <mesh geometry={geometries.studioCyclorama} position={[0.45, 0, -2.6]}>
          <meshBasicMaterial map={cycTexture} depthWrite={false} />
        </mesh>
      )}

      <group position={[assembleX + driftX, driftY, 0]} scale={[1.14, 1.14, 1.14]}>
        {/* Rear Layer: Anodized Obsidian Monolith */}
        <mesh
          geometry={geometries.obsidianSlab}
          position={[-0.24 * depthSpread, 0.14 * depthSpread, -0.68 * depthSpread]}
          rotation={[0.03 * (1 - squareUpProgress), -0.06 * (1 - squareUpProgress), 0]}
        >
          <meshPhysicalMaterial
            color="#151720"
            metalness={0.82}
            roughness={0.24}
            clearcoat={0.9}
            clearcoatRoughness={0.08}
            envMapIntensity={1.9}
          />
        </mesh>

        {/* Core Accent: Signal Vermilion Torus + Brushed Chrome Inner Ring */}
        <group
          position={[0.04, 0.0, -0.22 * depthSpread]}
          rotation={[torusRotX, torusRotY, f * 0.015]}
        >
          <mesh geometry={geometries.torusCore}>
            <meshStandardMaterial
              color="#FF3B1D"
              emissive="#FF3B1D"
              emissiveIntensity={1.4}
              roughness={0.18}
              metalness={0.35}
            />
          </mesh>
          <mesh geometry={geometries.innerRing} rotation={[Math.PI / 2, 0.35, 0]}>
            <meshPhysicalMaterial
              color="#EDF0F5"
              metalness={0.96}
              roughness={0.1}
              envMapIntensity={2.2}
            />
          </mesh>
        </group>

        {/* Middle Layer: Smoked Translucent Studio Glass (alpha translucency avoids flat grey swangle pass) */}
        <mesh
          geometry={geometries.glassSlab}
          position={[0.08 * depthSpread, -0.03 * depthSpread, 0.14 * depthSpread]}
        >
          <meshPhysicalMaterial
            color="#B8C2D4"
            metalness={0.12}
            roughness={0.09}
            clearcoat={1.0}
            clearcoatRoughness={0.04}
            transparent
            opacity={0.24}
            depthWrite={false}
            envMapIntensity={2.4}
          />
        </mesh>

        {/* Front Layer: Gunmetal Machined Titanium Precision Framing Window */}
        <group position={[0.18 * depthSpread, -0.02 * depthSpread, 0.66 * depthSpread]}>
          <mesh geometry={geometries.frameHorizontal} position={[0, 0.72, 0]}>
            <meshPhysicalMaterial
              color="#8C94A4"
              metalness={0.94}
              roughness={0.18}
              clearcoat={0.5}
              envMapIntensity={2.0}
            />
          </mesh>
          <mesh geometry={geometries.frameHorizontal} position={[0, -0.72, 0]}>
            <meshPhysicalMaterial
              color="#8C94A4"
              metalness={0.94}
              roughness={0.18}
              clearcoat={0.5}
              envMapIntensity={2.0}
            />
          </mesh>
          <mesh geometry={geometries.frameVertical} position={[-1.186, 0, 0]}>
            <meshPhysicalMaterial
              color="#8C94A4"
              metalness={0.94}
              roughness={0.18}
              clearcoat={0.5}
              envMapIntensity={2.0}
            />
          </mesh>
          <mesh geometry={geometries.frameVertical} position={[1.186, 0, 0]}>
            <meshPhysicalMaterial
              color="#8C94A4"
              metalness={0.94}
              roughness={0.18}
              clearcoat={0.5}
              envMapIntensity={2.0}
            />
          </mesh>
          {/* Precision vermilion hairline pill on top rail */}
          <mesh geometry={geometries.accentBar} position={[-0.68, 0.72, 0.032]}>
            <meshStandardMaterial
              color="#FF3B1D"
              emissive="#FF3B1D"
              emissiveIntensity={1.05}
              roughness={0.2}
              metalness={0.25}
            />
          </mesh>
        </group>
      </group>
    </>
  );
};

export const Act4ThreeStudio: React.FC = () => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();

  // Continuous 6-DOF orbital push-in: base (-38, 12, -165, rx=14, ry=-32) -> squares up cleanly to ry=0, rx=0!
  const cameraEval = useMemo(
    () =>
      evalCameraRig3D(
        f,
        [
          {
            s: 0,
            e: 56,
            dx: 24,
            dy: -8,
            dz: 62,
            drx: -6,
            dry: 46,
            drz: 2.5,
            dLogZoom: Math.log(1.16),
            ez: AE_EASE.aeFlowTail,
          },
          {
            s: 40,
            e: 118,
            dx: 20,
            dy: -6,
            dz: 58,
            drx: -10,
            dry: 4,
            drz: -1.5,
            dLogZoom: Math.log(1.14),
            ez: AE_EASE.aeFlowMid,
          },
          {
            s: 108,
            e: 160,
            dx: -6,
            dy: 2,
            dz: 45,
            drx: 2,
            dry: -18,
            drz: -1.0,
            dLogZoom: Math.log(1.18),
            ez: AE_EASE.expoSnap,
          },
        ],
        {
          x: -38,
          y: 12,
          z: -165,
          rx: 14,
          ry: -32,
          rz: 0,
          zoom: 0.96,
          focalLength: 1020,
        },
        {
          autoBank: {gain: 0.045, maxDeg: 3.2},
        },
      ),
    [f],
  );

  const orbitProgress = clamp01(f / 122);
  const squareUpProgress = evalTrack(f, [
    {frame: 110, value: 0, mode: 'stop'},
    {frame: 160, value: 1, mode: 'stop'},
  ]);

  // Match-Cut 3 -> 4 bridge: catch Act 3's closing glowing lens outline
  const portalCatch = interpolate(f, [0, 18], [1, 0], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });

  // Foreground split editorial type choreography
  const line1In = interpolate(f, [10, 40], [0, 1], {easing: AE_EASE.expoSnap, ...CLAMP});
  const line2In = interpolate(f, [18, 50], [0, 1], {easing: AE_EASE.expoSnap, ...CLAMP});
  const textExit = interpolate(f, [126, 150], [0, 1], {easing: AE_EASE.expoIn, ...CLAMP});

  const line1Opacity = line1In * (1 - textExit);
  const line2Opacity = line2In * (1 - textExit);
  const textY1 = (1 - line1In) * 34 - textExit * 28;
  const textY2 = (1 - line2In) * 42 - textExit * 34;

  // Dynamic font-variation speed from camera motion + exit whip
  const textSpeed = Math.max(cameraEval.velocity.speed2D * 8, textExit * 1800);

  // Proportional 16:9 centered warm-paper (#F5F2EB) portal expanding out to Act 5 (no edge bleeds)
  const portalP = interpolate(f, [152, 173], [0, 1], {
    easing: AE_EASE.snappyWhip,
    ...CLAMP,
  });
  const portalW = (width + 64) * portalP;
  const portalH = (height + 36) * portalP;
  const portalRadius = (1 - Math.min(1, portalP * 1.15)) * 22;

  return (
    <AbsoluteFill style={{backgroundColor: '#0A0A0C', overflow: 'hidden'}}>
      <ThreeStage
        camera={cameraEval}
        pixelsPerUnit={120}
        enableVelocityShader
        shutterAngle={210}
        vignette={0.22}
        background="#0A0A0C"
      >
        <StudioEnvironment intensity={1.35} blur={0.04} />
        <StudioLighting
          keyColor="#FFFFFF"
          rimColorA="#FFFFFF"
          rimColorB="#FF3B1D"
          ambientIntensity={0.48}
        />
        <StudioAssembly
          f={f}
          orbitProgress={orbitProgress}
          squareUpProgress={squareUpProgress}
        />
      </ThreeStage>

      {/* Match-Cut 3 -> 4 Portal Continuity Outline */}
      {portalCatch > 0.01 && (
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
              opacity: portalCatch,
              transform: `scale(${(1 + (1 - portalCatch) * 0.95).toFixed(4)})`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* Foreground Editorial Split Type */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          paddingLeft: 88,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            transform: `translate3d(0, ${(textY1 * 0.2).toFixed(1)}px, 0)`,
          }}
        >
          <div
            style={{
              width: 34 * line1In * (1 - textExit),
              height: 4,
              backgroundColor: '#FF3B1D',
              marginBottom: 18,
              borderRadius: 2,
            }}
          />
          <div
            style={{
              fontFamily: FONT_STACKS.editorialSerif,
              fontStyle: 'italic',
              fontWeight: 400,
              fontSize: 80,
              lineHeight: 0.94,
              letterSpacing: '-0.02em',
              color: '#F5F2EB',
              opacity: line1Opacity,
              transform: `translate3d(0, ${textY1.toFixed(1)}px, 0)`,
              textShadow: '0 10px 34px rgba(0, 0, 0, 0.55)',
            }}
          >
            Real 3D
          </div>
          <div
            style={{
              marginTop: 6,
              opacity: line2Opacity,
              transform: `translate3d(0, ${textY2.toFixed(1)}px, 0)`,
            }}
          >
            <VariableKineticText
              text="Depth."
              velocitySpeed={textSpeed}
              baseAxes={{wght: 820, wdth: 120, slnt: 0}}
              trackingEm={-0.035}
              fontFamily={FONT_STACKS.editorialGrotesque}
              fontSize={96}
              color="#FFFFFF"
              style={{
                lineHeight: 0.92,
                textShadow: '0 12px 38px rgba(0, 0, 0, 0.6)',
              }}
            />
          </div>
        </div>
      </AbsoluteFill>

      {/* Proportional 16:9 Centered Warm Studio Paper Portal into Act 5 */}
      {portalP > 0.002 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: portalW,
            height: portalH,
            marginLeft: -portalW / 2,
            marginTop: -portalH / 2,
            borderRadius: portalRadius,
            backgroundColor: '#F5F2EB',
            boxShadow: '0 0 60px rgba(245,242,235,0.35)',
          }}
        />
      )}
    </AbsoluteFill>
  );
};
