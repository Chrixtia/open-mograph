import {
  AE_EASE,
  CLAMP,
  addDelta,
  aeSpeedBezier,
  beatFrame,
  clamp,
  clamp01,
  cubicBezier,
  evalAnticipation,
  evalMorphBox,
  evalSpringTrack,
  evalTrack,
  evalTrackWithVelocity,
  handoffEnter,
  handoffEnterToTarget,
  handoffExit,
  handoffExitVelocity,
  lerp,
  lerpHexColor,
  sec,
} from '@open-mograph/engine/math';
import {
  computeDirectionalBlurParams,
  evalCameraRig3D,
  evalFollowCamera2D,
  evalLockedOpticalZoom,
  projectWorldToScreen,
  type CameraState3D,
  type CameraVelocity3D,
  type FollowTarget2D,
} from '@open-mograph/engine/camera3d';
import {verifyViewportVisibility} from '@open-mograph/engine/verifier';

export type {FollowTarget2D};

export {
  AE_EASE,
  CLAMP,
  addDelta,
  aeSpeedBezier,
  beatFrame,
  clamp,
  clamp01,
  cubicBezier,
  evalAnticipation,
  evalMorphBox,
  evalSpringTrack,
  evalTrack,
  evalTrackWithVelocity,
  handoffEnter,
  handoffEnterToTarget,
  handoffExit,
  handoffExitVelocity,
  lerp,
  lerpHexColor,
  sec,
  computeDirectionalBlurParams,
  evalCameraRig3D,
  evalFollowCamera2D,
  evalLockedOpticalZoom,
  projectWorldToScreen,
  verifyViewportVisibility,
};

export type HtmlSfxCue = {
  frame: number;
  type: 'whoosh' | 'ui_tap' | 'chime' | 'impact';
  gain?: number;
};

export type MotionStageOptions = {
  canvas: HTMLCanvasElement;
  width?: number;
  height?: number;
  fps?: number;
  durationInFrames?: number;
  renderFrame: (
    ctx: CanvasRenderingContext2D,
    frame: number,
    info: {width: number; height: number; fps: number; durationInFrames: number}
  ) => void;
  sfxCues?: HtmlSfxCue[];
  onFrame?: (frame: number) => void;
};

export type MotionStageController = {
  play: () => void;
  pause: () => void;
  toggle: () => boolean;
  setFrame: (frame: number) => void;
  getFrame: () => number;
  setMuted: (muted: boolean) => void;
  isPlaying: () => boolean;
  isMuted: () => boolean;
  exportWebM: () => Promise<Blob>;
  destroy: () => void;
};

/**
 * Apply CameraState3D pan, zoom, and Z-roll directly to a 2D HTML5 Canvas context
 * centered at (width/2, height/2).
 */
export const applyCameraCanvas2D = (
  ctx: CanvasRenderingContext2D,
  state: Pick<CameraState3D, 'x' | 'y' | 'rz' | 'zoom'>,
  width: number,
  height: number
): void => {
  ctx.translate(width / 2, height / 2);
  if (Math.abs(state.rz) > 1e-4) {
    ctx.rotate((-state.rz * Math.PI) / 180);
  }
  ctx.scale(state.zoom, state.zoom);
  ctx.translate(-state.x, -state.y);
};

/**
 * Return a CanvasRenderingContext2D `filter` blur string when motion speed crosses threshold.
 */
export const computeCanvasBlurFilter = (
  velocity: Pick<CameraVelocity3D, 'vx' | 'vy' | 'vLogZoom'>,
  state: Pick<CameraState3D, 'zoom'>,
  shutterAngle = 180
): string => {
  const p = computeDirectionalBlurParams(
    -velocity.vx * state.zoom,
    -velocity.vy * state.zoom,
    velocity.vLogZoom,
    {shutterAngle, maxBlurPx: 14}
  );
  if (!p.isDirActive) return 'none';
  return `blur(${Math.min(10, p.dirBlurPx * 0.42).toFixed(1)}px)`;
};

/**
 * Synthesize real-time WebAudio procedural AE foley effects inside browser artifacts/playgrounds.
 */
