import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** Manual word/lyric cue: reveals land on vocal onsets, not beat guesses. */
export type WordCue = {
  word: string;
  timeSec: number;
  frame: number;
  endSec?: number;
  confidence?: number;
};

export type WordCueValidation = {
  valid: boolean;
  errors: string[];
  warnings: string[];
  /** Normalized cues (sorted, frame<->timeSec filled), empty when invalid. */
  cues: WordCue[];
};

export type BeatSyncReport = {
  fps: number;
  bpm: number;
  durationSec: number;
  totalFrames: number;
  onsetFrames: number[];
  strongBeatFrames: number[];
  energies: {
    bass: number[];
    mid: number[];
    high: number[];
    overall: number[];
  };
  /** Additive: downbeat-grid phase (frame offset of the beat grid) + confidence 0..1. */
  beatPhaseFrames: number;
  beatPhaseSec: number;
  bpmConfidence: number;
  /** Additive: manual word cues passed through (validated), [] when none supplied. */
  wordCues: WordCue[];
};

const asFinite = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/**
 * Validate/normalize manual word cues. Accepts an array, {wordCues:[...]} or
 * {cues:[...]}; each cue needs word|text plus timeSec|t|startSec or
 * frame|startFrame. Output is sorted by time with both units filled.
 */
export const validateWordCues = (
  input: unknown,
  fps = 60,
  durationSec?: number
): WordCueValidation => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const list: unknown[] | null = Array.isArray(input)
    ? input
    : input && typeof input === 'object'
      ? ((input as Record<string, unknown>).wordCues as unknown[]) ??
        ((input as Record<string, unknown>).cues as unknown[]) ??
        null
      : null;
  if (!list) {
    return {valid: false, errors: ['word cues must be an array or {wordCues: [...]}'], warnings, cues: []};
  }
  const cues: WordCue[] = [];
  list.forEach((item, i) => {
    if (!item || typeof item !== 'object') {
      errors.push(`cue ${i}: not an object`);
      return;
    }
    const o = item as Record<string, unknown>;
    const word = typeof o.word === 'string' ? o.word : typeof o.text === 'string' ? o.text : '';
    if (!word.trim()) errors.push(`cue ${i}: missing word/text`);
    let timeSec =
      asFinite(o.timeSec) ?? asFinite(o.startSec) ?? asFinite(o.t) ?? asFinite(o.start) ?? asFinite(o.time);
    const frameIn = asFinite(o.frame) ?? asFinite(o.startFrame);
    if (timeSec === null && frameIn !== null) timeSec = frameIn / Math.max(1, fps);
    if (timeSec === null) {
      errors.push(`cue ${i} (${word || '?'}): missing timeSec/frame`);
      return;
    }
    if (timeSec < 0) errors.push(`cue ${i} (${word}): negative timeSec ${timeSec}`);
    if (durationSec !== undefined && timeSec > durationSec) {
      warnings.push(`cue ${i} (${word}): timeSec ${timeSec} beyond duration ${durationSec}s`);
    }
    const endSec = asFinite(o.endSec) ?? undefined;
    if (endSec !== undefined && endSec < timeSec) {
      errors.push(`cue ${i} (${word}): endSec ${endSec} before timeSec ${timeSec}`);
    }
    const confidence = asFinite(o.confidence) ?? undefined;
    if (confidence !== undefined && (confidence < 0 || confidence > 1)) {
      errors.push(`cue ${i} (${word}): confidence ${confidence} outside 0..1`);
    }
    cues.push({
      word: word.trim(),
      timeSec: Math.round(timeSec * 1000) / 1000,
      frame: Math.round(timeSec * fps),
      ...(endSec !== undefined ? {endSec} : {}),
      ...(confidence !== undefined ? {confidence} : {}),
    });
  });
  const sorted = [...cues].sort((a, b) => a.timeSec - b.timeSec);
  if (sorted.some((c, i) => c !== cues[i])) warnings.push('word cues were not in time order; sorted');
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].timeSec === sorted[i - 1].timeSec) {
      warnings.push(`duplicate cue time ${sorted[i].timeSec}s (${sorted[i - 1].word}/${sorted[i].word})`);
    }
  }
  return {valid: errors.length === 0, errors, warnings, cues: errors.length === 0 ? sorted : []};
};

export const loadWordCuesFile = (cuesPath: string, fps = 60, durationSec?: number): WordCue[] => {
  const raw = JSON.parse(fs.readFileSync(cuesPath, 'utf8')) as unknown;
  const res = validateWordCues(raw, fps, durationSec);
  if (!res.valid) throw new Error(`Invalid word cues in ${cuesPath}: ${res.errors.join('; ')}`);
  return res.cues;
};

