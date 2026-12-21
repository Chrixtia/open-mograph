import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {clamp} from '@open-mograph/engine/math';
import {countWords, readableFrameCount, readingTimeSec} from '@open-mograph/engine/storyboard';
import type {BeatSyncReport} from './audio.js';

export type MotionStats = {
  mean_diff: number;
  near_static_pct: number;
  mean_jerk: number;
};

export type DeadStopRun = {
  start_sample: number;
  end_sample: number;
  length_samples: number;
  start_sec: number;
  end_sec: number;
};

/** Motion-budget profile from the brief lock (Phase 0). */
export type MotionBudgetProfile = 'continuous' | 'burst-hold';

/**
 * Loose storyboard shape read defensively: storyboard v2 blocks are optional
 * and may be absent (v1 docs) or carry extra fields. Nothing here depends on
 * exact engine exports.
 */
export type QaStoryboardLike = {
  fps?: number;
  durationInFrames?: number;
  loop?: boolean;
  motionBudget?: string;
  brief?: {
    motionBudget?: string;
    fps?: number;
    loop?: boolean;
    register?: string;
    canvas?: {width?: number; height?: number; aspect?: string} | string;
  };
  references?: unknown[];
  exceptions?: Record<string, unknown>;
  wordCues?: unknown;
  scenes?: Array<{
    id?: string;
    startFrame?: number;
    durationInFrames?: number;
    lyricOrHeadline?: string;
    readableFrames?: number[];
    headline?: string;
    text?: string;
    stagingMode?: string;
    exceptions?: Record<string, unknown>;
    wordCues?: unknown;
    audioCues?: unknown;
  }>;
};

export type DeclaredExceptions = {
  /** Declared effect-hits (hard-cut/glitch/flash punctuation), before cap. */
  effectHits: number;
  /** Honoured effect-hit budget: declared, capped at 2 per piece. */
  effectHitBudget: number;
  /** Declared dead-air seconds, before the 20%-of-runtime cap. */
  deadAirSec: number;
  /** Honoured dead-air allowance after cap. */
  deadAirAllowanceSec: number;
  staticEnding: boolean;
  /** Separate tail allowance, or null for an unscoped boolean declaration. */
  staticEndingSec: number | null;
  holdBudgetSec: number;
  /** Only a hold inside the declaring scene can draw from its reading time. */
  holdWindows?: Array<{start: number; end: number; seconds: number}>;
  /** Cropped-plane / void staging declared somewhere: edge bleeds excused. */
  voidStaging: boolean;
  violations: string[];
};

export type QaScoreBreakdown = {
  /** Historical JSON key. The gate uses full-frame activity outside declared holds. */
  center_flow: number;
  continuity: number;
  /** 0 when no beat/word evidence was supplied — never free points. */
  beat_sync: number;
  hygiene: number;
  contrast: number;
};

export type QaCheck = {name: string; status: 'pass' | 'fail' | 'n/a'; detail: string};

export type QaReport = {
  video: string;
  sample_fps: number;
  samples: number;
  thresh: number;
  max_static_run: number;
  profile: MotionBudgetProfile;
  source_width: number | null;
  source_height: number | null;
  sample_width: number;
  sample_height: number;
  full_frame: MotionStats;
  visual_contrast?: {
    mean_global_std: number;
    mean_peak_tile_std: number;
    local_detail_samples: number;
    weak_samples: number;
  };
  center_crop: MotionStats;
  /** The centre crop is diagnostic only. */
  motion_scope: 'full-frame';
  unexcused_near_static_pct: number;
  dead_stop_runs: DeadStopRun[];
  unexcused_dead_stop_runs: DeadStopRun[];
  excused_dead_stop_sec: number;
  black_flashes: Array<{sample: number; sec: number; luma: number}>;
  unexcused_black_flashes: number;
  edge_bleeds: Array<{sample: number; sec: number; min_edge_luma: number; max_edge_luma: number}>;
  unexcused_edge_bleeds: number;
  exceptions: DeclaredExceptions;
  beat_sync_correlation: number | null;
  beat_sync_status: 'measured' | 'n/a';
  /** True when beat_sync is N/A and the other 80 points were renormalized. */
  score_renormalized: boolean;
  loudness: {integrated_lufs: number; true_peak_dbtp: number; status: 'pass' | 'fail'} | null;
  loop_seam: {mean_abs_diff: number; declared_loop: boolean; status: 'pass' | 'fail' | 'n/a'};
  sync: {
    source: 'word-cues' | 'beats';
    cues: number;
    matched: number;
    median_offset_frames: number | null;
    median_abs_offset_frames: number | null;
    status: 'pass' | 'fail' | 'n/a';
  } | null;
  readability: {
    scenes_checked: number;
    violations: Array<{scene: string; words: number; dwell_sec: number; required_sec: number}>;
    status: 'pass' | 'fail' | 'n/a';
  } | null;
  checks: QaCheck[];
  score: number;
  score_breakdown: QaScoreBreakdown;
  status: 'PASS' | 'FAIL';
  /** Automated metrics can fail a video, never pass it alone. */
  full_watch_required: true;
  notes: string[];
};

export type QaOptions = {
  sampleFps?: number;
  centerRatio?: number;
  thresh?: number;
  maxStaticRun?: number;
  beatSyncPath?: string;
  minScore?: number;
  /** Explicit profile; overrides storyboard brief.motionBudget. */
  profile?: MotionBudgetProfile;
  storyboardPath?: string;
  storyboard?: QaStoryboardLike;
  wordCuesPath?: string;
  /** Frame rate used to express sync offset in frames (default storyboard/beat fps, else 60). */
  fps?: number;
  /** Declare the piece a loop: loop-seam diff becomes a failing check. */
  loop?: boolean;
  /** Set false to skip the -14±1 LUFS / true-peak gate (default: on when audio exists). */
  loudnessCheck?: boolean;
};

