import {clamp, clamp01} from './math';

export type SfxCueType =
  | 'resonance'
  | 'air'
  | 'reverse'
  | 'pop'
  | 'snap'
  | 'glass'
  | 'tick'
  | 'whoosh'
  | 'ui_tap'
  | 'chime'
  | 'shutter'
  | 'riser'
  | 'impact'
  | 'power_down';

export type SfxCue = {
  type: SfxCueType;
  /** Optional licensed local sample relative to cue sheet (CLI mixer). */
  samplePath?: string;
  /**
   * Cue start time in seconds. Ignored for placement when `anchorFrame`
   * is set (anchor wins); kept required for backward compatibility.
   */
  timeSec: number;
  /**
   * Anchor frame the cue is placed against: whoosh peak, riser end, or
   * impact/tap/chime attack lands exactly on this frame (see cueStartSec).
   */
  anchorFrame?: number;
  /** Effect duration in seconds (default varies by type) */
  durationSec?: number;
  /** Linear gain (0..1.5, default 0.7) */
  gain?: number;
  /** Stereo pan (-1 left .. +1 right, default 0 center) */
  pan?: number;
  /** Optional base frequency hint in Hz (wins over `key`) */
  pitchHz?: number;
  /** Declared musical key for pitched cues, e.g. 'Eb major', 'F#m' (chime root). */
  key?: string;
  /** Per-cue seed base; the actual RNG seed is derived per cue (deriveCueSeed). */
  seed?: number;
  /** Normalized intensity (0..1) */
  intensity?: number;
};

export type SfxMixMode = 'music-as-master' | 'procedural-layer';

/** Sidechain ducking parameters for the music bed under anchored accents. */
export const SFX_DUCKING_DEFAULTS = {
  /** Music reduction while an accent plays, dB (house range -6..-10). */
  reductionDb: -8,
  reductionDbRange: [-10, -6] as const,
  thresholdDb: -18,
  ratio: 4,
  attackMs: 5,
  releaseMs: 180,
  lookaheadMs: 10,
} as const;

/** Cut-punctuation cue types subject to the density cap. */
export const CUT_SFX_TYPES: readonly SfxCueType[] = ['whoosh', 'impact', 'riser'];

/**
 * House SFX defaults: music is the master. No procedural layer over a
 * vocal/music track unless explicitly requested; when accents are used
 * they are anchored to a frame, density-capped, and ducked under the lead.
 */
export const SFX_DEFAULTS = {
  mode: 'music-as-master' as SfxMixMode,
  musicAsMaster: true,
  /** Procedural accents only, placed by anchor frame after picture lock. */
  proceduralAccentsOnly: true,
  proceduralLayerOptIn: true,
  /** Accent level under the lead, dB. */
  gainDbUnderLead: [-10, -6] as const,
  density: {
    /** At most one cut SFX per this many seconds (house range 4-5s). */
    minGapSec: 4.5,
    minGapSecRange: [4, 5] as const,
    cutTypes: CUT_SFX_TYPES,
  },
  ducking: SFX_DUCKING_DEFAULTS,
} as const;

/** Default synthesized duration per cue type, seconds. */
export const defaultSfxDurationSec = (type: SfxCueType): number =>
  type === 'ui_tap'
    ? 0.06
    : type === 'shutter'
      ? 0.08
      : type === 'chime'
        ? 0.45
        : type === 'impact'
          ? 0.42
          : type === 'riser'
            ? 0.95
            : type === 'power_down'
              ? 0.55
              : 0.36;

export const cueDurationSec = (cue: SfxCue): number =>
  Math.max(0.02, cue.durationSec ?? defaultSfxDurationSec(cue.type));

/**
 * Seconds before the anchor frame the cue must start so its defining
 * moment lands on the anchor: whoosh peak (midpoint), riser end,
 * everything else attack-on-anchor.
 */
export const cueAnchorOffsetSec = (cue: SfxCue): number =>
  (cue.type === 'air'||cue.type === 'whoosh') ? cueDurationSec(cue) / 2 : (cue.type === 'reverse'||cue.type === 'riser') ? cueDurationSec(cue) : 0;

/** Resolved cue start time in seconds (anchorFrame wins over timeSec). */
export const cueStartSec = (cue: SfxCue, fps = 60): number =>
  cue.anchorFrame !== undefined
    ? Math.max(0, cue.anchorFrame / Math.max(1, fps) - cueAnchorOffsetSec(cue))
    : Math.max(0, cue.timeSec);

