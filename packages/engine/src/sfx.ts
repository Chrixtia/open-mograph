import {clamp, clamp01} from './math';

export type SfxCueType =
  | 'whoosh'
  | 'ui_tap'
  | 'chime'
  | 'shutter'
  | 'riser'
  | 'impact'
  | 'power_down';

export type SfxCue = {
  type: SfxCueType;
  /** Cue anchor time in seconds */
  timeSec: number;
  /** Effect duration in seconds (default varies by type) */
  durationSec?: number;
  /** Linear gain (0..1.5, default 0.7) */
  gain?: number;
  /** Stereo pan (-1 left .. +1 right, default 0 center) */
  pan?: number;
  /** Optional base frequency hint in Hz */
  pitchHz?: number;
  /** Normalized intensity (0..1) */
  intensity?: number;
};

const createMulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Automatically extract stereo whoosh cues from CameraRig3D speed spikes.
 */
export const extractSfxCuesFromCamera = (
  samples: Array<{frame: number; speed2D: number; vx: number; vLogZoom?: number}>,
  fps: number,
  opts: {speedThreshold?: number; minGapFrames?: number; gain?: number} = {}
): SfxCue[] => {
  const thresh = opts.speedThreshold ?? 14;
  const minGap = opts.minGapFrames ?? Math.round(fps * 0.25);
  const gain = opts.gain ?? 0.65;
  const cues: SfxCue[] = [];
  let lastFrame = -minGap;

  for (let i = 1; i < samples.length - 1; i++) {
    const cur = samples[i];
    const score = cur.speed2D + Math.abs(cur.vLogZoom ?? 0) * 180;
    const prevScore = samples[i - 1].speed2D + Math.abs(samples[i - 1].vLogZoom ?? 0) * 180;
    const nextScore = samples[i + 1].speed2D + Math.abs(samples[i + 1].vLogZoom ?? 0) * 180;
    if (score >= thresh && score >= prevScore && score >= nextScore && cur.frame - lastFrame >= minGap) {
      cues.push({
        type: 'whoosh',
        timeSec: Math.max(0, cur.frame / fps - 0.14),
        durationSec: 0.34,
        gain: clamp(gain * Math.min(1.2, score / (thresh * 2)), 0.25, 0.9),
        pan: clamp(-cur.vx / 28, -0.75, 0.75),
        intensity: clamp01(score / 45),
      });
      lastFrame = cur.frame;
    }
  }
  return cues;
};

/**
 * Synthesize deterministic 48kHz stereo interleaved Float32 samples for all AE foley cues.
 */