const roundN = (v: number, digits: number): number => {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
};

const asNumber = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export const computeMotionStatsFromDiffs = (diffs: number[], thresh: number): MotionStats => {
  if (!diffs.length) return {mean_diff: 0, near_static_pct: 100, mean_jerk: 0};
  const meanDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const nearStaticPct = (diffs.filter((d) => d < thresh).length / diffs.length) * 100;
  let jerk = 0;
  if (diffs.length > 2) {
    let acc = 0;
    for (let i = 0; i < diffs.length - 2; i++) {
      const d2 = diffs[i + 2] - 2 * diffs[i + 1] + diffs[i];
      acc += Math.abs(d2);
    }
    jerk = acc / (diffs.length - 2);
  }
  return {
    mean_diff: roundN(meanDiff, 4),
    near_static_pct: roundN(nearStaticPct, 2),
    mean_jerk: roundN(jerk, 4),
  };
};

/** Aspect-preserving QA sampling: long edge capped, never squashed to square. */
export const computeSampleDimensions = (
  width: number,
  height: number,
  maxEdge = 160
): {width: number; height: number} => {
  if (!width || !height || width < 1 || height < 1) return {width: maxEdge, height: maxEdge};
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(8, Math.round(width * scale)),
    height: Math.max(8, Math.round(height * scale)),
  };
};

export const resolveQaProfile = (
  storyboard?: QaStoryboardLike | null,
  explicit?: string
): MotionBudgetProfile => {
  const raw = explicit ?? storyboard?.brief?.motionBudget ?? storyboard?.motionBudget;
  return raw === 'burst-hold' ? 'burst-hold' : 'continuous';
};

/** holdBudget may be seconds, a 0..1 runtime fraction, frames, or an object. */
const parseHoldBudgetSec = (v: unknown, runtimeSec: number, fps: number): number => {
  const n = asNumber(v);
  if (n !== null) return n > 0 && n <= 1 ? n * runtimeSec : Math.max(0, n);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const sec = asNumber(o.sec) ?? asNumber(o.seconds) ?? asNumber(o.maxHoldSec);
    if (sec !== null) return Math.max(0, sec);
    const frames = asNumber(o.frames) ?? asNumber(o.maxHoldFrames);
    if (frames !== null) return Math.max(0, frames) / Math.max(1, fps);
    const pct = asNumber(o.pct) ?? asNumber(o.percent) ?? asNumber(o.fraction);
    if (pct !== null) return (pct > 1 ? pct / 100 : pct) * runtimeSec;
  }
  return 0;
};

/**
 * Aggregate declared storyboard exceptions (top-level and/or per-scene).
 * Top-level is treated as a piece total, per-scene values are summed, and the
 * larger of the two wins so declaring both does not double-count. Budgets are
 * capped here: effectHits <= 2, deadAir <= 20% of runtime; over-declaring is
 * recorded as a violation rather than honoured.
 */
export const extractStoryboardExceptions = (
  storyboard: QaStoryboardLike | null | undefined,
  runtimeSec: number
): DeclaredExceptions => {
  const fps = storyboard?.brief?.fps ?? storyboard?.fps ?? 60;
  const blocks: Array<Record<string, unknown>> = [];
  if (storyboard?.exceptions) blocks.push(storyboard.exceptions);
  const sceneBlocks = (storyboard?.scenes ?? [])
    .map((s) => s?.exceptions)
    .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object');
  const sum = (list: Array<Record<string, unknown>>, key: string): number =>
    list.reduce((a, b) => a + Math.max(0, asNumber(b[key]) ?? 0), 0);
  const top = blocks[0] ?? {};

  const effectHits = Math.max(asNumber(top.effectHits) ?? 0, sum(sceneBlocks, 'effectHits'));
  const deadAirSec = Math.max(asNumber(top.deadAirSec) ?? 0, sum(sceneBlocks, 'deadAirSec'));
  // In v2 a numeric scene budget is always seconds, including 0.8 and 1.
  // Preserve legacy fractional budgets only at the top level.
  const holdWindows: NonNullable<DeclaredExceptions['holdWindows']> = [];
  let sceneHolds = 0;
  for (const scene of storyboard?.scenes ?? []) {
    const raw = scene?.exceptions?.holdBudget;
    const seconds = Math.max(0, asNumber(raw) ?? parseHoldBudgetSec(raw, runtimeSec, fps));
    sceneHolds += seconds;
    if (seconds && scene.startFrame !== undefined && scene.durationInFrames && fps > 0) {
      holdWindows.push({
        start: scene.startFrame / fps,
        end: (scene.startFrame + scene.durationInFrames) / fps,
        seconds,
      });
    }
  }
  const holdBudgetSec = Math.max(parseHoldBudgetSec(top.holdBudget, runtimeSec, fps), sceneHolds);
  let staticEnding = top.staticEnding === true || asNumber(top.staticEnding) !== null;
  let staticEndingSec = asNumber(top.staticEnding);
  for (const scene of storyboard?.scenes ?? []) {
    const b = scene?.exceptions;
    if (!b || (b.staticEnding !== true && asNumber(b.staticEnding) === null)) continue;
    staticEnding = true;
    let seconds = asNumber(b.staticEnding);
    if (scene.durationInFrames && fps > 0) {
      // A final reading hold is a single allowance. Marking it static as
      // well must not excuse a second freeze extending into the prior shot.
      seconds = b.holdBudget !== undefined ? 0
        : Math.min(seconds ?? 0.2 * runtimeSec, scene.durationInFrames / fps);
    }
    if (seconds !== null) staticEndingSec = Math.max(staticEndingSec ?? 0, seconds);
  }
  const voidStaging =
    (storyboard?.scenes ?? []).some((s) => s?.stagingMode === 'void') ||
    [...blocks, ...sceneBlocks].some(
      (b) => b.croppedPlane === true || b.edgeBleed === true || b.voidStaging === true
    );

  const violations: string[] = [];
  if (effectHits > 2) violations.push(`declared effectHits=${effectHits} exceeds budget <=2`);
  const deadAirCap = 0.2 * runtimeSec;
  if (deadAirSec > deadAirCap + 1e-9) {
    violations.push(
      `declared deadAirSec=${roundN(deadAirSec, 2)} exceeds 20% of runtime (${roundN(deadAirCap, 2)}s)`
    );
  }
  if (holdBudgetSec > 0.5 * runtimeSec + 1e-9) {
    violations.push(`declared holdBudget=${roundN(holdBudgetSec, 2)}s exceeds 50% of runtime`);
  }
  return {
    effectHits,
    effectHitBudget: Math.min(2, Math.floor(effectHits)),
    deadAirSec: roundN(deadAirSec, 3),
    deadAirAllowanceSec: roundN(Math.min(deadAirSec, deadAirCap), 3),
    staticEnding,
    staticEndingSec,
    holdBudgetSec: roundN(Math.min(holdBudgetSec, 0.5 * runtimeSec), 3),
    holdWindows,
    voidStaging,
    violations,
  };
};

