import type React from 'react';
import {AE_EASE, addDelta, clamp, clamp01, evalTrackWithVelocity, lerp, type KeyframeMode} from './math';

export type Vec2 = {x: number; y: number};
export type Vec3 = {x: number; y: number; z: number};

export type CameraBase3D = {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  zoom?: number;
  focalLength?: number;
  focusZ?: number;
};

export type CameraState3D = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  zoom: number;
  logZoom: number;
  focalLength: number;
  focusZ: number;
};

export type CameraVelocity3D = {
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  vrz: number;
  vLogZoom: number;
  /** Screen-space magnitude in px/frame (normalized around base scale) */
  speed2D: number;
  /** Motion direction angle in degrees */
  angleDeg: number;
};

export type LockedZoomSpec = {
  s: number;
  e: number;
  fromFocus: Vec2;
  toFocus: Vec2;
  fromZoom: number;
  toZoom: number;
  ez?: (t: number) => number;
};

export type CamMove3D = {
  s: number;
  e: number;
  dx?: number;
  dy?: number;
  dz?: number;
  drx?: number;
  dry?: number;
  drz?: number;
  /** Multiplicative zoom factor (e.g., 2.0 zooms 2x in log-space) */
  zoomFactor?: number;
  /** Explicit delta in log-zoom space (ln(zoomFactor)) */
  dLogZoom?: number;
  dFocusZ?: number;
  ez?: (t: number) => number;
};

export type AutoBankConfig = {
  /** Degrees of roll per px/frame of horizontal velocity */
  gain?: number;
  /** Maximum roll angle in degrees */
  maxDeg?: number;
};

export type CameraRig3DOptions = {
  /** Automatic gimbal-like Z-roll banking driven by horizontal velocity */
  autoBank?: AutoBankConfig | boolean;
  /** Optional locked optical zoom segments composed after additive moves */
  lockedZooms?: LockedZoomSpec[];
};

const evalRawCameraPose = (
  frame: number,
  moves: CamMove3D[],
  base: CameraBase3D,
  lockedZooms?: LockedZoomSpec[]
): CameraState3D => {
  let x = base.x ?? 0;
  let y = base.y ?? 0;
  let z = base.z ?? 0;
  let rx = base.rx ?? 0;
  let ry = base.ry ?? 0;
  let rz = base.rz ?? 0;
  let logZoom = Math.log(Math.max(1e-4, base.zoom ?? 1));
  const focalLength = base.focalLength ?? 1100;
  let focusZ = base.focusZ ?? 0;

  for (const m of moves) {
    const ez = m.ez ?? AE_EASE.aeFlowMid;
    if (m.dx) x += addDelta(frame, m.s, m.e, m.dx, ez);
    if (m.dy) y += addDelta(frame, m.s, m.e, m.dy, ez);
    if (m.dz) z += addDelta(frame, m.s, m.e, m.dz, ez);
    if (m.drx) rx += addDelta(frame, m.s, m.e, m.drx, ez);
    if (m.dry) ry += addDelta(frame, m.s, m.e, m.dry, ez);
    if (m.drz) rz += addDelta(frame, m.s, m.e, m.drz, ez);
    if (m.dFocusZ) focusZ += addDelta(frame, m.s, m.e, m.dFocusZ, ez);

    const dLog =
      m.dLogZoom !== undefined
        ? m.dLogZoom
        : m.zoomFactor !== undefined
          ? Math.log(Math.max(1e-4, m.zoomFactor))
          : 0;
    if (dLog !== 0) {
      logZoom += addDelta(frame, m.s, m.e, dLog, ez);
    }
  }

  if (lockedZooms && lockedZooms.length > 0) {
    for (const lz of lockedZooms) {
      if (frame < lz.s) continue;
      const res = evalLockedOpticalZoom(frame, lz);
      const startZoom = Math.max(1e-4, lz.fromZoom);
      logZoom += Math.log(res.zoom / startZoom);
      x += res.x - lz.fromFocus.x;
      y += res.y - lz.fromFocus.y;
    }
  }

  return {
    x,
    y,
    z,
    rx,
    ry,
    rz,
    zoom: Math.exp(logZoom),
    logZoom,
    focalLength,
    focusZ,
  };
};

/**
 * Evaluate a Locked Optical Zoom segment between two focal targets.
 */
