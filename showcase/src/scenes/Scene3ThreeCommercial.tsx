import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {
  AE_EASE,
  CLAMP,
  ChromaticSplit,
  DeepGlow,
  evalCameraRig3D,
  evalTrack,
} from '@open-mograph';
import {StudioLighting, ThreeStage} from '@open-mograph/three';
import beatSync from '../beat-sync.json';

export const SCENE3_DURATION = 240;

const ProductSculpture: React.FC<{f: number; bass: number}> = ({f, bass}) => {
  const spinY = evalTrack(f, [
    {frame: 0, value: -0.6, mode: 'stop'},
    {frame: 90, value: 0.9},
    {frame: 180, value: 2.3},
    {frame: 240, value: 3.1, mode: 'stop'},
  ]);
  const floatY = Math.sin(f * 0.055) * 0.16;
  const ring1Rot = f * 0.022;
  const ring2Rot = -f * 0.018;
  const pulse = 1 + bass * 0.14;

  const nodes = useMemo(() => {
    return Array.from({length: 18}).map((_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return {
        a,
        r: 2.55 + (i % 3) * 0.35,
        y: ((i % 5) - 2) * 0.24,
        size: 0.045 + (i % 2) * 0.025,
      };
    });
  }, []);

  return (
    <group position={[0, floatY, 0]}>
      {/* Central Beveled Obsidian & Titanium Monolith */}
      <group rotation={[0.28, spinY, 0.14]}>
        <mesh>
          <octahedronGeometry args={[1.18, 0]} />
          <meshPhysicalMaterial
            color="#2B3D5B"
            metalness={0.58}
            roughness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            emissive="#0F294A"
            emissiveIntensity={0.45}
          />
        </mesh>

        {/* Inner Glowing Core Frame */}
        <mesh scale={[0.72 * pulse, 0.72 * pulse, 0.72 * pulse]}>
          <octahedronGeometry args={[1.18, 0]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#0EA5E9"
            emissiveIntensity={1.8 + bass * 1.4}
            wireframe
          />
        </mesh>

        {/* Equator Chrome Belt */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.38, 0.06, 20, 64]} />
          <meshPhysicalMaterial
            color="#F1F5F9"
            metalness={0.85}
            roughness={0.14}
            clearcoat={1.0}
          />
        </mesh>
      </group>

      {/* Outer Cyan Rim Torus */}
      <group rotation={[0.92 + ring1Rot * 0.4, ring1Rot, 0.35]}>
        <mesh>
          <torusGeometry args={[2.05, 0.036, 16, 96]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={2.0 + bass * 0.8}
          />
        </mesh>
      </group>

      {/* Outer Amber Rim Torus */}
      <group rotation={[-0.78, ring2Rot, -0.42 - ring2Rot * 0.35]}>
        <mesh>
          <torusGeometry args={[2.32, 0.028, 16, 96]} />
          <meshStandardMaterial
            color="#F97316"
            emissive="#FB923C"
            emissiveIntensity={1.9 + bass * 0.9}
          />
        </mesh>
      </group>

      {/* Studio Backdrop Ring & Depth Grid at Z = -3.8 */}
      <group position={[0, -floatY, -3.8]}>
        <mesh>
          <torusGeometry args={[3.9, 0.022, 12, 96]} />
          <meshStandardMaterial
            color="#1E3A5F"
            emissive="#38BDF8"
            emissiveIntensity={0.65}
          />
        </mesh>
        <gridHelper
          args={[14, 18, '#1E40AF', '#0F172A']}
          rotation={[Math.PI / 2, 0, 0]}
        />
      </group>

      {/* Deterministic Orbiting Micro-Nodes */}
      {nodes.map((n, idx) => {
        const theta = n.a + f * 0.015;
        return (
          <mesh
            key={idx}
            position={[Math.cos(theta) * n.r, n.y + Math.sin(theta * 2) * 0.12, Math.sin(theta) * n.r]}
          >
            <sphereGeometry args={[n.size, 12, 12]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#7DD3FC' : '#FDBA74'}
              emissive={idx % 2 === 0 ? '#38BDF8' : '#F97316'}
              emissiveIntensity={1.6}
            />
          </mesh>
        );
      })}
    </group>
  );
};

export const Scene3ThreeCommercial: React.FC<{standalone?: boolean}> = () => {
  const f = useCurrentFrame();
  const bass = beatSync.bass[Math.min(452 + f, beatSync.bass.length - 1)] ?? 0.25;

  // 6-DOF CameraRig3D driving ThreeStage PerspectiveCamera + GLSL VelocityShader
  const cam = evalCameraRig3D(
    f,
    [
      {s: 0, e: 96, dry: 26, drx: -10, dLogZoom: Math.log(1.38), ez: AE_EASE.aeFlowTail},
      {s: 66, e: 164, dry: 28, drx: 12, dx: 24, dLogZoom: Math.log(1.25), ez: AE_EASE.aeFlowMid},
      {s: 132, e: 236, dry: -24, dy: -18, dLogZoom: Math.log(0.78), ez: AE_EASE.snappyWhip},
    ],
    {
      x: -12,
      y: 8,
      z: -240,
      rx: 12,
      ry: -26,
      rz: 0,
      zoom: 0.92,
      focalLength: 1050,
    },
    {autoBank: {gain: 0.05, maxDeg: 3.5}}
  );

  const hudOpacity = interpolate(f, [14, 34, 215, 236], [0, 1, 1, 0], CLAMP);
  const chromaAmt = Math.min(5, cam.velocity.speed2D * 0.1 + (bass > 0.7 ? 2.5 : 0));

  return (
    <AbsoluteFill style={{backgroundColor: '#05070B'}}>
      <ThreeStage
        camera={cam}
        pixelsPerUnit={100}
        enableVelocityShader
        shutterAngle={210}
        vignette={0.34}
        background="#05070B"
      >
        <StudioLighting rimColorA="#38BDF8" rimColorB="#F97316" ambientIntensity={0.45} />
        <ProductSculpture f={f} bass={bass} />
      </ThreeStage>

      {/* Synchronized Optical HUD Overlay */}
      <AbsoluteFill style={{pointerEvents: 'none', opacity: hudOpacity, padding: 48}}>
        <ChromaticSplit amount={chromaAmt} angleDeg={cam.velocity.angleDeg}>
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              fontFamily: '"Inter", sans-serif',
            }}
          >
            {/* Top Telemetry */}
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  color: '#38BDF8',
                }}
              >
                STYLE 03 // @REMOTION/THREE STUDIO
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'rgba(226, 232, 240, 0.75)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ZOOM {cam.state.zoom.toFixed(2)}× · RY {cam.state.ry.toFixed(1)}°
              </div>
            </div>

            {/* Bottom Callout */}
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
              <div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#FB923C',
                  }}
                >
                  GLSL VELOCITY SHADER + DUAL RIM
                </div>
                <DeepGlow color="#38BDF8" intensity={0.75} radius={6}>
                  <div
                    style={{
                      fontSize: 44,
                      fontWeight: 800,
                      letterSpacing: '-0.03em',
                      color: '#F8FAFC',
                      marginTop: 4,
                    }}
                  >
                    3D FRUSTUM PARITY
                  </div>
                </DeepGlow>
              </div>
              {/* Animated optical focus reticle */}
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  border: '1.5px solid rgba(56, 189, 248, 0.55)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `rotate(${(f * 1.4).toFixed(1)}deg)`,
                }}
              >
                <div
                  style={{
                    width: 24,
                    height: 24,
                    border: '1.5px solid #FB923C',
                    transform: 'rotate(45deg)',
                  }}
                />
              </div>
            </div>
          </div>
        </ChromaticSplit>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