/**
 * Excuse dead-stop runs covered by declared budgets. The trailing run is
 * excused first when a static ending is declared (black/logo tail), then the
 * scene holds cover only overlapping time, then the remaining pool applies.
 * A partial run fails if its remainder still exceeds the static-run limit.
 */
export const applyMotionBudgetExceptions = (
  runs: DeadStopRun[],
  opts: {
    runtimeSec: number;
    sampleFps: number;
    maxStaticRun: number;
    exceptions: DeclaredExceptions;
  }
): {unexcused: DeadStopRun[]; excusedSec: number} => {
  const {runtimeSec, sampleFps, maxStaticRun, exceptions: ex} = opts;
  const windows = (ex.holdWindows ?? []).map(w => ({...w}));
  let holdLeft = ex.holdBudgetSec;
  let pool = ex.deadAirAllowanceSec + Math.max(0, holdLeft - windows.reduce((n, w) => n + w.seconds, 0));
  let trailingAllowance = ex.staticEnding
    ? ex.staticEndingSec ?? 0.2 * runtimeSec
    : 0;
  const limitSec = maxStaticRun / Math.max(1, sampleFps);
  const isTail = (run: DeadStopRun) => run.end_sample >= Math.round(runtimeSec * sampleFps) - 1;
  const ordered = [...runs].sort((a, b) => {
    const aTrail = Number(isTail(a));
    const bTrail = Number(isTail(b));
    if (ex.staticEnding && aTrail !== bTrail) return bTrail - aTrail;
    return b.end_sec - b.start_sec - (a.end_sec - a.start_sec);
  });
  const unexcused: DeadStopRun[] = [];
  let excusedSec = 0;
  for (const run of ordered) {
    let remaining = Math.max(0, run.end_sec - run.start_sec);
    let end = run.end_sec;
    if (isTail(run) && trailingAllowance > 0) {
      const take = Math.min(remaining, trailingAllowance);
      trailingAllowance -= take;
      end -= take;
      remaining -= take;
      excusedSec += take;
    }
    for (const window of windows) {
      const overlap = Math.min(end, window.end) - Math.max(run.start_sec, window.start);
      if (overlap <= 0) continue;
      const take = Math.min(remaining, overlap, window.seconds, holdLeft);
      window.seconds -= take;
      holdLeft -= take;
      remaining -= take;
      excusedSec += take;
    }
    if (remaining > 0 && pool > 0) {
      const take = Math.min(remaining, pool);
      pool -= take;
      remaining -= take;
      excusedSec += take;
    }
    if (remaining > limitSec) unexcused.push(run);
  }
  unexcused.sort((a, b) => a.start_sec - b.start_sec);
  return {unexcused, excusedSec: roundN(excusedSec, 3)};
};

// A small, high-contrast subject can sit anywhere against a large flat field.
// Cap evidence per frame so a bright title cannot pay for a washed-out sequence.
export function frameContrast(gray: Uint8Array, width: number, height: number) {
  if (width * height !== gray.length || !Number.isInteger(width) || !Number.isInteger(height)
      || width < 4 || height < 4) throw Error('Expected a grayscale frame at least 4x4');
  let total = 0, squares = 0, peak = 0;
  for (let row = 0; row < 4; row++) {
    const top = Math.ceil(row * height / 4), bottom = Math.ceil((row + 1) * height / 4);
    for (let col = 0; col < 4; col++) {
      const left = Math.ceil(col * width / 4), right = Math.ceil((col + 1) * width / 4);
      let sum = 0, sq = 0;
      for (let y = top; y < bottom; y++) {
        for (let i = y * width + left; i < y * width + right; i++) {
          const v = gray[i];
          sum += v;
          sq += v * v;
        }
      }
      total += sum;
      squares += sq;
      const n = (right - left) * (bottom - top);
      peak = Math.max(peak, Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)));
    }
  }
  const mean = total / gray.length;
  const global = Math.sqrt(Math.max(0, squares / gray.length - mean ** 2));
  const evidence = Math.max(global, peak);
  return {mean, global, peak, points: 10 * Math.min(1, evidence / 28)};
}

export type QaScoreInput = (
  | {motionStats: MotionStats}
  | {centerStats: MotionStats} // compatibility for callers passing precomputed stats
) & {
  unexcusedDeadStops: number;
  unexcusedBlackFlashes: number;
  unexcusedEdgeBleeds: number;
  /** null = no beat/word evidence supplied: beat term is N/A, never free. */
  beatSyncCorrelation: number | null;
  avgStd: number;
  /** Mean of capped frame scores. Older callers can still supply avgStd alone. */
  contrastPoints?: number;
  profile: MotionBudgetProfile;
};