export const evalLockedOpticalZoom = (
  frame: number,
  spec: LockedZoomSpec
): {x: number; y: number; zoom: number; u: number} => {
  const span = Math.max(1e-6, spec.e - spec.s);
  const rawU = clamp01((frame - spec.s) / span);
  const u = (spec.ez ?? AE_EASE.aeFlowMid)(rawU);

  const s0 = Math.max(1e-4, spec.fromZoom);
  const s1 = Math.max(1e-4, spec.toZoom);
  const zoom = s0 * Math.pow(s1 / s0, u);

  let w = u;
  if (Math.abs(s1 - s0) > 1e-5) {
    w = (1 / s0 - 1 / zoom) / (1 / s0 - 1 / s1);
  }
  return {
    x: lerp(spec.fromFocus.x, spec.toFocus.x, w),
    y: lerp(spec.fromFocus.y, spec.toFocus.y, w),
    zoom,
    u,
  };
};

/**
 * Helper to create a LockedZoomSpec for cleanly targeting an off-center object.
 */
export const createLockedZoomMove = (spec: LockedZoomSpec): LockedZoomSpec => spec;

/**
 * Evaluate the full 6-DOF CameraRig3D with overlapping additive impulses,
 * exponential optical zoom, exact central-difference velocity vectors, and optional banking.
 */
export const evalCameraRig3D = (
  frame: number,
  moves: CamMove3D[],
  base: CameraBase3D = {},
  options: CameraRig3DOptions = {}
): {state: CameraState3D; velocity: CameraVelocity3D} => {
  const eps = 0.25;
  const rawCenter = evalRawCameraPose(frame, moves, base, options.lockedZooms);
  const rawPrev = evalRawCameraPose(frame - eps, moves, base, options.lockedZooms);
  const rawNext = evalRawCameraPose(frame + eps, moves, base, options.lockedZooms);
  const dt = 2 * eps;

  const vx = (rawNext.x - rawPrev.x) / dt;
  const vy = (rawNext.y - rawPrev.y) / dt;
  const vz = (rawNext.z - rawPrev.z) / dt;
  const vrx = (rawNext.rx - rawPrev.rx) / dt;
  const vry = (rawNext.ry - rawPrev.ry) / dt;
  const vrzBase = (rawNext.rz - rawPrev.rz) / dt;
  const vLogZoom = (rawNext.logZoom - rawPrev.logZoom) / dt;

  let rz = rawCenter.rz;
  let vrz = vrzBase;
  if (options.autoBank) {
    const bankCfg =
      typeof options.autoBank === 'boolean' ? {} : options.autoBank;
    const gain = bankCfg.gain ?? 0.08;
    const maxDeg = bankCfg.maxDeg ?? 6;
    const bankAt = (vxVal: number) => clamp(-vxVal * gain, -maxDeg, maxDeg);
    rz += bankAt(vx);

    const rawPrev2 = evalRawCameraPose(frame - 2 * eps, moves, base, options.lockedZooms);
    const rawNext2 = evalRawCameraPose(frame + 2 * eps, moves, base, options.lockedZooms);
    const vxPrev = (rawCenter.x - rawPrev2.x) / dt;
    const vxNext = (rawNext2.x - rawCenter.x) / dt;
    vrz += (bankAt(vxNext) - bankAt(vxPrev)) / dt;
  }

  const screenVx = -vx * rawCenter.zoom;
  const screenVy = -vy * rawCenter.zoom;
  const speed2D = Math.hypot(screenVx, screenVy);
  const angleDeg =
    speed2D > 1e-4 ? (Math.atan2(screenVy, screenVx) * 180) / Math.PI : 0;

  return {
    state: {
      ...rawCenter,
      rz,
    },
    velocity: {
      vx,
      vy,
      vz,
      vrx,
      vry,
      vrz,
      vLogZoom,
      speed2D,
      angleDeg,
    },
  };
};

/**
 * Compute optical Depth-of-Field blur (in px) for a layer at world `layerZ`
 * relative to `state.focusZ`.
 */
export const computeDoFBlur = (
  layerZ: number,
  state: CameraState3D,
  aperture = 0.015,
  maxBlurPx = 18
): number => {
  const effectivePlaneZ = layerZ - state.z;
  const dist = Math.abs(effectivePlaneZ - state.focusZ);
  const blur = dist * aperture;
  return blur < 0.25 ? 0 : Math.min(maxBlurPx, blur);
};

/**
 * Generate CSS 3D stage & world styles matching CameraState3D.
 */