/**
 * Beat-grid phase + confidence from strong beats: circular mean of beat
 * positions modulo the beat period (phase), resultant length blended with
 * inter-beat interval regularity (confidence 0..1). Pure; no audio needed.
 */
export const estimateBeatPhaseConfidence = (
  strongBeatFrames: number[],
  bpm: number,
  fps: number
): {beatPhaseFrames: number; beatPhaseSec: number; bpmConfidence: number} => {
  const period = (60 * Math.max(1, fps)) / Math.max(1, bpm);
  if (strongBeatFrames.length < 2 || !Number.isFinite(period) || period <= 0) {
    return {beatPhaseFrames: 0, beatPhaseSec: 0, bpmConfidence: 0};
  }
  let sin = 0;
  let cos = 0;
  for (const f of strongBeatFrames) {
    const ang = (2 * Math.PI * (f % period)) / period;
    sin += Math.sin(ang);
    cos += Math.cos(ang);
  }
  const n = strongBeatFrames.length;
  const resultant = Math.hypot(sin / n, cos / n);
  let phase = (Math.atan2(sin / n, cos / n) / (2 * Math.PI)) * period;
  if (phase < 0) phase += period;
  const intervals: number[] = [];
  for (let i = 1; i < n; i++) intervals.push(strongBeatFrames[i] - strongBeatFrames[i - 1]);
  const meanInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const sd = Math.sqrt(
    intervals.reduce((a, b) => a + (b - meanInterval) ** 2, 0) / intervals.length
  );
  const regularity = meanInterval > 0 ? Math.max(0, 1 - sd / meanInterval) : 0;
  const confidence = Math.round(Math.min(1, 0.5 * resultant + 0.5 * regularity) * 1000) / 1000;
  return {
    beatPhaseFrames: Math.round(phase * 100) / 100,
    beatPhaseSec: Math.round((phase / Math.max(1, fps)) * 1000) / 1000,
    bpmConfidence: confidence,
  };
};

// In-place radix-2 Cooley-Tukey FFT
const fftRadix2 = (re: Float64Array, im: Float64Array): void => {
  const n = re.length;
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
        const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }
};

const estimateBpm = (onsetEnv: Float64Array, fps: number): number => {
  if (onsetEnv.length < fps * 2) return 120;
  const mean = onsetEnv.reduce((a, b) => a + b, 0) / onsetEnv.length;
  const centered = onsetEnv.map((v) => v - mean);
  const minLag = Math.max(1, Math.round((fps * 60) / 180));
  const maxLag = Math.min(centered.length - 1, Math.round((fps * 60) / 65));
  let bestLag = Math.round((fps * 60) / 120);
  let bestCorr = -Infinity;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    for (let i = 0; i < centered.length - lag; i++) {
      corr += centered[i] * centered[i + lag];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }
  return Math.round(((fps * 60) / Math.max(1, bestLag)) * 10) / 10;
};

const pickPeaks = (signal: Float64Array, minDist: number, pctThreshold: number): number[] => {
  if (signal.length < 3) return [];
  const sorted = Array.from(signal).sort((a, b) => a - b);
  const thr = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * pctThreshold))];
  const peaks: number[] = [];
  for (let i = 1; i < signal.length - 1; i++) {
    if (signal[i] > thr && signal[i] >= signal[i - 1] && signal[i] > signal[i + 1]) {
      if (peaks.length === 0 || i - peaks[peaks.length - 1] >= minDist) {
        peaks.push(i);
      } else if (signal[i] > signal[peaks[peaks.length - 1]]) {
        peaks[peaks.length - 1] = i;
      }
    }
  }
  return peaks;
};

const normalizeArray = (arr: Float64Array): number[] => {
  let maxV = 1e-9;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > maxV) maxV = arr[i];
  }
  const out = new Array<number>(arr.length);
  for (let i = 0; i < arr.length; i++) {
    out[i] = Math.round((arr[i] / maxV) * 10000) / 10000;
  }
  return out;
};

/**
 * Pure Node + FFmpeg 3-band FFT audio beat-sync analyzer (zero Python/numpy dependency).
 */
