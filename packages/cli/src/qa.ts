import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {clamp} from '@open-mograph/engine/math';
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

export type QaScoreBreakdown = {
  center_flow: number;
  continuity: number;
  beat_sync: number;
  hygiene: number;
  contrast: number;
};

export type QaReport = {
  video: string;
  sample_fps: number;
  samples: number;
  thresh: number;
  max_static_run: number;
  full_frame: MotionStats;
  center_crop: MotionStats;
  dead_stop_runs: DeadStopRun[];
  black_flashes: Array<{sample: number; sec: number; luma: number}>;
  edge_bleeds: Array<{sample: number; sec: number; min_edge_luma: number; max_edge_luma: number}>;
  beat_sync_correlation: number | null;
  score: number;
  score_breakdown: QaScoreBreakdown;
  status: 'PASS' | 'FAIL';
};

export type QaOptions = {
  sampleFps?: number;
  centerRatio?: number;
  thresh?: number;
  maxStaticRun?: number;
  beatSyncPath?: string;
  minScore?: number;
};

const roundN = (v: number, digits: number): number => {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
};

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

export const runQaAudit = (videoPath: string, opts: QaOptions = {}): QaReport => {
  const sampleFps = opts.sampleFps ?? 15;
  const centerRatio = opts.centerRatio ?? 0.5;
  const thresh = opts.thresh ?? 0.15;
  const maxStaticRun = opts.maxStaticRun ?? 6;
  const minScore = opts.minScore ?? 80;
  const size = 160;
  const frameBytes = size * size;

  const ff = spawnSync(
    'ffmpeg',
    [
      '-i',
      videoPath,
      '-vf',
      `fps=${sampleFps},scale=${size}:${size},format=gray`,
      '-f',
      'rawvideo',
      '-',
    ],
    {maxBuffer: 1024 * 1024 * 256, stdio: ['ignore', 'pipe', 'pipe']}
  );
  if (ff.status !== 0) {
    throw new Error(`ffmpeg QA decode failed: ${ff.stderr?.toString('utf8') ?? ''}`);
  }

  const raw = ff.stdout as Buffer;
  const nFrames = Math.floor(raw.length / frameBytes);
  if (nFrames < 2) {
    throw new Error(`Too few frames decoded from ${videoPath}`);
  }

  const margin = Math.floor((size * (1 - centerRatio)) / 2);
  const cEnd = size - margin;
  const cLen = (cEnd - margin) * (cEnd - margin);

  const fullLuma = new Float64Array(nFrames);
  const ctrLuma = new Float64Array(nFrames);
  const fullDiffs: number[] = [];
  const ctrDiffs: number[] = [];
  const edgeBleeds: QaReport['edge_bleeds'] = [];
  let sumFrameStd = 0;

  for (let i = 0; i < nFrames; i++) {
    const base = i * frameBytes;
    let sumFull = 0;
    let sumCtr = 0;
    let sumSq = 0;

    for (let y = 0; y < size; y++) {
      const rowOff = base + y * size;
      const inCtrY = y >= margin && y < cEnd;
      for (let x = 0; x < size; x++) {
        const px = raw[rowOff + x];
        sumFull += px;
        sumSq += px * px;
        if (inCtrY && x >= margin && x < cEnd) sumCtr += px;
      }
    }
    const meanFull = sumFull / frameBytes;
    fullLuma[i] = meanFull;
    ctrLuma[i] = sumCtr / Math.max(1, cLen);
    sumFrameStd += Math.sqrt(Math.max(0, sumSq / frameBytes - meanFull * meanFull));

    if (i > 0) {
      const prevBase = (i - 1) * frameBytes;
      let diffFull = 0;
      let diffCtr = 0;
      for (let y = 0; y < size; y++) {
        const curOff = base + y * size;
        const prevOff = prevBase + y * size;
        const inCtrY = y >= margin && y < cEnd;
        for (let x = 0; x < size; x++) {
          const d = Math.abs(raw[curOff + x] - raw[prevOff + x]);
          diffFull += d;
          if (inCtrY && x >= margin && x < cEnd) diffCtr += d;
        }
      }
      fullDiffs.push(diffFull / frameBytes);
      ctrDiffs.push(diffCtr / Math.max(1, cLen));
    }

    if (ctrLuma[i] > 35) {
      const stripStats = (coords: Array<[number, number]>) => {
        let s = 0;
        let s2 = 0;
        for (const [y, x] of coords) {
          const v = raw[base + y * size + x];
          s += v;
          s2 += v * v;
        }
        const m = s / coords.length;
        const sd = Math.sqrt(Math.max(0, s2 / coords.length - m * m));
        return {m, sd};
      };
      const topC: Array<[number, number]> = [];
      const botC: Array<[number, number]> = [];
      const lftC: Array<[number, number]> = [];
      const rgtC: Array<[number, number]> = [];
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < size; x++) {
          topC.push([y, x]);
          botC.push([size - 4 + y, x]);
        }
      }
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < 4; x++) {
          lftC.push([y, x]);
          rgtC.push([y, size - 4 + x]);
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
  for (let i = 0; i < ctrDiffs.length; i++) {
    if (ctrDiffs[i] < thresh) {
      if (runStart === null) runStart = i;
    } else if (runStart !== null) {
      const length = i - runStart;
      if (length > maxStaticRun) {
        deadStopRuns.push({
          start_sample: runStart,
          end_sample: i,
          length_samples: length,
          start_sec: roundN(runStart / sampleFps, 2),
          end_sec: roundN(i / sampleFps, 2),
        });
      }
      runStart = null;
    }
  }
  if (runStart !== null) {
    const length = ctrDiffs.length - runStart;
    if (length > maxStaticRun) {
      deadStopRuns.push({
        start_sample: runStart,
        end_sample: ctrDiffs.length,
        length_samples: length,
        start_sec: roundN(runStart / sampleFps, 2),
        end_sec: roundN(ctrDiffs.length / sampleFps, 2),
      });
    }
  }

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
        blackFlashes.push({
          sample: i,
          sec: roundN(i / sampleFps, 2),
          luma: roundN(fullLuma[i], 2),
        });
      }
    }
  }

  // Beat-to-Motion correlation against strongBeatFrames (within +/- 0.12s window)
  let beatSyncCorrelation: number | null = null;
  if (opts.beatSyncPath && fs.existsSync(opts.beatSyncPath)) {
    const bs = JSON.parse(fs.readFileSync(opts.beatSyncPath, 'utf8')) as BeatSyncReport;
    const beats = bs.strongBeatFrames?.length ? bs.strongBeatFrames : bs.onsetFrames;
    if (beats && beats.length > 0) {
      const motionPeaksSec: number[] = [];
      for (let i = 1; i < fullDiffs.length - 1; i++) {
        const d = fullDiffs[i];
        const isPeak = d > Math.max(0.25, fullStats.mean_diff * 0.45) && d >= fullDiffs[i - 1] && d >= fullDiffs[i + 1];
        const isImpulse = Math.abs(fullDiffs[i + 1] - d) > Math.max(0.22, fullStats.mean_diff * 0.24);
        if (isPeak || isImpulse) {
          motionPeaksSec.push(i / sampleFps);
        }
      }
      let hits = 0;
      for (const bf of beats) {
        const bSec = bf / Math.max(1, bs.fps || 60);
        if (motionPeaksSec.some((mp) => Math.abs(mp - bSec) <= 0.15)) {
          hits++;
        }
      }
      beatSyncCorrelation = roundN(hits / beats.length, 4);
    }
  }

  // Compute transparent 0-100 Open-Mograph Quality Score
  const centerFlow = roundN(
    clamp(
      30 *
        (1 - clamp(centerStats.near_static_pct / 40, 0, 1)) *
        clamp(centerStats.mean_diff / 1.4, 0.35, 1),
      0,
      30
    ),
    1
  );
  const jerkRatio = centerStats.mean_jerk / Math.max(0.35, centerStats.mean_diff);
  const continuity = roundN(
    clamp(25 - deadStopRuns.length * 7 - Math.max(0, jerkRatio - 1.4) * 3.5, 0, 25),
    1
  );
  const beatSyncScore = roundN(
    beatSyncCorrelation !== null
      ? clamp(20 * Math.min(1, beatSyncCorrelation / 0.55), 0, 20)
      : clamp(14 + 6 * Math.min(1, centerStats.mean_diff / 2.5), 0, 20),
    1
  );
  const hygiene = roundN(
    clamp(15 - blackFlashes.length * 8 - edgeBleeds.length * 8, 0, 15),
    1
  );
  const avgStd = sumFrameStd / nFrames;
  const contrast = roundN(clamp((avgStd / 28) * 10, 0, 10), 1);
  const score = Math.round(clamp(centerFlow + continuity + beatSyncScore + hygiene + contrast, 0, 100));

  const passed =
    deadStopRuns.length === 0 &&
    blackFlashes.length === 0 &&
    edgeBleeds.length === 0 &&
    score >= minScore;

  return {
    video: videoPath,
    sample_fps: sampleFps,
    samples: nFrames,
    thresh,
    max_static_run: maxStaticRun,
    full_frame: fullStats,
    center_crop: centerStats,
    dead_stop_runs: deadStopRuns,
    black_flashes: blackFlashes,
    edge_bleeds: edgeBleeds,
    beat_sync_correlation: beatSyncCorrelation,
    score,
    score_breakdown: {
      center_flow: centerFlow,
      continuity,
      beat_sync: beatSyncScore,
      hygiene,
      contrast,
    },
    status: passed ? 'PASS' : 'FAIL',
  };
};