export const computeQaScore = (
  input: QaScoreInput
): {score: number; breakdown: QaScoreBreakdown; renormalized: boolean} => {
  const burst = input.profile === 'burst-hold';
  const stats = 'motionStats' in input ? input.motionStats : input.centerStats;
  // A bigger/faster change does not earn extra points once movement is visible.
  const flow = roundN(30 * (1 - clamp(stats.near_static_pct / (burst ? 70 : 40), 0, 1)), 1);
  const jerkRatio = stats.mean_jerk / Math.max(0.35, stats.mean_diff);
  const continuity = roundN(
    clamp(
      25 - input.unexcusedDeadStops * 7 - Math.max(0, jerkRatio - (burst ? 2.0 : 1.4)) * 3.5,
      0,
      25
    ),
    1
  );
  const beatSync =
    input.beatSyncCorrelation !== null
      ? roundN(clamp(20 * Math.min(1, input.beatSyncCorrelation / 0.55), 0, 20), 1)
      : 0;
  const hygiene = roundN(
    clamp(15 - input.unexcusedBlackFlashes * 8 - input.unexcusedEdgeBleeds * 8, 0, 15),
    1
  );
  const contrast = roundN(clamp(input.contrastPoints ?? (input.avgStd / 28) * 10, 0, 10), 1);
  const breakdown: QaScoreBreakdown = {
    center_flow: flow,
    continuity,
    beat_sync: beatSync,
    hygiene,
    contrast,
  };
  const renormalized = input.beatSyncCorrelation === null;
  const raw = flow + continuity + beatSync + hygiene + contrast;
  const score = Math.round(clamp(renormalized ? (raw / 80) * 100 : raw, 0, 100));
  return {score, breakdown, renormalized};
};

/** Reading-time budget: dwell >= words/3.5s, floor 0.8s, per text scene. */
export const checkReadability = (
  storyboard: QaStoryboardLike | null | undefined
): QaReport['readability'] => {
  if (!storyboard?.scenes?.length) return null;
  const fps = storyboard.brief?.fps ?? storyboard.fps ?? 60;
  const violations: NonNullable<QaReport['readability']>['violations'] = [];
  let checked = 0;
  for (const s of storyboard.scenes) {
    const text = (s?.lyricOrHeadline ?? s?.headline ?? s?.text ?? '').trim();
    if (!text || !s?.durationInFrames) continue;
    checked++;
    const words = countWords(text);
    const dwell = readableFrameCount(s) / Math.max(1, fps);
    const required = readingTimeSec(text);
    if (dwell < required) {
      violations.push({
        scene: s.id ?? '(unnamed)',
        words,
        dwell_sec: roundN(dwell, 3),
        required_sec: roundN(required, 3),
      });
    }
  }
  if (!checked) return null;
  return {scenes_checked: checked, violations, status: violations.length ? 'fail' : 'pass'};
};

/** Median sync offset (motion peak minus cue) expressed in frames. */
export const computeSyncOffset = (
  cueSec: number[],
  motionPeaksSec: number[],
  fps: number,
  matchWindowSec = 0.35
): {matched: number; medianOffsetFrames: number | null; medianAbsOffsetFrames: number | null} => {
  const offsets: number[] = [];
  for (const cue of cueSec) {
    let best: number | null = null;
    for (const peak of motionPeaksSec) {
      const d = peak - cue;
      if (best === null || Math.abs(d) < Math.abs(best)) best = d;
    }
    if (best !== null && Math.abs(best) <= matchWindowSec) offsets.push(best * fps);
  }
  if (!offsets.length) return {matched: 0, medianOffsetFrames: null, medianAbsOffsetFrames: null};
  const median = (xs: number[]): number => {
    const s = [...xs].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };
  return {
    matched: offsets.length,
    medianOffsetFrames: roundN(median(offsets), 2),
    medianAbsOffsetFrames: roundN(median(offsets.map(Math.abs)), 2),
  };
};

/** Parse ffmpeg loudnorm JSON stats from stderr. */
export const parseLoudnormJson = (
  stderr: string
): {integratedLufs: number; truePeakDbtp: number} | null => {
  const start = stderr.lastIndexOf('{');
  const end = stderr.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const o = JSON.parse(stderr.slice(start, end + 1)) as Record<string, string>;
    // Silent audio reports -inf for both values (issue #4). Map each one
    // independently to a finite floor so the loudness gate FAILS truthfully
    // instead of being skipped as unparseable. Genuine garbage stays null.
    const parseValue = (raw: unknown, floor: number): number | null => {
      if (typeof raw !== 'string' || !raw.trim()) return null;
      const text = raw.trim().toLowerCase();
      if (text === '-inf' || text === '-infinity') return floor;
      const value = Number(text);
      return Number.isFinite(value) ? value : null;
    };
    const integrated = parseValue(o.input_i, -70);
    const truePeak = parseValue(o.input_tp, -120);
    if (integrated === null || truePeak === null) return null;
    return {integratedLufs: integrated, truePeakDbtp: truePeak};
  } catch {
    return null;
  }
};

/** Delivery loudness gate: -14±1 LUFS integrated, true peak <= -1 dBTP. */
export const evaluateLoudness = (integratedLufs: number, truePeakDbtp: number): 'pass' | 'fail' =>
  Math.abs(integratedLufs + 14) <= 1 && truePeakDbtp <= -1 ? 'pass' : 'fail';

/** Mean absolute luma difference between first and last sampled frame. */
export const computeLoopSeamDiff = (first: Uint8Array, last: Uint8Array): number => {
  const n = Math.min(first.length, last.length);
  if (!n) return 0;
  let acc = 0;
  for (let i = 0; i < n; i++) acc += Math.abs(first[i] - last[i]);
  return roundN(acc / n, 3);
};

