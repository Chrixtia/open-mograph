import React from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {
  computeDoFBlur,
  toCssCameraStyle,
  type CameraState3D,
  type CameraVelocity3D,
} from './camera3d';
import {Camera3DContext, VelocityBlur, useCamera3D} from './motion-blur';

export const Camera3DProvider: React.FC<{
  state: CameraState3D;
  velocity: CameraVelocity3D;
  viewport?: {width: number; height: number};
  children: React.ReactNode;
}> = ({state, velocity, viewport: propViewport, children}) => {
  const vc = useVideoConfig();
  const viewport = propViewport ?? {width: vc.width, height: vc.height};
  return (
    <Camera3DContext.Provider value={{state, velocity, viewport}}>
      {children}
    </Camera3DContext.Provider>
  );
};

export type Stage3DProps = {
  camera: {state: CameraState3D; velocity: CameraVelocity3D};
  background?: string;
  /** Safe overscan scale inside AbsoluteFill (never uses broken negative inset!) */
  overscan?: number;
  /** Automatically apply Tier 1 directional & radial velocity blur driven by camera velocity */
  velocityBlur?: boolean;
  shutterAngle?: number;
  maxBlurPx?: number;
  children: React.ReactNode;
};

/**
 * Stage3D: Perspective 3D world wrapper driven by CameraRig3D, with safe overscan
 * and automatic Tier 1 VelocityBlur.
 */
export const Stage3D: React.FC<Stage3DProps> = ({
  camera,
  background = '#09090B',
  overscan = 1.04,
  velocityBlur = true,
  shutterAngle = 180,
  maxBlurPx = 32,
  children,
}) => {
  const {width, height} = useVideoConfig();
  const viewport = {width, height};
  const {viewportStyle, worldStyle} = toCssCameraStyle(camera.state, viewport);

  const stageBody = (
    <div
      style={{
        ...viewportStyle,
        transform: overscan !== 1 ? `scale(${overscan})` : undefined,
        transformOrigin: '50% 50%',
      }}
    >
      <div style={worldStyle}>{children}</div>
    </div>
  );

  return (
    <Camera3DProvider state={camera.state} velocity={camera.velocity} viewport={viewport}>
      <AbsoluteFill style={{background, overflow: 'hidden'}}>
        {velocityBlur ? (
          <VelocityBlur shutterAngle={shutterAngle} maxBlurPx={maxBlurPx}>
            {stageBody}
          </VelocityBlur>
        ) : (
          stageBody
        )}
      </AbsoluteFill>
    </Camera3DProvider>
  );
};

export type Layer3DProps = {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  scale?: number;
  /** Optical Depth-of-Field aperture (0 = infinite DoF, 0.015 = cinematic rack-focus) */
  dofAperture?: number;
  maxDofBlurPx?: number;
  opacity?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * Layer3D: Places a centered DOM/SVG element at exact 3D world coordinates (x, y, z)
 * relative to Stage3D center, with optional Z-depth optical rack-focus blur.
 */
export const Layer3D: React.FC<Layer3DProps> = ({
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  scale = 1,
  dofAperture = 0,
  maxDofBlurPx = 18,
  opacity = 1,
  style,
  children,
}) => {
  const ctx = useCamera3D();
  const dofBlur =
    ctx && dofAperture > 0
      ? computeDoFBlur(z, ctx.state, dofAperture, maxDofBlurPx)
      : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        opacity,
        transformStyle: 'preserve-3d',
        transform: `translate(-50%, -50%) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateZ(${rz.toFixed(3)}deg) scale(${scale.toFixed(4)})`,
        filter: dofBlur > 0.25 ? `blur(${dofBlur.toFixed(1)}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export type MorphContainerProps = {
  width: number;
  height: number;
  radius?: number;
  bg?: string;
  border?: string;
  shadow?: boolean;
  blurBg?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
};

/**
 * MorphContainer: Elastic pill / Dynamic Island / Bento card container with
 * layered depth shadows and optional glassmorphism.
 */
export const MorphContainer: React.FC<MorphContainerProps> = ({
  width,
  height,
  radius = 32,
  bg = 'rgba(20, 22, 28, 0.92)',
  border = '1px solid rgba(255,255,255,0.14)',
  shadow = true,
  blurBg = 0,
  style,
  children,
}) => {
  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        borderRadius: radius,
        background: bg,
        border,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: blurBg > 0 ? `blur(${blurBg}px)` : undefined,
        WebkitBackdropFilter: blurBg > 0 ? `blur(${blurBg}px)` : undefined,
        boxShadow: shadow
          ? '0 6px 18px rgba(0,0,0,0.14), 0 24px 48px rgba(0,0,0,0.22), 0 42px 84px rgba(0,0,0,0.16)'
          : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
