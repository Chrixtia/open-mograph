import {clamp, clamp01} from './math';

export const SFX_TYPES = [
  'paper', 'water', 'wood', 'resonance', 'air', 'reverse', 'pop', 'snap', 'glass',
  'tick', 'whoosh', 'ui_tap', 'chime', 'shutter', 'riser', 'impact', 'power_down',
] as const;
export type SfxCueType = (typeof SFX_TYPES)[number];

export const isMaterial = (type: SfxCueType) => type === 'paper' || type === 'wood' || type === 'water';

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
  /** For material contacts, identifies a repeatable take across retiming and playback. */
  seed?: number;
  /** Normalized intensity (0..1) */
  intensity?: number;
};

export type SfxMixMode = 'music-as-master' | 'procedural-layer';

/** Mix targets for anchored accents under a lead. */
export const SFX_DUCKING_DEFAULTS = {
  /** Accent reduction under the lead, dB (house range -6..-10). */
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
const durations: Partial<Record<SfxCueType, number>> = {
  ui_tap: 0.06, shutter: 0.08, chime: 0.45, impact: 0.42, riser: 0.95, power_down: 0.55,
  paper: 0.32, water: 0.28, wood: 0.19,
};
export const defaultSfxDurationSec = (type: SfxCueType): number => durations[type] ?? 0.36;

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
  // Trim once to avoid overlapping whitespace quantifiers when the mode is absent.
  const m = /^([A-Ga-g])([#b♯♭]?)(?:\s*(major|minor|min|maj|m))?$/.exec(key.trim());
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

// Short, uneven releases with a wide spread of energies make a fold
// more recognizable than a continuous noise envelope. The supplied
// frequency adjusts the friction band, not the rate of the releases.
function paperFold(cue: SfxCue, random: () => number, rate: number, intensity: number) {
  const cutoff = cue.pitchHz ?? 2900;
  let low = 0, body = 0, next = 0, age = 0, strength = 0, hz = 0, bright = 0;
  const damp = 1 - Math.exp(-2 * Math.PI * 290 / rate);
  return (i: number, u: number) => {
    if (i >= next) {
      age = 0;
      strength = i ? 0.16 + 0.71 * random() ** 1.9 : 0.61;
      next = i + rate * (0.003 + 0.041 * random() ** 2 / (0.7 + intensity));
      hz = 250 + random() * 670;
      bright = 1 - Math.exp(-2 * Math.PI * cutoff * (0.55 + random()) / rate);
    }
    age += 1 / rate;
    low += bright * (random() * 2 - 1 - low);
    body += damp * (low - body);
    const crackle = (low - body) * (0.045 + 1.25 * strength * Math.exp(-age * 210));
    const flap = Math.sin(2 * Math.PI * hz * age) * 0.25 * strength * Math.exp(-age * 172);
    return (crackle + flap) * (1 - u) * (0.79 + 0.21 * Math.cos(14 * u));
  };
}

// A splash excites several bubbles. Small bubbles ring higher and decay
// faster. This is a stylized contact, not a physical fluid simulation.
function waterContact(cue: SfxCue, random: () => number, dur: number, rate: number, intensity: number) {
  const root = cue.pitchHz ?? 490;
  const bubbles = Array.from({length: 6 + Math.round(9 * intensity)}, (_, j) => {
    const scale = j ? 0.87 + 2.67 * random() ** 2 : 1;
    return {
      start: j ? dur * 0.68 * random() ** 1.5 : 0,
      hz: Math.min(rate * 0.42, root * scale),
      gain: j ? (0.12 + 0.21 * random()) / Math.sqrt(scale) : 0.56,
      decay: (13 + 8 * scale) / dur,
    };
  });
  let low = 0;
  const cutoff = 1 - Math.exp(-2 * Math.PI * 2350 / rate);
  return (t: number, u: number) => {
    low += cutoff * (random() * 2 - 1 - low);
    let sum = low * (0.19 + 0.44 * intensity) * Math.exp(-6 * u);
    for (const {start, hz, gain, decay} of bubbles) {
      const age = t - start;
      if (age < 0 || age * decay > 8) continue;
      const phase = 2 * Math.PI * hz * age * (1 + 0.24 * age / dur);
      sum += gain * Math.sin(phase) * Math.min(1, age * 1400) * Math.exp(-age * decay);
    }
    return sum * (1 - u);
  };
}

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
    // A named material take must survive edits and isolated browser playback.
    const rnd = createMulberry32(isMaterial(cue.type) && cue.seed !== undefined
      ? hashString(JSON.stringify([seed, cue.type, cue.seed]))
      : deriveCueSeed(cue, cueIndex, seed));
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
    const paper = cue.type === 'paper' ? paperFold(cue, rnd, sampleRate, intensity) : null;
    const water = cue.type === 'water' ? waterContact(cue, rnd, dur, sampleRate, intensity) : null;

    for (let i = 0; i < len && startIdx+i<totalFrames; i++) {
      const t = i / sampleRate;
      const u = i / len;
      let mono = 0;

      if (paper) {
        mono = paper(i, u);
      } else if (water) {
        mono = water(t, u);
      } else if (cue.type === 'wood') {
        // A short mallet strike excites inharmonic bending modes.
        const phase = 2 * Math.PI * (cue.pitchHz ?? 285) * t;
        const strike = (rnd() * 2 - 1) * Math.exp(-450 * t);
        mono = (0.58 * Math.sin(phase) * Math.exp(-7 * u) +
          0.29 * Math.sin(phase * 2.76) * Math.exp(-12 * u) +
          0.16 * Math.sin(phase * 5.4) * Math.exp(-20 * u) + 0.34 * strike) * (1 - u);
      } else if (cue.type === 'resonance') {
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
        const env = Math.min(1, t * 450) * Math.exp(-u * 5.2) * (1 - u);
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
