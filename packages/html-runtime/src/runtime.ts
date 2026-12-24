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
import {cueDurationSec, synthesizeSfxBuffer, type SfxCue} from '@open-mograph/engine/sfx';

export * from '@open-mograph/engine/vfx';
export * from '@open-mograph/engine/keyframe-graph';
export * from '@open-mograph/engine/motion-path';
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

/** Frame is the playback start. Use the same pitch, material and gain as the offline cue sheet. */
export type HtmlSfxCue = Omit<SfxCue, 'samplePath' | 'timeSec' | 'anchorFrame'> & {frame: number};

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

// Use the same seeded material synthesis for playback, capture and the CLI.
function prepareCue(ctx: AudioContext, cue: HtmlSfxCue, destination: AudioNode) {
  // The stage already schedules the cue. Don't apply a second anchor if
  // a plain JS caller has spread a compiled cue into this object.
  const sound = {...cue, timeSec: 0, anchorFrame: undefined, seed: cue.seed ?? cue.frame, gain: cue.gain ?? 0.26};
  // Let Web Audio resample the take to the device's hardware rate.
  const pcm = synthesizeSfxBuffer([sound], cueDurationSec(sound), 48000);
  const buffer = ctx.createBuffer(2, pcm.length / 2, 48000);
  for (let c = 0; c < 2; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < channel.length; i++) channel[i] = pcm[2 * i + c];
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(destination);
  return source;
}

export const triggerWebAudioSfx = (
  audioCtx: AudioContext,
  type: HtmlSfxCue['type'],
  gainVal = 0.28
): void => prepareCue(audioCtx, {type, frame: 0, gain: gainVal}, audioCtx.destination).start();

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
            prepareCue(audioCtx, cue, audioCtx.destination).start();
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
      while (playing && accSec >= frameDur) {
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
      const ctx = audioCtx;
      const cues = opts.sfxCues?.filter(cue => cue.frame >= 0 && cue.frame < durationInFrames) ?? [];
      const audio = !muted && ctx && cues.length ? ctx.createMediaStreamDestination() : null;
      if (audio) stream.addTrack(audio.stream.getAudioTracks()[0]);
      const events = audio && ctx ? cues.map(cue => ({
        source: prepareCue(ctx, cue, audio), time: cue.frame / fps,
      })) : [];
      // Keep silent spans on the recording clock, even between isolated cues.
      const silence = audio && ctx ? ctx.createConstantSource() : null;
      if (silence && audio) {
        silence.offset.value = 0;
        silence.connect(audio);
      }
      const preferred = audio ? 'video/webm;codecs=vp9,opus' : 'video/webm;codecs=vp9';
      const mime = MediaRecorder.isTypeSupported(preferred) ? preferred : 'video/webm';
      const rec = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: 6_000_000});
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const wasPlaying = playing;
      playing = false;
      currentFrame = 0;
      accSec = 0;

      return new Promise<Blob>((resolve, reject) => {
        let timer: ReturnType<typeof setTimeout>;
        const finish = () => {
          clearTimeout(timer);
          silence?.stop();
          events.forEach(({source}) => source.stop());
          stream.getTracks().forEach(track => track.stop());
          playing = wasPlaying;
          lastTs = 0;
        };
        rec.onstop = () => {
          finish();
          resolve(new Blob(chunks, {type: mime}));
        };
        rec.onerror = event => {
          finish();
          reject(event);
        };
        rec.start();
        const start = performance.now();
        const audioStart = ctx?.currentTime ?? 0;
        silence?.start(audioStart);
        events.forEach(({source, time}) => source.start(audioStart + time));
        let f = 0;
        const step = () => {
          // MediaRecorder and the scheduled effects run in real time. Skip
          // stale paints on slow devices instead of stretching the picture.
          f = Math.max(f, Math.floor((performance.now() - start) * fps / 1000));
          if (f >= durationInFrames) {
            currentFrame = durationInFrames - 1;
            rec.stop();
            return;
          }
          currentFrame = f;
          drawCurrent(false);
          f++;
          // Keep the frame clock tied to the audio clock across long exports.
          timer = setTimeout(step, Math.max(0, start + f * 1000 / fps - performance.now()));
        };
        step();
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
