import React, {useEffect, useMemo} from 'react';
import {useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  toThreeCameraProps,
  type CameraState3D,
  type CameraVelocity3D,
} from '../camera3d';
import {clamp} from '../curves';
import {createVelocityPostMaterial} from './VelocityShader';

export type ThreeCameraSyncProps = {
  state: CameraState3D;
  viewport: {width: number; height: number};
  pixelsPerUnit?: number;
};

/**
 * Deterministically synchronize Three.js PerspectiveCamera to CameraRig3D on every frame.
 * Purely reactive to Remotion frame state — never relies on frame-delta accumulation.
 */
export const ThreeCameraSync: React.FC<ThreeCameraSyncProps> = ({
  state,
  viewport,
  pixelsPerUnit = 100,
}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const props = toThreeCameraProps(state, viewport, pixelsPerUnit);

  camera.position.set(props.position[0], props.position[1], props.position[2]);
  camera.rotation.order = props.order;
  camera.rotation.set(props.rotation[0], props.rotation[1], props.rotation[2]);
  camera.fov = props.fov;
  camera.aspect = props.aspect;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  return null;
};

export type StudioEnvironmentProps = {
  intensity?: number;
  blur?: number;
};

/**
 * Procedural Studio Softbox Environment (offline-safe PMREM RoomEnvironment).
 * Generates crisp softbox reflections synchronously inside `useMemo` before Remotion's
 * very first `advance()` draw so metallic, anodized, and frosted-glass PBR materials
 * catch commercial reflections instead of looking flat black.
 */
export const StudioEnvironment: React.FC<StudioEnvironmentProps> = ({
  intensity = 1.2,
  blur = 0.04,
}) => {
  const {gl, scene} = useThree();

  const envRT = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pmrem.fromScene(room, blur);
    room.dispose();
    pmrem.dispose();
    scene.environment = rt.texture;
    (scene as THREE.Scene & {environmentIntensity?: number}).environmentIntensity =
      intensity;
    return rt;
  }, [gl, scene, blur, intensity]);

  useEffect(() => {
    return () => {
      if (scene.environment === envRT.texture) {
        scene.environment = null;
      }
      envRT.dispose();
    };
  }, [scene, envRT]);

  return null;
};

export type VelocityPostEffectProps = {
  width: number;
  height: number;
  velocity?: CameraVelocity3D;
  shutterAngle?: number;
  blurGain?: number;
  chromaticGain?: number;
  vignette?: number;
};

/**
 * Tier 3 Three.js Fullscreen GLSL Velocity & Chromatic Post-Processing Pass.
 * Renders the main scene into an offscreen WebGLRenderTarget and composites with
 * directional + radial motion blur driven by CameraVelocity3D uniforms.
 */
export const VelocityPostEffect: React.FC<VelocityPostEffectProps> = ({
  width,
  height,
  velocity,
  shutterAngle = 180,
  blurGain = 0.0011,
  chromaticGain = 0.0018,
  vignette = 0.28,
}) => {
  const {gl, scene, camera} = useThree();

  const material = useMemo(() => createVelocityPostMaterial(), []);
  const quadGeo = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  const postCamera = useMemo(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), []);
  const postScene = useMemo(() => {
    const s = new THREE.Scene();
    const quad = new THREE.Mesh(quadGeo, material);
    quad.frustumCulled = false;
    s.add(quad);
    return s;
  }, [quadGeo, material]);

  const renderTarget = useMemo(() => {
    return new THREE.WebGLRenderTarget(
      Math.max(1, width),
      Math.max(1, height),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      }
    );
  }, [width, height]);

  useEffect(() => {
    return () => {
      renderTarget.dispose();
    };
  }, [renderTarget]);

  useEffect(() => {
    return () => {
      quadGeo.dispose();
      material.dispose();
    };
  }, [quadGeo, material]);

  const shutterScale = clamp(shutterAngle, 0, 720) / 360;
  const vx = velocity ? velocity.vx * shutterScale * blurGain : 0;
  const vy = velocity ? -velocity.vy * shutterScale * blurGain : 0;
  const vZoom = velocity ? velocity.vLogZoom * shutterScale * 0.55 : 0;
  const speedNorm = velocity ? Math.min(1, velocity.speed2D / 40) : 0;

  material.uniforms.uVelocity.value.set(
    clamp(vx, -0.06, 0.06),
    clamp(vy, -0.06, 0.06)
  );
  material.uniforms.uRadialZoom.value = clamp(vZoom, -0.08, 0.08);
  material.uniforms.uChromatic.value = clamp(
    chromaticGain * (0.35 + speedNorm * 1.8),
    0,
    0.015
  );
  material.uniforms.uVignette.value = vignette;
  material.uniforms.tDiffuse.value = renderTarget.texture;

  useFrame(() => {
    gl.setRenderTarget(renderTarget);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(postScene, postCamera);
  }, 1);

  return null;
};

export type StudioLightingProps = {
  keyColor?: string;
  rimColorA?: string;
  rimColorB?: string;
  ambientIntensity?: number;
};

/**
 * Curated 3-point + dual rim studio lighting rig for 3D commercial & product shots.
 */
export const StudioLighting: React.FC<StudioLightingProps> = ({
  keyColor = '#FFFFFF',
  rimColorA = '#FFFFFF',
  rimColorB = '#FF3B1D',
  ambientIntensity = 0.65,
}) => {
  return (
    <>
      <ambientLight intensity={ambientIntensity} />
      <directionalLight position={[5, 7, 6]} intensity={2.6} color={keyColor} />
      <pointLight position={[-5.5, 3.0, -2]} intensity={48} distance={26} color={rimColorA} />
      <pointLight position={[5.5, -2.0, -3]} intensity={42} distance={26} color={rimColorB} />
      <directionalLight position={[0, 4, -5]} intensity={1.3} color="#E2E8F0" />
    </>
  );
};

export type ThreeStageProps = {
  camera: {state: CameraState3D; velocity: CameraVelocity3D};
  pixelsPerUnit?: number;
  enableVelocityShader?: boolean;
  shutterAngle?: number;
  vignette?: number;
  background?: string;
  children: React.ReactNode;
};

/**
 * ThreeStage: Deterministic @remotion/three canvas synced directly to CameraRig3D,
 * equipped with headless-safe preserveDrawingBuffer and optional GLSL velocity shader pass.
 */
export const ThreeStage: React.FC<ThreeStageProps> = ({
  camera,
  pixelsPerUnit = 100,
  enableVelocityShader = true,
  shutterAngle = 180,
  vignette = 0.25,
  background = '#09090B',
  children,
}) => {
  const {width, height} = useVideoConfig();
  const viewport = {width, height};
  const camProps = toThreeCameraProps(camera.state, viewport, pixelsPerUnit);

  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={1}
      gl={{
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      }}
      camera={{
        fov: camProps.fov,
        position: camProps.position,
        near: 0.1,
        far: 300,
      }}
    >
      <color attach="background" args={[background]} />
      <ThreeCameraSync
        state={camera.state}
        viewport={viewport}
        pixelsPerUnit={pixelsPerUnit}
      />
      {children}
      {enableVelocityShader && (
        <VelocityPostEffect
          width={width}
          height={height}
          velocity={camera.velocity}
          shutterAngle={shutterAngle}
          vignette={vignette}
        />
      )}
    </ThreeCanvas>
  );
};