export const toCssCameraStyle = (
  state: CameraState3D,
  viewport: {width: number; height: number}
): {
  viewportStyle: React.CSSProperties;
  worldStyle: React.CSSProperties;
} => {
  const transform = [
    `rotateZ(${(-state.rz).toFixed(4)}deg)`,
    `rotateX(${(-state.rx).toFixed(4)}deg)`,
    `rotateY(${(-state.ry).toFixed(4)}deg)`,
    `scale(${state.zoom.toFixed(6)})`,
    `translate3d(${(-state.x).toFixed(3)}px, ${(-state.y).toFixed(3)}px, ${(-state.z).toFixed(3)}px)`,
  ].join(' ');

  return {
    viewportStyle: {
      position: 'absolute',
      inset: 0,
      width: viewport.width,
      height: viewport.height,
      perspective: `${state.focalLength}px`,
      perspectiveOrigin: '50% 50%',
      transformStyle: 'preserve-3d',
      overflow: 'hidden',
    },
    worldStyle: {
      position: 'absolute',
      left: viewport.width / 2,
      top: viewport.height / 2,
      width: 0,
      height: 0,
      transformStyle: 'preserve-3d',
      transform,
    },
  };
};

/**
 * Convert CameraState3D into exact Three.js PerspectiveCamera props matching
 * the CSS 3D frustum (1:1 visual scale parity at z = 0).
 */
export const toThreeCameraProps = (
  state: CameraState3D,
  viewport: {width: number; height: number},
  pixelsPerUnit = 100
): {
  position: [number, number, number];
  rotation: [number, number, number];
  order: 'YXZ';
  fov: number;
  aspect: number;
} => {
  const fovRad =
    2 * Math.atan(viewport.height / 2 / (state.focalLength * state.zoom));
  const fov = (fovRad * 180) / Math.PI;
  const degToRad = Math.PI / 180;

  const pitch = -state.rx * degToRad;
  const yaw = state.ry * degToRad;
  const roll = -state.rz * degToRad;
  const dist = (state.focalLength + state.z) / pixelsPerUnit;

  const y1 = -dist * Math.sin(pitch);
  const z1 = dist * Math.cos(pitch);
  const ox = z1 * Math.sin(yaw);
  const oy = y1;
  const oz = z1 * Math.cos(yaw);

  return {
    position: [
      state.x / pixelsPerUnit + ox,
      -state.y / pixelsPerUnit + oy,
      oz,
    ],
    rotation: [pitch, yaw, roll],
    order: 'YXZ',
    fov,
    aspect: viewport.width / viewport.height,
  };
};

/**
 * Pure TypeScript 3D perspective projection matching `toCssCameraStyle`.
 */
export const projectWorldToScreen = (
  worldPt: Vec3,
  state: CameraState3D,
  viewport: {width: number; height: number}
): Vec2 & {scale: number; depth: number} => {
  let px = worldPt.x - state.x;
  let py = worldPt.y - state.y;
  const pz = worldPt.z - state.z;

  px *= state.zoom;
  py *= state.zoom;

  const rad = Math.PI / 180;
  const ry = -state.ry * rad;
  const rx = -state.rx * rad;
  const rz = -state.rz * rad;

  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x1 = px * cy + pz * sy;
  const y1 = py;
  const z1 = -px * sy + pz * cy;

  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const x2 = x1;
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;

  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x3 = x2 * cz - y2 * sz;
  const y3 = x2 * sz + y2 * cz;
  const z3 = z2;

  const P = state.focalLength;
  const denom = Math.max(1e-3, P - z3);
  const perspScale = P / denom;

  return {
    x: viewport.width / 2 + x3 * perspScale,
    y: viewport.height / 2 + y3 * perspScale,
    scale: state.zoom * perspScale,
    depth: z3,
  };
};

export type DirectionalBlurParams = {
  dirBlurPx: number;
  angleDeg: number;
  radialIntensity: number;
  isDirActive: boolean;
  isRadialActive: boolean;
};

export type VelocityBlurOptions = {
  shutterAngle?: number;
  maxBlurPx?: number;
  gain?: number;
  zoomBlurGain?: number;
  threshold?: number;
};

/**
 * Pure velocity-to-blur calculation for Tier 1 analytical blur.
 */