export const formatQaReport = (report: QaReport, centerRatio = 0.5): string => {
  const lines = [
    `=== open-mograph QA Audit [${report.status}] | Score: ${report.score}/100 ===`,
    `Video: ${report.video} (${report.samples} samples @ ${report.sample_fps} fps)`,
    `FULL FRAME         : mean_diff=${report.full_frame.mean_diff.toFixed(3)}, near_static=${report.full_frame.near_static_pct.toFixed(2)}%, mean_jerk=${report.full_frame.mean_jerk.toFixed(3)}`,
    `CENTER (${Math.round(centerRatio * 100)}%x${Math.round(centerRatio * 100)}%) : mean_diff=${report.center_crop.mean_diff.toFixed(3)}, near_static=${report.center_crop.near_static_pct.toFixed(2)}%, mean_jerk=${report.center_crop.mean_jerk.toFixed(3)}`,
    `Dead-stop runs (>${report.max_static_run} samples): ${report.dead_stop_runs.length}`,
    `Black flashes      : ${report.black_flashes.length}`,
    `Edge bleeds        : ${report.edge_bleeds.length}`,
    `Beat-sync corr     : ${report.beat_sync_correlation !== null ? `${Math.round(report.beat_sync_correlation * 100)}%` : 'N/A (no beat-sync file)'}`,
    `Score breakdown    : flow=${report.score_breakdown.center_flow}/30, continuity=${report.score_breakdown.continuity}/25, beat=${report.score_breakdown.beat_sync}/20, hygiene=${report.score_breakdown.hygiene}/15, contrast=${report.score_breakdown.contrast}/10`,
  ];
  return lines.join('\n');
};
