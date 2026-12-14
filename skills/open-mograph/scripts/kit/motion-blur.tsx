import React, {createContext, useContext, useId} from 'react';
import {CameraMotionBlur} from '@remotion/motion-blur';
import {clamp} from './curves';
import {
  computeDirectionalBlurParams,
  type CameraState3D,
  type CameraVelocity3D,
  type DirectionalBlurParams,
  type VelocityBlurOptions,
} from './camera3d';

export {
  computeDirectionalBlurParams,
  type DirectionalBlurParams,
  type VelocityBlurOptions,
};

export type Camera3DContextValue = {
  state: CameraState3D;
  velocity: CameraVelocity3D;
  viewport: {width: number; height: number};
};

export const Camera3DContext = createContext<Camera3DContextValue | null>(null);

export const useCamera3D = (): Camera3DContextValue | null =>
  useContext(Camera3DContext);

export type VelocityBlurProps = {
  /** Horizontal velocity in px/frame (auto-read from Camera3DContext if omitted) */
  vx?: number;
  /** Vertical velocity in px/frame (auto-read from Camera3DContext if omitted) */
  vy?: number;
  /** Log-zoom rate per frame (auto-read from Camera3DContext if omitted) */
  vLogZoom?: number;
  /** Shutter angle in degrees (180 = cinematic standard, 360 = heavy AE smear) */
  shutterAngle?: number;
  /** Max directional blur stdDeviation in px */
  maxBlurPx?: number;
  /** Multiplier on directional speed -> blur px */
  gain?: number;
  /** Multiplier on radial zoom streak intensity */
  zoomBlurGain?: number;
  /** Optional duplicated echoes for lightweight leaf elements (0 = fast zero-clone radial optical overlay) */
  radialEchoes?: number;
  /** Below this blur px, SVG filter is bypassed cleanly */
  threshold?: number;
  /** Extra scale padding during blur to prevent filter-edge clipping */
  overscan?: number;
  /** Optional style applied to outer container */
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * Tier 1 Analytical Velocity-Based Motion Blur (1x render cost):
 * Rotates an SVG <feGaussianBlur stdDeviation="blur 0" /> strictly along the
 * instantaneous 360-degree motion vector. When rapid optical zoom triggers without
 * DOM cloning (`radialEchoes = 0`), applies a zero-clone optical radial vignette pulse
 * plus subtle single-pass blur so full Stage3D compositions stay fast.
 */
export const VelocityBlur: React.FC<VelocityBlurProps> = ({
  vx: propVx,
  vy: propVy,
  vLogZoom: propVLogZoom,
  shutterAngle = 180,
  maxBlurPx = 36,
  gain = 0.55,
  zoomBlurGain = 1.0,
  radialEchoes = 0,
  threshold = 0.65,
  overscan = 1,
  style,
  children,
}) => {
  const ctx = useCamera3D();
  const rawId = useId();
  const filterId = `om-vblur-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const vx = propVx ?? (ctx ? -ctx.velocity.vx * ctx.state.zoom : 0);
  const vy = propVy ?? (ctx ? -ctx.velocity.vy * ctx.state.zoom : 0);
  const vLogZoom = propVLogZoom ?? (ctx ? ctx.velocity.vLogZoom : 0);

  const params = computeDirectionalBlurParams(vx, vy, vLogZoom, {
    shutterAngle,
    maxBlurPx,
    gain,
    zoomBlurGain,
    threshold,
  });

  if (!params.isDirActive && !params.isRadialActive) {
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          ...style,
        }}
      >
        {children}
      </div>
    );
  }

  const radialSign = vLogZoom >= 0 ? 1 : -1;
  const echoCount =
    params.isRadialActive && radialEchoes > 0
      ? clamp(Math.round(radialEchoes), 1, 5)
      : 0;
  const singlePassRadialBlur =
    !params.isDirActive && params.isRadialActive && echoCount === 0
      ? Math.min(6, params.radialIntensity * 5)
      : 0;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        transform: overscan !== 1 ? `scale(${overscan})` : undefined,
        transformOrigin: '50% 50%',
        ...style,
      }}
    >
      {params.isDirActive && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          style={{position: 'absolute', pointerEvents: 'none'}}
        >
          <defs>
            <filter
              id={filterId}
              x="-30%"
              y="-30%"
              width="160%"
              height="160%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${params.dirBlurPx.toFixed(2)} 0`}
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* Main content blurred strictly along motion vector theta */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transform: params.isDirActive
            ? `rotate(${params.angleDeg.toFixed(2)}deg)`
            : undefined,
          transformOrigin: '50% 50%',
          filter: params.isDirActive
            ? `url(#${filterId})`
            : singlePassRadialBlur > 0.35
              ? `blur(${singlePassRadialBlur.toFixed(1)}px)`
              : undefined,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            transform: params.isDirActive
              ? `rotate(${(-params.angleDeg).toFixed(2)}deg)`
              : undefined,
            transformOrigin: '50% 50%',
          }}
        >
          {children}
        </div>
      </div>

      {/* Zero-clone radial optical zoom speed vignette when radialEchoes === 0 */}
      {params.isRadialActive && echoCount === 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background: `radial-gradient(ellipse 64% 64% at 50% 50%, transparent 45%, rgba(255,255,255,${(params.radialIntensity * 0.08).toFixed(3)}) 78%, rgba(125,211,252,${(params.radialIntensity * 0.14).toFixed(3)}) 100%)`,
          }}
        />
      )}

      {/* Optional opt-in radial echoes for lightweight leaf elements */}
      {echoCount > 0 &&
        Array.from({length: echoCount}).map((_, idx) => {
          const step = (idx + 1) / (echoCount + 1);
          const scaleDelta =
            radialSign * step * params.radialIntensity * 0.085;
          const echoScale = 1 + scaleDelta;
          const echoOpacity = params.radialIntensity * (1 - step) * 0.22;
          const echoBlur = 1.2 + step * params.radialIntensity * 6;
          return (
            <div
              key={idx}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                opacity: echoOpacity,
                transform: `scale(${echoScale.toFixed(4)})`,
                transformOrigin: '50% 50%',
                filter: `blur(${echoBlur.toFixed(1)}px)`,
              }}
            >
              {children}
            </div>
          );
        })}
    </div>
  );
};

export type ShutterMotionBlurProps = {
  /** Enable physical subframe sampling only during active whip/rotation windows */
  active?: boolean;
  shutterAngle?: number;
  samples?: number;
  children: React.ReactNode;
};

/**
 * Tier 2 Physical Sub-Frame Shutter Blur (wraps @remotion/motion-blur CameraMotionBlur).
 * IMPORTANT: Any child animating on frame must call `useCurrentFrame()` INSIDE this
 * wrapper so each temporal sample receives its offset timestamp.
 */
export const ShutterMotionBlur: React.FC<ShutterMotionBlurProps> = ({
  active = true,
  shutterAngle = 180,
  samples = 8,
  children,
}) => {
  if (!active || shutterAngle <= 0 || samples <= 1) {
    return <>{children}</>;
  }
  return (
    <CameraMotionBlur shutterAngle={shutterAngle} samples={samples}>
      {children}
    </CameraMotionBlur>
  );
};