export const synthesizeSfxBuffer = (
  cues: SfxCue[],
  durationSec: number,
  sampleRate = 48000,
  seed = 1337
): Float32Array => {
  const totalFrames = Math.max(1, Math.ceil(durationSec * sampleRate));
  const out = new Float32Array(totalFrames * 2);
  const rnd = createMulberry32(seed);

  for (const cue of cues) {
    const gain = clamp(cue.gain ?? 0.7, 0, 1.5);
    const pan = clamp(cue.pan ?? 0, -1, 1);
    const leftGain = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const rightGain = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    const intensity = clamp01(cue.intensity ?? 0.8);

    const defDur =
      cue.type === 'ui_tap'
        ? 0.06
        : cue.type === 'shutter'
          ? 0.08
          : cue.type === 'chime'
            ? 0.45
            : cue.type === 'impact'
              ? 0.42
              : cue.type === 'riser'
                ? 0.95
                : cue.type === 'power_down'
                  ? 0.55
                  : 0.36;

    const dur = Math.max(0.02, cue.durationSec ?? defDur);
    const startIdx = Math.max(0, Math.round(cue.timeSec * sampleRate));
    const len = Math.min(totalFrames - startIdx, Math.round(dur * sampleRate));
    if (len <= 0) continue;

    // Stateful 1-pole filter variables for air/whoosh shaping
    let lp = 0;
    let prevX = 0;

    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const u = i / len;
      let mono = 0;

      if (cue.type === 'whoosh') {
        const white = rnd() * 2 - 1;
        const env = Math.sin(Math.PI * u) * Math.sin(Math.PI * u);
        // Band-swept cutoff rising through whip midpoint then falling
        const center = 0.06 + Math.sin(Math.PI * u) * (0.28 + intensity * 0.22);
        lp += center * (white - lp);
        const hp = white - prevX * 0.92;
        prevX = white;
        const air = lp * 0.72 + hp * 0.14;
        const subBody = Math.sin(2 * Math.PI * (68 + u * 55) * t) * 0.14 * env;
        mono = (air * 1.45 + subBody) * env;
      } else if (cue.type === 'ui_tap') {
        const f0 = cue.pitchHz ?? 880;
        const env = Math.exp(-u * 14);
        const f = f0 * Math.exp(-u * 1.8);
        mono =
          (Math.sin(2 * Math.PI * f * t) * 0.7 +
            (rnd() * 2 - 1) * 0.25 * Math.exp(-u * 28)) *
          env;
      } else if (cue.type === 'shutter') {
        const env1 = Math.exp(-u * 35);
        const click2 = u > 0.35 ? Math.exp(-(u - 0.35) * 40) : 0;
        const noise = rnd() * 2 - 1;
        const body = Math.sin(2 * Math.PI * 1900 * t);
        mono = (noise * 0.65 + body * 0.35) * (env1 + click2 * 0.85);
      } else if (cue.type === 'chime') {
        const f0 = cue.pitchHz ?? 1046.5; // C6
        const env = Math.sin(Math.PI * Math.min(1, u * 18)) * Math.exp(-u * 5.2);
        mono =
          (Math.sin(2 * Math.PI * f0 * t) * 0.58 +
            Math.sin(2 * Math.PI * f0 * 1.498 * t) * 0.28 +
            Math.sin(2 * Math.PI * f0 * 2.0 * t) * 0.14) *
          env;
      } else if (cue.type === 'riser') {
        const f0 = cue.pitchHz ?? 90;
        const freq = f0 * Math.pow(6.5, u);
        const env = u * u * (u > 0.94 ? (1 - u) / 0.06 : 1);
        const white = (rnd() * 2 - 1) * 0.22;
        lp += (0.04 + u * 0.35) * (white - lp);
        mono = (Math.sin(2 * Math.PI * freq * t) * 0.55 + lp) * env;
      } else if (cue.type === 'impact') {
        const env = Math.exp(-u * 6.5);
        const subFreq = 112 * Math.exp(-u * 4.5) + 34;
        const sub = Math.sin(2 * Math.PI * subFreq * t) * 0.85;
        const snap = (rnd() * 2 - 1) * Math.exp(-u * 32) * 0.45;
        mono = (sub + snap) * env;
      } else if (cue.type === 'power_down') {
        const env = (1 - u) * Math.min(1, u * 24);
        const freq = (cue.pitchHz ?? 720) * Math.pow(0.08, u);
        mono = Math.sin(2 * Math.PI * freq * t) * 0.72 * env;
      }

      const dst = (startIdx + i) * 2;
      out[dst] += mono * leftGain;
      out[dst + 1] += mono * rightGain;
    }
  }

  // Soft-limit via tanh preventing digital clipping
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.tanh(out[i] * 0.95);
  }
  return out;
};

/**
 * Encode stereo Float32 samples into a standard 16-bit PCM RIFF/WAVE Uint8Array.
 */
export const encodeWav16Stereo = (
  stereoSamples: Float32Array,
  sampleRate = 48000
): Uint8Array => {
  const numChannels = 2;
  const bitsPerSample = 16;
  const dataSize = stereoSamples.length * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true);
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < stereoSamples.length; i++) {
    const s = clamp(stereoSamples[i], -1, 1);
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Uint8Array(buf);
};