const hashString = (input: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/**
 * Per-cue RNG seed: derived from the cue's own content and position (plus
 * the optional base/cue seed), so two identical whooshes in one render no
 * longer synthesize identically, while the same cue list stays
 * deterministic across renders. Replaces the old fixed seed for every cue.
 */
export const deriveCueSeed = (cue: SfxCue, cueIndex: number, baseSeed?: number): number =>
  hashString(
    JSON.stringify([
      baseSeed ?? null,
      cue.seed ?? null,
      cueIndex,
      cue.type,
      cue.anchorFrame ?? null,
      cue.timeSec,
      cue.durationSec ?? null,
      cue.gain ?? null,
      cue.pan ?? null,
      cue.pitchHz ?? null,
      cue.key ?? null,
      cue.intensity ?? null,
    ])
  );

const NOTE_SEMITONES: Record<string, number> = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};

/**
 * Chime root frequency from a declared key ('C', 'Eb major', 'F#m', ...),
 * voiced in octave 6 so key 'C' preserves the legacy C6 = 1046.5Hz.
 */
export const chimeFreqForKey = (key: string): number => {
  const m = /^\s*([A-Ga-g])([#b♯♭]?)\s*(major|minor|min|maj|m)?\s*$/.exec(key);
  if (!m) throw new RangeError(`Unparseable musical key '${key}'. Expected e.g. 'C', 'Eb major', 'F#m'.`);
  const accidental = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0;
  const midi = 84 + NOTE_SEMITONES[m[1].toUpperCase()] + accidental; // C6 = 84
  return 440 * Math.pow(2, (midi - 69) / 12);
};

export type SfxDensityReport = {
  ok: boolean;
  minGapSec: number;
  violations: string[];
};

/** Check the density cap: at most one cut SFX per `minGapSec` (default 4.5s). */
export const validateSfxDensity = (
  cues: SfxCue[],
  opts: {minGapSec?: number; fps?: number} = {}
): SfxDensityReport => {
  const minGapSec = opts.minGapSec ?? SFX_DEFAULTS.density.minGapSec;
  const fps = opts.fps ?? 60;
  const cut = cues
    .filter((c) => CUT_SFX_TYPES.includes(c.type))
    .map((c) => ({cue: c, at: cueStartSec(c, fps)}))
    .sort((a, b) => a.at - b.at);
  const violations: string[] = [];
  for (let i = 1; i < cut.length; i++) {
    const gap = cut[i].at - cut[i - 1].at;
    if (gap < minGapSec) {
      violations.push(
        `Cut SFX density violation: '${cut[i - 1].cue.type}' at ${cut[i - 1].at.toFixed(2)}s and '${cut[i].cue.type}' at ${cut[i].at.toFixed(2)}s are ${gap.toFixed(2)}s apart (< ${minGapSec}s; at most 1 cut SFX per 4-5s).`
      );
    }
  }
  return {ok: violations.length === 0, minGapSec, violations};
};

/**
 * Enforce the density cap by dropping cut cues that land within
 * `minGapSec` of the previous kept cut cue. Non-cut cues pass through.
 * Returns cues sorted by resolved start time.
 */
export const capSfxDensity = (
  cues: SfxCue[],
  opts: {minGapSec?: number; fps?: number} = {}
): SfxCue[] => {
  const minGapSec = opts.minGapSec ?? SFX_DEFAULTS.density.minGapSec;
  const fps = opts.fps ?? 60;
  const sorted = [...cues].sort((a, b) => cueStartSec(a, fps) - cueStartSec(b, fps));
  const kept: SfxCue[] = [];
  let lastCutAt = -Infinity;
  for (const cue of sorted) {
    const at = cueStartSec(cue, fps);
    if (CUT_SFX_TYPES.includes(cue.type)) {
      if (at - lastCutAt < minGapSec) continue;
      lastCutAt = at;
    }
    kept.push(cue);
  }
  return kept;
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
        // Peak lands on the spike frame: start half a duration earlier.
        timeSec: Math.max(0, cur.frame / fps - 0.17),
        anchorFrame: cur.frame,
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
 * Synthesize deterministic 48kHz stereo interleaved Float32 samples for all
 * AE foley cues. Each cue gets a derived per-cue seed (no fixed seed), and
 * cues with `anchorFrame` are placed so their peak/attack/end lands on that
 * frame at `fps`. Music-as-master is the default mix stance (SFX_DEFAULTS):
 * callers opt into procedural accents explicitly.
 */
export const synthesizeSfxBuffer = (
  cues: SfxCue[],
  durationSec: number,
  sampleRate = 48000,
  seed?: number,
  fps = 60
): Float32Array => {
  const totalFrames = Math.max(1, Math.ceil(durationSec * sampleRate));
  const out = new Float32Array(totalFrames * 2);

  for (let cueIndex = 0; cueIndex < cues.length; cueIndex++) {
    const cue = cues[cueIndex];
    // Per-cue seed variation: identical cues no longer sound identical.
    const rnd = createMulberry32(deriveCueSeed(cue, cueIndex, seed));
    const gain = clamp(cue.gain ?? 0.7, 0, 1.5);
    const pan = clamp(cue.pan ?? 0, -1, 1);
    const leftGain = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const rightGain = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    const intensity = clamp01(cue.intensity ?? 0.8);

    const dur = cueDurationSec(cue);
    const startIdx = Math.max(0, Math.round(cueStartSec(cue, fps) * sampleRate));
    const len = Math.round(dur * sampleRate);
    if (len <= 0) continue;

    // Stateful 1-pole filter variables for air/whoosh shaping
    let lp = 0;
    let airBody=0;
    let prevX = 0;

    for (let i = 0; i < len && startIdx+i<totalFrames; i++) {
      const t = i / sampleRate;
      const u = i / len;
      let mono = 0;

      if (cue.type === 'resonance') {
        const phase = 2 * Math.PI * (cue.pitchHz ?? 110) * t;
        const envelope = (1 - Math.exp(-55 * t)) * Math.exp(-4 * u) * (1 - u * u);
        mono =
          (0.65 * Math.sin(phase) + 0.24 * Math.sin(phase * 2.004) + 0.11 * Math.sin(phase * 3.01)) * envelope;
      } else if (cue.type === 'air' || cue.type === 'reverse') {
        const sweep = 0.025 + (0.04 + 0.11 * intensity) * Math.sin(Math.PI * u);
        lp += sweep * (rnd() * 2 - 1 - lp);
        airBody += sweep * (lp - airBody);
        mono = airBody * (cue.type === 'reverse' ? u * u * Math.min(1, (1 - u) * 20) : Math.sin(Math.PI * u) ** 2);
      } else if (cue.type === 'glass' || cue.type === 'pop') {
        const phase = 2 * Math.PI * (cue.pitchHz ?? 440) * t;
        mono =
          cue.type === 'pop'
            ? Math.sin(phase * (1 + 0.85 * Math.exp(-10 * u))) * Math.exp(-7 * u)
            : (0.64 * Math.sin(phase) + 0.23 * Math.sin(phase * 2.01) + 0.13 * Math.sin(phase * 3.98)) *
              Math.exp(-6 * u) *
              Math.min(1, t * 450);
      } else if (cue.type === 'tick' || cue.type === 'snap') {
        mono =
          (rnd() * 2 - 1) * 0.55 * Math.exp(-45 * u) +
          0.45 *
            Math.sin(2 * Math.PI * (cue.pitchHz ?? 630) * t * (cue.type === 'tick' ? 3 : 1)) *
            Math.exp(-13 * u);
      } else if (cue.type === 'whoosh') {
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
        mono = (Math.sin(2 * Math.PI * f * t) * 0.7 + (rnd() * 2 - 1) * 0.25 * Math.exp(-u * 28)) * env;
      } else if (cue.type === 'shutter') {
        const env1 = Math.exp(-u * 35);
        const click2 = u > 0.35 ? Math.exp(-(u - 0.35) * 40) : 0;
        const noise = rnd() * 2 - 1;
        const body = Math.sin(2 * Math.PI * 1900 * t);
        mono = (noise * 0.65 + body * 0.35) * (env1 + click2 * 0.85);
      } else if (cue.type === 'chime') {
        const f0 = cue.pitchHz ?? (cue.key ? chimeFreqForKey(cue.key) : 1046.5); // declared key root, else C6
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