export const analyzeAudioBeats = (
  inputPath: string,
  outAudioPath: string,
  outJsonPath: string,
  fps = 60,
  opts: {wordCuesPath?: string; wordCues?: unknown} = {}
): BeatSyncReport => {
  fs.mkdirSync(path.dirname(path.resolve(outAudioPath)), {recursive: true});
  fs.mkdirSync(path.dirname(path.resolve(outJsonPath)), {recursive: true});

  if (path.resolve(inputPath) !== path.resolve(outAudioPath)) {
    const conv = spawnSync(
      'ffmpeg',
      ['-y', '-i', inputPath, '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', outAudioPath],
      {stdio: 'pipe'}
    );
    if (conv.status !== 0) {
      throw new Error(`ffmpeg audio encode failed: ${conv.stderr?.toString('utf8') ?? ''}`);
    }
  }

  const sr = 44100;
  const pcmRes = spawnSync(
    'ffmpeg',
    ['-i', outAudioPath, '-vn', '-ac', '1', '-ar', String(sr), '-f', 's16le', '-'],
    {maxBuffer: 1024 * 1024 * 256, stdio: ['ignore', 'pipe', 'pipe']}
  );
  if (pcmRes.status !== 0) {
    throw new Error(`ffmpeg PCM decode failed: ${pcmRes.stderr?.toString('utf8') ?? ''}`);
  }

  const rawBuf = pcmRes.stdout as Buffer;
  const sampleCount = Math.floor(rawBuf.length / 2);
  const samples = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = rawBuf.readInt16LE(i * 2) / 32768;
  }

  const durationSec = sampleCount / sr;
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  const nFft = 2048;
  const hop = Math.max(1, Math.round(sr / fps));

  const hann = new Float64Array(nFft);
  for (let i = 0; i < nFft; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (nFft - 1)));
  }

  const bass = new Float64Array(totalFrames);
  const mid = new Float64Array(totalFrames);
  const high = new Float64Array(totalFrames);
  const overall = new Float64Array(totalFrames);
  const re = new Float64Array(nFft);
  const im = new Float64Array(nFft);

  const binHz = sr / nFft;
  const bassMaxBin = Math.floor(200 / binHz);
  const midMaxBin = Math.floor(2500 / binHz);

  for (let f = 0; f < totalFrames; f++) {
    const center = f * hop;
    const half = nFft >> 1;
    for (let k = 0; k < nFft; k++) {
      const idx = center - half + k;
      const s = idx >= 0 && idx < sampleCount ? samples[idx] : 0;
      re[k] = s * hann[k];
      im[k] = 0;
    }
    fftRadix2(re, im);

    let bSum = 0;
    let mSum = 0;
    let hSum = 0;
    let oSum = 0;
    for (let b = 1; b <= nFft / 2; b++) {
      const mag = Math.hypot(re[b], im[b]);
      oSum += mag;
      if (b < bassMaxBin) bSum += mag;
      else if (b < midMaxBin) mSum += mag;
      else hSum += mag;
    }
    bass[f] = bSum;
    mid[f] = mSum;
    high[f] = hSum;
    overall[f] = oSum;
  }

  const onsetEnv = new Float64Array(totalFrames);
  for (let f = 1; f < totalFrames; f++) {
    const db = Math.max(0, bass[f] - bass[f - 1]);
    const doAll = Math.max(0, overall[f] - overall[f - 1]);
    onsetEnv[f] = db * 1.4 + doAll;
  }

  const bpm = estimateBpm(onsetEnv, fps);
  const minPeakGap = Math.max(2, Math.round(fps * 0.14));
  const onsetFrames = pickPeaks(onsetEnv, minPeakGap, 0.72);
  const strongBeatFrames = pickPeaks(bass, Math.max(4, Math.round((fps * 60) / Math.max(60, bpm) * 0.55)), 0.78);

  const grid = estimateBeatPhaseConfidence(strongBeatFrames, bpm, fps);
  // Manual word cues pass through validated; invalid cues fail loudly.
  let wordCues: WordCue[] = [];
  if (opts.wordCuesPath) {
    wordCues = loadWordCuesFile(opts.wordCuesPath, fps, durationSec);
  } else if (opts.wordCues !== undefined) {
    const res = validateWordCues(opts.wordCues, fps, durationSec);
    if (!res.valid) throw new Error(`Invalid word cues: ${res.errors.join('; ')}`);
    wordCues = res.cues;
  }

  const report: BeatSyncReport = {
    fps,
    bpm,
    durationSec: Math.round(durationSec * 1000) / 1000,
    totalFrames,
    onsetFrames,
    strongBeatFrames,
    beatPhaseFrames: grid.beatPhaseFrames,
    beatPhaseSec: grid.beatPhaseSec,
    bpmConfidence: grid.bpmConfidence,
    wordCues,
    energies: {
      bass: normalizeArray(bass),
      mid: normalizeArray(mid),
      high: normalizeArray(high),
      overall: normalizeArray(overall),
    },
  };

  fs.writeFileSync(outJsonPath, JSON.stringify(report, null, 2), 'utf8');
  return report;
};