/** Defensive word-cue time extraction (seconds). Numbers are seconds. */
export const extractCueTimesSec = (raw: unknown, fps: number): number[] => {
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? ((raw as Record<string, unknown>).wordCues as unknown[]) ??
        ((raw as Record<string, unknown>).cues as unknown[]) ??
        []
      : [];
  const out: number[] = [];
  for (const item of list) {
    const n = asNumber(item);
    if (n !== null) {
      out.push(n);
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const sec =
      asNumber(o.timeSec) ?? asNumber(o.startSec) ?? asNumber(o.t) ?? asNumber(o.start) ?? asNumber(o.time);
    if (sec !== null) {
      out.push(sec);
      continue;
    }
    const frame = asNumber(o.frame) ?? asNumber(o.startFrame);
    if (frame !== null) out.push(frame / Math.max(1, fps));
  }
  return out.filter((t) => t >= 0).sort((a, b) => a - b);
};

const probeStream = (
  videoPath: string
): {width: number | null; height: number | null; hasAudio: boolean} => {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-of', 'json', videoPath],
    {encoding: 'utf8'}
  );
  try {
    const streams = (JSON.parse(res.stdout ?? '{}').streams ?? []) as Array<Record<string, unknown>>;
    const v = streams.find((s) => s.codec_type === 'video');
    return {
      width: asNumber(v?.width),
      height: asNumber(v?.height),
      hasAudio: streams.some((s) => s.codec_type === 'audio'),
    };
  } catch {
    return {width: null, height: null, hasAudio: false};
  }
};