export const computeDirectionalBlurParams = (
  vx: number,
  vy: number,
  vLogZoom = 0,
  opts: VelocityBlurOptions = {}
): DirectionalBlurParams => {
  const shutterAngle = opts.shutterAngle ?? 180;
  const maxBlurPx = opts.maxBlurPx ?? 36;
  const gain = opts.gain ?? 0.55;
  const zoomBlurGain = opts.zoomBlurGain ?? 1.0;
  const threshold = opts.threshold ?? 0.35;

  const shutterScale = clamp(shutterAngle, 0, 720) / 360;
  const speed = Math.hypot(vx, vy);
  const rawBlur = speed * shutterScale * gain;
  const dirBlurPx = rawBlur < threshold ? 0 : Math.min(maxBlurPx, rawBlur);
  const angleDeg = speed > 1e-5 ? (Math.atan2(vy, vx) * 180) / Math.PI : 0;

  const radialIntensity = Math.min(
    1,
    Math.abs(vLogZoom) * shutterScale * 9.5 * zoomBlurGain
  );
  const isRadialActive = radialIntensity >= 0.03;

  return {
    dirBlurPx,
    angleDeg,
    radialIntensity,
    isDirActive: dirBlurPx >= threshold,
    isRadialActive,
  };
};

export type FollowTarget2D = {
  frame: number;
  x: number;
  y: number;
  zoom?: number;
  rz?: number;
  mode?: KeyframeMode;
  tension?: number;
  easing?: (t: number) => number;
};

/**
 * Evaluate a continuous Pure-2D macro subject-tracking camera across target coordinates.
 * Locks strictly to rx=0, ry=0, z=0 with C1 through-velocity flow, exponential log-zoom,
 * and optional velocity-coupled auto-banking.
 */
export const evalFollowCamera2D = (
  frame: number,
  targets: FollowTarget2D[],
  options: Pick<CameraRig3DOptions, 'autoBank'> & {focalLength?: number} = {}
): {state: CameraState3D; velocity: CameraVelocity3D} => {
  const focalLength = options.focalLength ?? 1100;
  if (!targets.length) {
    return {
      state: {x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, zoom: 1, logZoom: 0, focalLength, focusZ: 0},
      velocity: {vx: 0, vy: 0, vz: 0, vrx: 0, vry: 0, vrz: 0, vLogZoom: 0, speed2D: 0, angleDeg: 0},
    };
  }

  const xRes = evalTrackWithVelocity(
    frame,
    targets.map((t) => ({
      frame: t.frame,
      value: t.x,
      mode: t.mode ?? 'continuous',
      tension: t.tension ?? 0.2,
      easing: t.easing,
    }))
  );
  const yRes = evalTrackWithVelocity(
    frame,
    targets.map((t) => ({
      frame: t.frame,
      value: t.y,
      mode: t.mode ?? 'continuous',
      tension: t.tension ?? 0.2,
      easing: t.easing,
    }))
  );
  const lzRes = evalTrackWithVelocity(
    frame,
    targets.map((t) => ({
      frame: t.frame,
      value: Math.log(Math.max(1e-4, t.zoom ?? 1)),
      mode: t.mode ?? 'continuous',
      tension: t.tension ?? 0.2,
      easing: t.easing,
    }))
  );
  const rzRes = evalTrackWithVelocity(
    frame,
    targets.map((t) => ({
      frame: t.frame,
      value: t.rz ?? 0,
      mode: t.mode ?? 'continuous',
      tension: t.tension ?? 0.2,
      easing: t.easing,
    }))
  );

  const zoom = Math.exp(lzRes.value);
  const speed2D = Math.hypot(xRes.velocity, yRes.velocity) * zoom;
  const angleDeg =
    Math.hypot(xRes.velocity, yRes.velocity) > 1e-6
      ? (Math.atan2(yRes.velocity, xRes.velocity) * 180) / Math.PI
      : 0;

  let rz = rzRes.value;
  if (options.autoBank) {
    const bankCfg = typeof options.autoBank === 'object' ? options.autoBank : {};
    const gain = bankCfg.gain ?? 0.08;
    const maxDeg = bankCfg.maxDeg ?? 5;
    rz += clamp(xRes.velocity * zoom * gain, -maxDeg, maxDeg);
  }

  return {
    state: {
      x: xRes.value,
      y: yRes.value,
      z: 0,
      rx: 0,
      ry: 0,
      rz,
      zoom,
      logZoom: lzRes.value,
      focalLength,
      focusZ: 0,
    },
    velocity: {
      vx: xRes.velocity,
      vy: yRes.velocity,
      vz: 0,
      vrx: 0,
      vry: 0,
      vrz: rzRes.velocity,
      vLogZoom: lzRes.velocity,
      speed2D,
      angleDeg,
    },
  };
};