export const triggerWebAudioSfx = (
  audioCtx: AudioContext,
  type: HtmlSfxCue['type'],
  gainVal = 0.28
): void => {
  const now = audioCtx.currentTime;
  const master = audioCtx.createGain();
  master.gain.value = clamp(gainVal, 0, 1);
  master.connect(audioCtx.destination);

  if (type === 'whoosh') {
    const dur = 0.28;
    const buf = audioCtx.createBuffer(1, Math.round(audioCtx.sampleRate * dur), audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(220, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(260, now + dur);
    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.65, now + dur * 0.45);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp).connect(env).connect(master);
    src.start(now);
    src.stop(now + dur);
  } else if (type === 'ui_tap') {
    const osc = audioCtx.createOscillator();
    const env = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.055);
    env.gain.setValueAtTime(0.45, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(env).connect(master);
    osc.start(now);
    osc.stop(now + 0.065);
  } else if (type === 'chime') {
    [1046.5, 1568].forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(idx === 0 ? 0.3 : 0.14, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(env).connect(master);
      osc.start(now);
      osc.stop(now + 0.44);
    });
  } else if (type === 'impact') {
    const osc = audioCtx.createOscillator();
    const env = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.32);
    env.gain.setValueAtTime(0.75, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(env).connect(master);
    osc.start(now);
    osc.stop(now + 0.38);
  }
};

/**
 * Deterministic 60 fps Single-HTML Canvas motion stage with transport controls,
 * WebAudio procedural SFX triggers, and 1-click WebM capture.
 */
export const createMotionStage = (opts: MotionStageOptions): MotionStageController => {
  const width = opts.width ?? 1280;
  const height = opts.height ?? 720;
  const fps = opts.fps ?? 60;
  const durationInFrames = opts.durationInFrames ?? 360;

  opts.canvas.width = width;
  opts.canvas.height = height;
  const ctx = opts.canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire Canvas 2D rendering context');
  }

  let currentFrame = 0;
  let playing = true;
  let muted = true;
  let rafId = 0;
  let lastTs = 0;
  let accSec = 0;
  let audioCtx: AudioContext | null = null;
  let lastSfxFrame = -1;

  const drawCurrent = (fireSfx = false) => {
    ctx.save();
    opts.renderFrame(ctx, currentFrame, {width, height, fps, durationInFrames});
    ctx.restore();
    opts.onFrame?.(currentFrame);

    if (fireSfx && !muted && opts.sfxCues && typeof window !== 'undefined') {
      if (!audioCtx && 'AudioContext' in window) {
        audioCtx = new window.AudioContext();
      }
      if (audioCtx) {
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => undefined);
        }
        for (const cue of opts.sfxCues) {
          if (cue.frame === currentFrame && lastSfxFrame !== currentFrame) {
            triggerWebAudioSfx(audioCtx, cue.type, cue.gain ?? 0.26);
          }
        }
      }
      lastSfxFrame = currentFrame;
    }
  };

  const tick = (ts: number) => {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (playing) {
      accSec += dt;
      const frameDur = 1 / fps;
      let advanced = false;
      while (accSec >= frameDur) {
        accSec -= frameDur;
        currentFrame = (currentFrame + 1) % durationInFrames;
        drawCurrent(true);
        advanced = true;
      }
      if (!advanced && currentFrame === 0 && dt === 0) {
        drawCurrent(false);
      }
    }
    rafId = requestAnimationFrame(tick);
  };

  drawCurrent(false);
  rafId = requestAnimationFrame(tick);

  return {
    play: () => {
      playing = true;
      lastTs = 0;
    },
    pause: () => {
      playing = false;
    },
    toggle: () => {
      playing = !playing;
      if (playing) lastTs = 0;
      return playing;
    },
    setFrame: (frame: number) => {
      currentFrame = ((Math.round(frame) % durationInFrames) + durationInFrames) % durationInFrames;
      accSec = 0;
      drawCurrent(false);
    },
    getFrame: () => currentFrame,
    setMuted: (m: boolean) => {
      muted = m;
      if (!m && typeof window !== 'undefined' && !audioCtx && 'AudioContext' in window) {
        audioCtx = new window.AudioContext();
      }
      if (!m && audioCtx?.state === 'suspended') {
        audioCtx.resume().catch(() => undefined);
      }
    },
    isPlaying: () => playing,
    isMuted: () => muted,
    exportWebM: () => {
      if (typeof MediaRecorder === 'undefined' || !opts.canvas.captureStream) {
        return Promise.reject(new Error('MediaRecorder or canvas.captureStream unavailable in this browser'));
      }
      const stream = opts.canvas.captureStream(fps);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const rec = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: 6_000_000});
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const wasPlaying = playing;
      playing = false;
      currentFrame = 0;
      accSec = 0;

      return new Promise<Blob>((resolve) => {
        rec.onstop = () => {
          playing = wasPlaying;
          resolve(new Blob(chunks, {type: mime}));
        };
        rec.start();
        let f = 0;
        const stepMs = 1000 / fps;
        const timer = setInterval(() => {
          currentFrame = f;
          drawCurrent(false);
          f++;
          if (f >= durationInFrames) {
            clearInterval(timer);
            rec.stop();
          }
        }, stepMs);
      });
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      if (audioCtx) {
        audioCtx.close().catch(() => undefined);
      }
    },
  };
};