const measureLoudness = (
  videoPath: string
): {integratedLufs: number; truePeakDbtp: number} | null => {
  const res = spawnSync(
    'ffmpeg',
    ['-i', videoPath, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
    {encoding: 'utf8', maxBuffer: 1024 * 1024 * 64}
  );
  return parseLoudnormJson(res.stderr ?? '');
};

export const runQaAudit = (videoPath: string, opts: QaOptions = {}): QaReport => {
  const sampleFps = opts.sampleFps ?? 15;
  const centerRatio = clamp(opts.centerRatio ?? 0.5, 0, 1);
  const thresh = opts.thresh ?? 0.15;
  const maxStaticRun = opts.maxStaticRun ?? 6;
  const minScore = opts.minScore ?? 80;
  const notes: string[] = [];

  let storyboard: QaStoryboardLike | null = opts.storyboard ?? null;
  if (!storyboard && opts.storyboardPath && fs.existsSync(opts.storyboardPath)) {
    storyboard = JSON.parse(fs.readFileSync(opts.storyboardPath, 'utf8')) as QaStoryboardLike;
  }
  const profile = resolveQaProfile(storyboard, opts.profile);

  const probed = probeStream(videoPath);
  const sample = computeSampleDimensions(probed.width ?? 160, probed.height ?? 160);
  const W = sample.width;
  const H = sample.height;
  const frameBytes = W * H;

  const ff = spawnSync(
    'ffmpeg',
    ['-i', videoPath, '-vf', `fps=${sampleFps},scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'],
    {maxBuffer: 1024 * 1024 * 256, stdio: ['ignore', 'pipe', 'pipe']}
  );
  if (ff.status !== 0) {
    throw new Error(`ffmpeg QA decode failed: ${ff.stderr?.toString('utf8') ?? ''}`);
  }
  const raw = ff.stdout as Buffer;
  const nFrames = Math.floor(raw.length / frameBytes);
  if (nFrames < 2) throw new Error(`Too few frames decoded from ${videoPath}`);
  const runtimeSec = nFrames / sampleFps;

  const marginX = Math.floor((W * (1 - centerRatio)) / 2);
  const marginY = Math.floor((H * (1 - centerRatio)) / 2);
  const cEndX = W - marginX;
  const cEndY = H - marginY;
  const cLen = Math.max(1, (cEndX - marginX) * (cEndY - marginY));

  const fullLuma = new Float64Array(nFrames);
  const fullDiffs: number[] = [];
  const ctrDiffs: number[] = [];
  const edgeBleeds: QaReport['edge_bleeds'] = [];
  let sumFrameStd = 0, sumPeak = 0, sumPoints = 0, localDetail = 0, weak = 0;

  for (let i = 0; i < nFrames; i++) {
    const base = i * frameBytes;
    const visual = frameContrast(raw.subarray(base, base + frameBytes), W, H);
    fullLuma[i] = visual.mean;
    sumFrameStd += visual.global;
    sumPeak += visual.peak;
    sumPoints += visual.points;
    if (visual.global < 28 && visual.peak >= 28) localDetail++;
    if (Math.max(visual.global, visual.peak) < 12) weak++;

    if (i > 0) {
      const prevBase = (i - 1) * frameBytes;
      let diffFull = 0;
      let diffCtr = 0;
      for (let y = 0; y < H; y++) {
        const curOff = base + y * W;
        const prevOff = prevBase + y * W;
        const inCtrY = y >= marginY && y < cEndY;
        for (let x = 0; x < W; x++) {
          const d = Math.abs(raw[curOff + x] - raw[prevOff + x]);
          diffFull += d;
          if (inCtrY && x >= marginX && x < cEndX) diffCtr += d;
        }
      }
      fullDiffs.push(diffFull / frameBytes);
      ctrDiffs.push(diffCtr / cLen);
    }

    if (fullLuma[i] > 35) {
      const strip = Math.min(4, Math.floor(Math.min(W, H) / 8) || 1);
      const stripStats = (coords: Array<[number, number]>) => {
        let s = 0;
        let s2 = 0;
        for (const [y, x] of coords) {
          const v = raw[base + y * W + x];
          s += v;
          s2 += v * v;
        }
        const m = s / coords.length;
        return {m, sd: Math.sqrt(Math.max(0, s2 / coords.length - m * m))};
      };
      const topC: Array<[number, number]> = [];
      const botC: Array<[number, number]> = [];
      const lftC: Array<[number, number]> = [];
      const rgtC: Array<[number, number]> = [];
      for (let y = 0; y < strip; y++) {
        for (let x = 0; x < W; x++) {
          topC.push([y, x]);
          botC.push([H - strip + y, x]);
        }
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < strip; x++) {
          lftC.push([y, x]);
          rgtC.push([y, W - strip + x]);
        }
      }
      const stats = [stripStats(topC), stripStats(botC), stripStats(lftC), stripStats(rgtC)];
      let minIdx = 0;
      let maxMean = stats[0].m;
      for (let k = 1; k < stats.length; k++) {
        if (stats[k].m < stats[minIdx].m) minIdx = k;
        if (stats[k].m > maxMean) maxMean = stats[k].m;
      }
      if (stats[minIdx].m < 3.5 && stats[minIdx].sd < 1.5 && maxMean > 25) {
        edgeBleeds.push({
          sample: i,
          sec: roundN(i / sampleFps, 2),
          min_edge_luma: roundN(stats[minIdx].m, 2),
          max_edge_luma: roundN(maxMean, 2),
        });
      }
    }
  }

  const fullStats = computeMotionStatsFromDiffs(fullDiffs, thresh);
  const centerStats = computeMotionStatsFromDiffs(ctrDiffs, thresh);

  const deadStopRuns: DeadStopRun[] = [];
  let runStart: number | null = null;
  const closeRun = (end: number): void => {
    if (runStart === null) return;
    const length = end - runStart;
    if (length > maxStaticRun) {
      deadStopRuns.push({
        start_sample: runStart,
        end_sample: end,
        length_samples: length,
        start_sec: roundN(runStart / sampleFps, 2),
        end_sec: roundN(end / sampleFps, 2),
      });
    }
    runStart = null;
  };
  for (let i = 0; i < fullDiffs.length; i++) {
    if (fullDiffs[i] < thresh) {
      if (runStart === null) runStart = i;
    } else {
      closeRun(i);
    }
  }
  closeRun(fullDiffs.length);

  const blackFlashes: QaReport['black_flashes'] = [];
  for (let i = 1; i < nFrames - 1; i++) {
    if (fullLuma[i] < 8) {
      let prevMax = 0;
      for (let p = Math.max(0, i - 3); p < i; p++) prevMax = Math.max(prevMax, fullLuma[p]);
      let nextMax = 0;
      for (let nx = i + 1; nx < Math.min(nFrames, i + 4); nx++) {
        nextMax = Math.max(nextMax, fullLuma[nx]);
      }
      if (prevMax > 40 && nextMax > 40) {
        blackFlashes.push({sample: i, sec: roundN(i / sampleFps, 2), luma: roundN(fullLuma[i], 2)});
      }
    }
  }

  // Declared exceptions excuse holds/flashes within budget (never beyond it).
  const exceptions = extractStoryboardExceptions(storyboard, runtimeSec);
  const {unexcused: unexcusedDeadStops, excusedSec} = applyMotionBudgetExceptions(deadStopRuns, {
    runtimeSec,
    sampleFps,
    maxStaticRun,
    exceptions,
  });
  const unexcusedBlackFlashes = Math.max(0, blackFlashes.length - exceptions.effectHitBudget);
  const unexcusedEdgeBleeds = exceptions.voidStaging ? 0 : edgeBleeds.length;
  if (excusedSec > 0) notes.push(`excused ${excusedSec}s of declared holds/dead-air/static-ending`);
  if (exceptions.voidStaging && edgeBleeds.length) {
    notes.push(`edge bleeds excused by declared void/crop staging (${edgeBleeds.length} samples)`);
  }

  // Motion peaks (shared by beat correlation and sync-offset).
  const motionPeaksSec: number[] = [];
  for (let i = 1; i < fullDiffs.length - 1; i++) {
    const d = fullDiffs[i];
    const isPeak =
      d > Math.max(0.25, fullStats.mean_diff * 0.45) && d >= fullDiffs[i - 1] && d >= fullDiffs[i + 1];
    const isImpulse = Math.abs(fullDiffs[i + 1] - d) > Math.max(0.22, fullStats.mean_diff * 0.24);
    if (isPeak || isImpulse) motionPeaksSec.push(i / sampleFps);
  }

  let beatSyncCorrelation: number | null = null;
  let beatCueSec: number[] = [];
  let beatFileWordCues: unknown = null;
  let beatFps: number | null = null;
  if (opts.beatSyncPath && fs.existsSync(opts.beatSyncPath)) {
    const bs = JSON.parse(fs.readFileSync(opts.beatSyncPath, 'utf8')) as BeatSyncReport & {
      wordCues?: unknown;
    };
    beatFps = bs.fps || null;
    beatFileWordCues = bs.wordCues ?? null;
    const beats = bs.strongBeatFrames?.length ? bs.strongBeatFrames : bs.onsetFrames;
    if (beats && beats.length > 0) {
      beatCueSec = beats.map((bf) => bf / Math.max(1, bs.fps || 60));
      const hits = beatCueSec.filter((bSec) =>
        motionPeaksSec.some((mp) => Math.abs(mp - bSec) <= 0.15)
      ).length;
      beatSyncCorrelation = roundN(hits / beats.length, 4);
    }
  }

  const syncFps = opts.fps ?? storyboard?.brief?.fps ?? storyboard?.fps ?? beatFps ?? 60;
  let wordCueSec: number[] = [];
  if (opts.wordCuesPath && fs.existsSync(opts.wordCuesPath)) {
    wordCueSec = extractCueTimesSec(JSON.parse(fs.readFileSync(opts.wordCuesPath, 'utf8')), syncFps);
  }
  if (!wordCueSec.length && storyboard) {
    wordCueSec = [
      ...extractCueTimesSec(storyboard.wordCues, syncFps),
      ...(storyboard.scenes ?? []).flatMap((s) => extractCueTimesSec(s?.wordCues, syncFps)),
    ].sort((a, b) => a - b);
  }
  if (!wordCueSec.length && beatFileWordCues) {
    wordCueSec = extractCueTimesSec(beatFileWordCues, syncFps);
  }
  // Word cues are sync evidence too: no beat file + word cues = measured, not N/A.
  if (beatSyncCorrelation === null && wordCueSec.length) {
    const hits = wordCueSec.filter((c) => motionPeaksSec.some((mp) => Math.abs(mp - c) <= 0.15)).length;
    beatSyncCorrelation = roundN(hits / wordCueSec.length, 4);
  }

  let sync: QaReport['sync'] = null;
  const syncCues = wordCueSec.length ? wordCueSec : beatCueSec;
  if (syncCues.length) {
    const r = computeSyncOffset(syncCues, motionPeaksSec, syncFps);
    const status: 'pass' | 'fail' | 'n/a' =
      r.matched === 0 && syncCues.length >= 3
        ? 'fail'
        : r.matched < 3 || r.medianAbsOffsetFrames === null
          ? 'n/a'
          : r.medianAbsOffsetFrames > 3
            ? 'fail'
            : 'pass';
    if (status === 'n/a') notes.push(`sync offset reported only (${r.matched} matched cues, need >=3 to gate)`);
    sync = {
      source: wordCueSec.length ? 'word-cues' : 'beats',
      cues: syncCues.length,
      matched: r.matched,
      median_offset_frames: r.medianOffsetFrames,
      median_abs_offset_frames: r.medianAbsOffsetFrames,
      status,
    };
  }

  let loudness: QaReport['loudness'] = null;
  if (opts.loudnessCheck !== false && probed.hasAudio) {
    const m = measureLoudness(videoPath);
    if (m) {
      loudness = {
        integrated_lufs: roundN(m.integratedLufs, 2),
        true_peak_dbtp: roundN(m.truePeakDbtp, 2),
        status: evaluateLoudness(m.integratedLufs, m.truePeakDbtp),
      };
    } else {
      notes.push('loudness measurement failed (ffmpeg loudnorm parse); gate skipped');
    }
  } else if (!probed.hasAudio) {
    notes.push('no audio stream: loudness gate N/A');
  }

  const declaredLoop = opts.loop ?? storyboard?.brief?.loop ?? storyboard?.loop ?? false;
  const seamDiff = computeLoopSeamDiff(
    raw.subarray(0, frameBytes),
    raw.subarray((nFrames - 1) * frameBytes, nFrames * frameBytes)
  );
  const loopSeam: QaReport['loop_seam'] = {
    mean_abs_diff: seamDiff,
    declared_loop: declaredLoop,
    status: !declaredLoop ? 'n/a' : seamDiff > 15 ? 'fail' : 'pass',
  };

  const readability = checkReadability(storyboard);
  const avgStd = sumFrameStd / nFrames;
  // Remove only the measured part of a hold that the budget actually excused.
  // Keep both raw diagnostics untouched and never reward an entirely frozen file.
  const still = fullDiffs.filter(d => d < thresh).length;
  const covered = Math.min(still, excusedSec * sampleFps);
  const active = fullDiffs.length - covered;
  const nearStaticPct = active > 0 ? roundN(100 * (still - covered) / active, 2) : 100;
  const {score, breakdown, renormalized} = computeQaScore({
    motionStats: {...fullStats, near_static_pct: nearStaticPct},
    unexcusedDeadStops: unexcusedDeadStops.length,
    unexcusedBlackFlashes,
    unexcusedEdgeBleeds,
    beatSyncCorrelation,
    avgStd,
    contrastPoints: sumPoints / nFrames,
    profile,
  });
  if (renormalized) notes.push('no beat/word evidence: beat term N/A, score renormalized over 80 points');

  const checks: QaCheck[] = [
    {
      name: 'score',
      status: score >= minScore ? 'pass' : 'fail',
      detail: `${score}/100 (min ${minScore}, profile=${profile}${renormalized ? ', beat N/A renormalized' : ''})`,
    },
    {
      name: 'dead_stops',
      status: unexcusedDeadStops.length === 0 ? 'pass' : 'fail',
      detail: `${unexcusedDeadStops.length} unexcused of ${deadStopRuns.length} runs (${excusedSec}s excused by declared budgets)`,
    },
    {
      name: 'black_flashes',
      status: unexcusedBlackFlashes === 0 ? 'pass' : 'fail',
      detail: `${unexcusedBlackFlashes} unexcused of ${blackFlashes.length} (effect-hit budget ${exceptions.effectHitBudget})`,
    },
    {
      name: 'edge_bleeds',
      status: unexcusedEdgeBleeds === 0 ? 'pass' : 'fail',
      detail: `${unexcusedEdgeBleeds} unexcused of ${edgeBleeds.length} samples`,
    },
    {
      name: 'exception_budgets',
      status: exceptions.violations.length === 0 ? 'pass' : 'fail',
      detail: exceptions.violations.join('; ') || 'declared exceptions within budget',
    },
    {
      name: 'loudness',
      status: loudness ? loudness.status : 'n/a',
      detail: loudness
        ? `${loudness.integrated_lufs} LUFS (target -14±1), true peak ${loudness.true_peak_dbtp} dBTP (<= -1)`
        : 'no audio or check disabled',
    },
    {
      name: 'sync_offset',
      status: sync ? sync.status : 'n/a',
      detail: sync
        ? `median |offset| ${sync.median_abs_offset_frames ?? '—'}f @${syncFps}fps from ${sync.matched}/${sync.cues} ${sync.source} (fail >3f)`
        : 'no beat/word cues supplied',
    },
    {
      name: 'readability',
      status: readability ? readability.status : 'n/a',
      detail: readability
        ? `${readability.scenes_checked} text scenes, ${readability.violations.length} dwell violations (words/3.5, floor 0.8s)`
        : 'no storyboard text scenes',
    },
    {
      name: 'loop_seam',
      status: loopSeam.status,
      detail: `first-vs-last mean abs diff ${seamDiff}${declaredLoop ? ' (declared loop, fail >15)' : ' (not a declared loop)'}`,
    },
  ];
  const passed = checks.every((c) => c.status !== 'fail');

  return {
    video: videoPath,
    sample_fps: sampleFps,
    samples: nFrames,
    thresh,
    max_static_run: maxStaticRun,
    profile,
    source_width: probed.width,
    source_height: probed.height,
    sample_width: W,
    sample_height: H,
    full_frame: fullStats,
    visual_contrast: {
      mean_global_std: roundN(avgStd, 2),
      mean_peak_tile_std: roundN(sumPeak / nFrames, 2),
      local_detail_samples: localDetail,
      weak_samples: weak,
    },
    center_crop: centerStats,
    motion_scope: 'full-frame',
    unexcused_near_static_pct: nearStaticPct,
    dead_stop_runs: deadStopRuns,
    unexcused_dead_stop_runs: unexcusedDeadStops,
    excused_dead_stop_sec: excusedSec,
    black_flashes: blackFlashes,
    unexcused_black_flashes: unexcusedBlackFlashes,
    edge_bleeds: edgeBleeds,
    unexcused_edge_bleeds: unexcusedEdgeBleeds,
    exceptions,
    beat_sync_correlation: beatSyncCorrelation,
    beat_sync_status: beatSyncCorrelation === null ? 'n/a' : 'measured',
    score_renormalized: renormalized,
    loudness,
    loop_seam: loopSeam,
    sync,
    readability,
    checks,
    score,
    score_breakdown: breakdown,
    status: passed ? 'PASS' : 'FAIL',
    full_watch_required: true,
    notes,
  };
};

export const formatQaReport = (report: QaReport, centerRatio = 0.5): string => {
  const lines = [
    `=== open-mograph QA Audit [${report.status}] | Score: ${report.score}/100 | profile=${report.profile} ===`,
    `Video: ${report.video} (${report.samples} samples @ ${report.sample_fps} fps, sampled ${report.sample_width}x${report.sample_height} aspect-preserved)`,
    `FULL FRAME         : mean_diff=${report.full_frame.mean_diff.toFixed(3)}, near_static=${report.full_frame.near_static_pct.toFixed(2)}%, mean_jerk=${report.full_frame.mean_jerk.toFixed(3)}`,
    `CENTER (${Math.round(centerRatio * 100)}%x${Math.round(centerRatio * 100)}%) : mean_diff=${report.center_crop.mean_diff.toFixed(3)}, near_static=${report.center_crop.near_static_pct.toFixed(2)}%, mean_jerk=${report.center_crop.mean_jerk.toFixed(3)}`,
    `Motion gate: full frame, ${report.unexcused_near_static_pct}% near-static outside excused holds`,
    `Dead-stop runs (>${report.max_static_run} samples): ${report.dead_stop_runs.length} (${report.unexcused_dead_stop_runs.length} unexcused, ${report.excused_dead_stop_sec}s excused by declared budgets)`,
    `Black flashes      : ${report.black_flashes.length} (${report.unexcused_black_flashes} unexcused, effect-hit budget ${report.exceptions.effectHitBudget})`,
    `Edge bleeds        : ${report.edge_bleeds.length} (${report.unexcused_edge_bleeds} unexcused)`,
    `Beat-sync corr     : ${report.beat_sync_correlation !== null ? `${Math.round(report.beat_sync_correlation * 100)}%` : 'N/A (no beat/word evidence; score renormalized, no free points)'}`,
    `Sync offset        : ${report.sync ? `median ${report.sync.median_offset_frames ?? '—'}f, |median| ${report.sync.median_abs_offset_frames ?? '—'}f from ${report.sync.matched}/${report.sync.cues} ${report.sync.source} [${report.sync.status}]` : 'N/A (no cues)'}`,
    `Loudness           : ${report.loudness ? `${report.loudness.integrated_lufs} LUFS, TP ${report.loudness.true_peak_dbtp} dBTP [${report.loudness.status}] (target -14±1 LUFS, TP <= -1)` : 'N/A (no audio / disabled)'}`,
    `Loop seam          : mean abs diff ${report.loop_seam.mean_abs_diff} [${report.loop_seam.status}]${report.loop_seam.declared_loop ? ' (declared loop)' : ''}`,
    `Readability        : ${report.readability ? `${report.readability.scenes_checked} text scenes, ${report.readability.violations.length} dwell violations [${report.readability.status}]` : 'N/A (no storyboard text)'}`,
    ...(report.visual_contrast ? [
      `Visual contrast    : global SD ${report.visual_contrast.mean_global_std}, peak tile SD ${report.visual_contrast.mean_peak_tile_std}, local detail ${report.visual_contrast.local_detail_samples}/${report.samples}, weak ${report.visual_contrast.weak_samples}/${report.samples}`,
    ] : []),
    `Score breakdown    : flow=${report.score_breakdown.center_flow}/30, continuity=${report.score_breakdown.continuity}/25, beat=${report.score_breakdown.beat_sync}/20${report.score_renormalized ? ' (N/A)' : ''}, hygiene=${report.score_breakdown.hygiene}/15, contrast=${report.score_breakdown.contrast}/10`,
  ];
  for (const c of report.checks.filter((x) => x.status === 'fail')) {
    lines.push(`FAIL ${c.name}: ${c.detail}`);
  }
  for (const n of report.notes) lines.push(`note: ${n}`);
  lines.push('Metrics can fail a video, never pass it alone — full watch required before delivery.');
  return lines.join('\n');
};
