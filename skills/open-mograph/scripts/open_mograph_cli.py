#!/usr/bin/env python3
"""
open-mograph Audio Beat-Sync, Dissection & Anti-PowerPoint QA CLI.
Zero heavy ML dependencies: requires only `ffmpeg`, `ffprobe`, and `numpy`.

Subcommands:
  audio   <input> <out_mp3> <out_json> [--fps 60]
  sheet   <video> <out_png> [--fps 2] [--cols 8] [--rows 6] [--start 0] [--duration 0]
  qa      <video> [--fps 15] [--center 0.5] [--thresh 0.15] [--max-static-run 6] [--strict] [--json]
  mux     <video_in> <audio_in> <out_mp4>
  gif     <video_in> <out_gif> [--width 800] [--fps 24] [--max-mb 8.0]
  dissect <ref_video> <out_dir> [--fps 60]
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np


def _ffmpeg_has_filter(name: str) -> bool:
    try:
        res = subprocess.run(
            ["ffmpeg", "-hide_banner", "-filters"],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            check=True,
        )
        return f" {name} " in res.stdout
    except Exception:
        return False


def _has_audio_stream(media_path: str) -> bool:
    res = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "a:0",
            "-show_entries",
            "stream=codec_type",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            media_path,
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
    )
    return res.returncode == 0 and "audio" in res.stdout.strip()


def _estimate_bpm(onset_env: np.ndarray, fps: int) -> float:
    if len(onset_env) < fps * 2:
        return 120.0
    env = onset_env - np.mean(onset_env)
    if np.max(np.abs(env)) < 1e-6:
        return 120.0
    ac = np.correlate(env, env, mode="full")[len(env) - 1 :]
    min_bpm, max_bpm = 70.0, 185.0
    min_lag = max(1, int(round((60.0 / max_bpm) * fps)))
    max_lag = min(len(ac) - 1, int(round((60.0 / min_bpm) * fps)))
    if max_lag <= min_lag:
        return 120.0
    best_lag = min_lag + int(np.argmax(ac[min_lag : max_lag + 1]))
    bpm = 60.0 * fps / max(1, best_lag)
    # Fold into intuitive 85-170 range
    while bpm < 85.0:
        bpm *= 2.0
    while bpm > 170.0:
        bpm /= 2.0
    return round(float(bpm), 2)


def _pick_peaks(
    signal: np.ndarray,
    fps: int,
    min_spacing_sec: float,
    z_thresh: float,
    abs_floor: float = 0.12,
) -> List[int]:
    n = len(signal)
    if n < 3:
        return []
    win = max(5, int(round(fps * 0.45)))
    min_dist = max(1, int(round(fps * min_spacing_sec)))
    peaks: List[int] = []
    last_peak = -min_dist
    for i in range(1, n - 1):
        if signal[i] < abs_floor:
            continue
        if not (signal[i] >= signal[i - 1] and signal[i] > signal[i + 1]):
            continue
        lo = max(0, i - win)
        hi = min(n, i + win + 1)
        local = signal[lo:hi]
        thresh = float(np.mean(local) + z_thresh * np.std(local))
        if signal[i] >= thresh and (i - last_peak) >= min_dist:
            peaks.append(i)
            last_peak = i
    return peaks


def cmd_audio(input_path: str, out_mp3: str, out_json: str, fps: int = 60) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_mp3)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(out_json)), exist_ok=True)

    in_abs = os.path.abspath(input_path)
    out_abs = os.path.abspath(out_mp3)
    if in_abs != out_abs:
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                input_path,
                "-vn",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "192k",
                out_mp3,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    sr = 22050
    proc = subprocess.run(
        ["ffmpeg", "-i", out_mp3, "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        check=True,
    )
    samples = np.frombuffer(proc.stdout, dtype=np.float32)
    if len(samples) == 0:
        raise RuntimeError(f"Decoded 0 audio samples from {out_mp3}")

    step = max(1, int(round(sr / fps)))
    n_frames = max(1, len(samples) // step)
    n_fft = 1024
    window = np.hanning(n_fft).astype(np.float32)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)

    bass_mask = (freqs >= 20.0) & (freqs < 150.0)
    mid_mask = (freqs >= 150.0) & (freqs < 2500.0)
    high_mask = (freqs >= 2500.0) & (freqs <= 11000.0)

    rms = np.zeros(n_frames, dtype=np.float32)
    bass = np.zeros(n_frames, dtype=np.float32)
    mid = np.zeros(n_frames, dtype=np.float32)
    high = np.zeros(n_frames, dtype=np.float32)
    flux = np.zeros(n_frames, dtype=np.float32)
    prev_mag = None

    for i in range(n_frames):
        center = i * step + step // 2
        start = center - n_fft // 2
        end = start + n_fft
        if start < 0 or end > len(samples):
            chunk = np.zeros(n_fft, dtype=np.float32)
            s_clamped = max(0, start)
            e_clamped = min(len(samples), end)
            if e_clamped > s_clamped:
                offset = s_clamped - start
                chunk[offset : offset + (e_clamped - s_clamped)] = samples[s_clamped:e_clamped]
        else:
            chunk = samples[start:end]

        frame_slice = samples[i * step : min(len(samples), (i + 1) * step)]
        rms[i] = float(np.sqrt(np.mean(frame_slice**2))) if len(frame_slice) else 0.0

        mag = np.abs(np.fft.rfft(chunk * window))
        bass[i] = float(np.sqrt(np.mean(mag[bass_mask] ** 2))) if np.any(bass_mask) else 0.0
        mid[i] = float(np.sqrt(np.mean(mag[mid_mask] ** 2))) if np.any(mid_mask) else 0.0
        high[i] = float(np.sqrt(np.mean(mag[high_mask] ** 2))) if np.any(high_mask) else 0.0

        if prev_mag is not None:
            diff = mag - prev_mag
            flux[i] = float(np.sum(np.maximum(0.0, diff)))
        prev_mag = mag

    def _norm(arr: np.ndarray) -> np.ndarray:
        peak = float(np.max(arr)) if len(arr) else 1.0
        return np.clip(arr / max(peak, 1e-6), 0.0, 1.0)

    rms_n = _norm(rms)
    bass_n = _norm(bass)
    mid_n = _norm(mid)
    high_n = _norm(high)
    flux_n = _norm(flux)

    combined_onset = np.clip(0.65 * flux_n + 0.35 * np.maximum(0.0, np.diff(bass_n, prepend=bass_n[0])), 0.0, 1.0)
    combined_onset = _norm(combined_onset)

    onset_frames = _pick_peaks(combined_onset, fps, min_spacing_sec=0.14, z_thresh=1.15, abs_floor=0.14)
    strong_beat_frames = _pick_peaks(
        0.55 * combined_onset + 0.45 * bass_n, fps, min_spacing_sec=0.28, z_thresh=1.4, abs_floor=0.28
    )
    bpm = _estimate_bpm(combined_onset, fps)

    payload = {
        "fps": fps,
        "frames": int(n_frames),
        "durationSec": round(float(n_frames / fps), 3),
        "bpm": bpm,
        "rms": [round(float(v), 4) for v in rms_n],
        "bass": [round(float(v), 4) for v in bass_n],
        "mid": [round(float(v), 4) for v in mid_n],
        "high": [round(float(v), 4) for v in high_n],
        "onsetStrength": [round(float(v), 4) for v in combined_onset],
        "onsetFrames": onset_frames,
        "strongBeatFrames": strong_beat_frames,
    }
    with open(out_json, "w") as f:
        json.dump(payload, f)

    print(
        f"Saved {out_mp3} & {out_json} ({n_frames} frames @ {fps} fps, "
        f"~{bpm} BPM, {len(onset_frames)} onsets, {len(strong_beat_frames)} strong beats)"
    )


def cmd_sheet(
    video_path: str,
    out_png: str,
    fps: float = 2.0,
    cols: int = 8,
    rows: int = 6,
    start: float = 0.0,
    duration: float = 0.0,
) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    has_drawtext = _ffmpeg_has_filter("drawtext")
    filters = [f"fps={fps}", "scale=320:-1"]
    if has_drawtext:
        filters.append(
            "drawtext=text='%{pts\\:hms} | f=%{n}':x=6:y=6:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.65"
        )
    filters.append(f"tile={cols}x{rows}")
    vf = ",".join(filters)

    cmd = ["ffmpeg", "-y"]
    if start > 0:
        cmd.extend(["-ss", f"{start:.3f}"])
    if duration > 0:
        cmd.extend(["-t", f"{duration:.3f}"])
    cmd.extend(["-i", video_path, "-vf", vf, "-frames:v", "1", out_png])

    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"Saved contact sheet: {out_png} (fps={fps}, grid={cols}x{rows})")


def _compute_motion_stats(frames: np.ndarray, thresh: float) -> Dict[str, float]:
    if len(frames) < 2:
        return {"mean_diff": 0.0, "near_static_pct": 100.0, "mean_jerk": 0.0}
    diffs = np.mean(np.abs(frames[1:] - frames[:-1]), axis=(1, 2))
    near_static_pct = float(np.mean(diffs < thresh) * 100.0)
    jerk = float(np.mean(np.abs(np.diff(diffs, n=2)))) if len(diffs) > 2 else 0.0
    return {
        "mean_diff": round(float(np.mean(diffs)), 4),
        "near_static_pct": round(near_static_pct, 2),
        "mean_jerk": round(jerk, 4),
    }


def cmd_qa(
    video_path: str,
    sample_fps: float = 15.0,
    center_ratio: float = 0.5,
    thresh: float = 0.15,
    max_static_run: int = 6,
    strict: bool = False,
    as_json: bool = False,
    beat_sync_path: Optional[str] = None,
    min_score: int = 80,
) -> None:
    size = 160
    vf = f"fps={sample_fps},scale={size}:{size},format=gray"
    proc = subprocess.run(
        ["ffmpeg", "-i", video_path, "-vf", vf, "-f", "rawvideo", "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        check=True,
    )
    raw = np.frombuffer(proc.stdout, dtype=np.uint8)
    n_frames = len(raw) // (size * size)
    if n_frames < 2:
        raise RuntimeError(f"Too few frames decoded from {video_path}")
    frames = raw[: n_frames * size * size].reshape(n_frames, size, size).astype(np.float32)

    margin = int(size * (1.0 - center_ratio) / 2.0)
    center_frames = frames[:, margin : size - margin, margin : size - margin]

    full_stats = _compute_motion_stats(frames, thresh)
    center_stats = _compute_motion_stats(center_frames, thresh)

    # 1. Dead-stop run detection on center crop
    ctr_diffs = np.mean(np.abs(center_frames[1:] - center_frames[:-1]), axis=(1, 2))
    full_diffs = np.mean(np.abs(frames[1:] - frames[:-1]), axis=(1, 2))
    dead_stop_runs: List[Dict[str, Any]] = []
    run_start = None
    for i, d in enumerate(ctr_diffs):
        if d < thresh:
            if run_start is None:
                run_start = i
        else:
            if run_start is not None:
                length = i - run_start
                if length > max_static_run:
                    dead_stop_runs.append(
                        {
                            "start_sample": run_start,
                            "end_sample": i,
                            "length_samples": length,
                            "start_sec": round(run_start / sample_fps, 2),
                            "end_sec": round(i / sample_fps, 2),
                        }
                    )
                run_start = None
    if run_start is not None:
        length = len(ctr_diffs) - run_start
        if length > max_static_run:
            dead_stop_runs.append(
                {
                    "start_sample": run_start,
                    "end_sample": len(ctr_diffs),
                    "length_samples": length,
                    "start_sec": round(run_start / sample_fps, 2),
                    "end_sec": round(len(ctr_diffs) / sample_fps, 2),
                }
            )

    # 2. Black-flash detection
    full_luma = np.mean(frames, axis=(1, 2))
    black_flashes: List[Dict[str, Any]] = []
    for i in range(1, n_frames - 1):
        if full_luma[i] < 8.0:
            prev_max = float(np.max(full_luma[max(0, i - 3) : i]))
            next_max = float(np.max(full_luma[i + 1 : min(n_frames, i + 4)]))
            if prev_max > 40.0 and next_max > 40.0:
                black_flashes.append(
                    {
                        "sample": i,
                        "sec": round(i / sample_fps, 2),
                        "luma": round(float(full_luma[i]), 2),
                    }
                )

    # 3. Asymmetric edge-bleed detection
    edge_bleeds: List[Dict[str, Any]] = []
    ctr_luma = np.mean(center_frames, axis=(1, 2))
    for i in range(n_frames):
        if ctr_luma[i] <= 35.0:
            continue
        strips = [
            frames[i, :4, :],
            frames[i, -4:, :],
            frames[i, :, :4],
            frames[i, :, -4:],
        ]
        means = [float(np.mean(s)) for s in strips]
        stds = [float(np.std(s)) for s in strips]
        min_idx = int(np.argmin(means))
        max_mean = max(means)
        if means[min_idx] < 3.5 and stds[min_idx] < 1.5 and max_mean > 25.0:
            edge_bleeds.append(
                {
                    "sample": i,
                    "sec": round(i / sample_fps, 2),
                    "min_edge_luma": round(means[min_idx], 2),
                    "max_edge_luma": round(max_mean, 2),
                }
            )

    # 4. Beat-to-motion correlation & 0-100 Open-Mograph Score
    beat_sync_correlation: Optional[float] = None
    if beat_sync_path and os.path.exists(beat_sync_path):
        bs = json.loads(Path(beat_sync_path).read_text())
        beats = bs.get("strongBeatFrames") or bs.get("onsetFrames") or []
        if beats:
            motion_peaks_sec = [
                i / sample_fps
                for i in range(1, len(full_diffs) - 1)
                if (
                    (
                        full_diffs[i] > max(0.25, full_stats["mean_diff"] * 0.45)
                        and full_diffs[i] >= full_diffs[i - 1]
                        and full_diffs[i] >= full_diffs[i + 1]
                    )
                    or abs(full_diffs[i + 1] - full_diffs[i]) > max(0.22, full_stats["mean_diff"] * 0.24)
                )
            ]
            bs_fps = max(1, int(bs.get("fps", 60)))
            hits = sum(
                1
                for bf in beats
                if any(abs(mp - bf / bs_fps) <= 0.15 for mp in motion_peaks_sec)
            )
            beat_sync_correlation = round(hits / len(beats), 4)

    center_flow = round(
        float(
            np.clip(
                30.0
                * (1.0 - np.clip(center_stats["near_static_pct"] / 40.0, 0.0, 1.0))
                * np.clip(center_stats["mean_diff"] / 1.4, 0.35, 1.0),
                0.0,
                30.0,
            )
        ),
        1,
    )
    jerk_ratio = center_stats["mean_jerk"] / max(0.35, center_stats["mean_diff"])
    continuity = round(
        float(np.clip(25.0 - len(dead_stop_runs) * 7.0 - max(0.0, jerk_ratio - 1.4) * 3.5, 0.0, 25.0)),
        1,
    )
    beat_score = round(
        float(
            np.clip(20.0 * min(1.0, beat_sync_correlation / 0.55), 0.0, 20.0)
            if beat_sync_correlation is not None
            else np.clip(14.0 + 6.0 * min(1.0, center_stats["mean_diff"] / 2.5), 0.0, 20.0)
        ),
        1,
    )
    hygiene = round(float(np.clip(15.0 - len(black_flashes) * 8.0 - len(edge_bleeds) * 8.0, 0.0, 15.0)), 1)
    avg_std = float(np.mean(np.std(frames, axis=(1, 2))))
    contrast = round(float(np.clip((avg_std / 28.0) * 10.0, 0.0, 10.0)), 1)
    score = int(round(float(np.clip(center_flow + continuity + beat_score + hygiene + contrast, 0.0, 100.0))))

    passed = (
        len(dead_stop_runs) == 0
        and len(black_flashes) == 0
        and len(edge_bleeds) == 0
        and score >= min_score
    )

    report = {
        "video": video_path,
        "sample_fps": sample_fps,
        "samples": n_frames,
        "thresh": thresh,
        "max_static_run": max_static_run,
        "full_frame": full_stats,
        "center_crop": center_stats,
        "dead_stop_runs": dead_stop_runs,
        "black_flashes": black_flashes,
        "edge_bleeds": edge_bleeds,
        "beat_sync_correlation": beat_sync_correlation,
        "score": score,
        "score_breakdown": {
            "center_flow": center_flow,
            "continuity": continuity,
            "beat_sync": beat_score,
            "hygiene": hygiene,
            "contrast": contrast,
        },
        "status": "PASS" if passed else "FAIL",
    }

    if as_json:
        print(json.dumps(report, indent=2))
    else:
        print(f"=== open-mograph QA Audit [{report['status']}] | Score: {score}/100 ===")
        print(f"Video: {video_path} ({n_frames} samples @ {sample_fps:g} fps)")
        print(
            f"FULL FRAME         : mean_diff={full_stats['mean_diff']:.3f}, "
            f"near_static={full_stats['near_static_pct']:.2f}%, mean_jerk={full_stats['mean_jerk']:.3f}"
        )
        print(
            f"CENTER ({int(center_ratio*100)}%x{int(center_ratio*100)}%) : "
            f"mean_diff={center_stats['mean_diff']:.3f}, "
            f"near_static={center_stats['near_static_pct']:.2f}%, mean_jerk={center_stats['mean_jerk']:.3f}"
        )
        print(f"Dead-stop runs (>{max_static_run} samples): {len(dead_stop_runs)}")
        for r in dead_stop_runs[:5]:
            print(f"  - {r['start_sec']}s -> {r['end_sec']}s ({r['length_samples']} samples)")
        print(f"Black flashes      : {len(black_flashes)}")
        print(f"Edge bleeds        : {len(edge_bleeds)}")
        corr_str = f"{round(beat_sync_correlation * 100)}%" if beat_sync_correlation is not None else "N/A"
        print(f"Beat-sync corr     : {corr_str}")

    if strict and not passed:
        sys.exit(1)


def cmd_mux(video_in: str, audio_in: str, out_mp4: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_mp4)), exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            video_in,
            "-i",
            audio_in,
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            out_mp4,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Muxed {video_in} + {audio_in} -> {out_mp4}")


def cmd_gif(
    video_in: str,
    out_gif: str,
    width: int = 800,
    fps: int = 24,
    max_mb: float = 8.0,
) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_gif)), exist_ok=True)
    ladder = [
        (width, fps, 256),
        (width, min(fps, 20), 192),
        (min(width, 720), min(fps, 18), 160),
    ]

    with tempfile.TemporaryDirectory() as tmpdir:
        palette_path = os.path.join(tmpdir, "palette.png")
        for w, f, colors in ladder:
            vf_base = f"fps={f},scale={w}:-1:flags=lanczos"
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    video_in,
                    "-vf",
                    f"{vf_base},palettegen=stats_mode=diff:max_colors={colors}",
                    palette_path,
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    video_in,
                    "-i",
                    palette_path,
                    "-lavfi",
                    f"{vf_base}[x];[x][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle",
                    "-loop",
                    "0",
                    out_gif,
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            size_mb = os.path.getsize(out_gif) / (1024 * 1024)
            if size_mb <= max_mb or (w, f, colors) == ladder[-1]:
                print(
                    f"Saved GIF: {out_gif} (width={w}px, fps={f}, colors={colors}, size={size_mb:.2f} MB)"
                )
                return


def cmd_dissect(ref_video: str, out_dir: str, fps: int = 60) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    probe = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_format",
            "-show_streams",
            "-of",
            "json",
            ref_video,
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    spec_path = out / "spec.json"
    spec_path.write_text(probe.stdout)
    print(f"Saved probe spec: {spec_path}")

    cmd_sheet(ref_video, str(out / "sheet_2fps.png"), fps=2.0, cols=8, rows=6)

    if _has_audio_stream(ref_video):
        cmd_audio(ref_video, str(out / "audio.mp3"), str(out / "beat_sync.json"), fps=fps)
    else:
        print("No audio stream detected; skipped audio extraction.")

    cmd_qa(ref_video, sample_fps=15.0, as_json=False)


def main() -> None:
    parser = argparse.ArgumentParser(description="open-mograph Audio, Dissection & QA CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_audio = sub.add_parser("audio", help="Extract audio MP3 and beat/3-band energy JSON")
    p_audio.add_argument("input")
    p_audio.add_argument("out_mp3")
    p_audio.add_argument("out_json")
    p_audio.add_argument("--fps", type=int, default=60)

    p_sheet = sub.add_parser("sheet", help="Generate tiled contact sheet")
    p_sheet.add_argument("video")
    p_sheet.add_argument("out_png")
    p_sheet.add_argument("--fps", type=float, default=2.0)
    p_sheet.add_argument("--cols", type=int, default=8)
    p_sheet.add_argument("--rows", type=int, default=6)
    p_sheet.add_argument("--start", type=float, default=0.0)
    p_sheet.add_argument("--duration", type=float, default=0.0)

    for sub_name in ("qa", "benchmark"):
        p_qa = sub.add_parser(sub_name, help="Run anti-PowerPoint motion & 0-100 benchmark QA checks")
        p_qa.add_argument("video")
        p_qa.add_argument("--fps", type=float, default=15.0)
        p_qa.add_argument("--center", type=float, default=0.5)
        p_qa.add_argument("--thresh", type=float, default=0.15)
        p_qa.add_argument("--max-static-run", type=int, default=6)
        p_qa.add_argument("--beat-sync", default=None)
        p_qa.add_argument("--min-score", type=int, default=80)
        p_qa.add_argument("--strict", action="store_true")
        p_qa.add_argument("--json", action="store_true")

    p_mux = sub.add_parser("mux", help="Safely mux H.264 video + audio track via ffmpeg")
    p_mux.add_argument("video_in")
    p_mux.add_argument("audio_in")
    p_mux.add_argument("out_mp4")

    p_gif = sub.add_parser("gif", help="Export 2-pass palette-dithered looping GIF for READMEs")
    p_gif.add_argument("video_in")
    p_gif.add_argument("out_gif")
    p_gif.add_argument("--width", type=int, default=800)
    p_gif.add_argument("--fps", type=int, default=24)
    p_gif.add_argument("--max-mb", type=float, default=8.0)

    p_dissect = sub.add_parser("dissect", help="One-shot reference breakdown")
    p_dissect.add_argument("ref_video")
    p_dissect.add_argument("out_dir")
    p_dissect.add_argument("--fps", type=int, default=60)

    args = parser.parse_args()
    if args.cmd == "audio":
        cmd_audio(args.input, args.out_mp3, args.out_json, fps=args.fps)
    elif args.cmd == "sheet":
        cmd_sheet(
            args.video,
            args.out_png,
            fps=args.fps,
            cols=args.cols,
            rows=args.rows,
            start=args.start,
            duration=args.duration,
        )
    elif args.cmd in ("qa", "benchmark"):
        cmd_qa(
            args.video,
            sample_fps=args.fps,
            center_ratio=args.center,
            thresh=args.thresh,
            max_static_run=args.max_static_run,
            strict=args.strict,
            as_json=args.json,
            beat_sync_path=args.beat_sync,
            min_score=args.min_score,
        )
    elif args.cmd == "mux":
        cmd_mux(args.video_in, args.audio_in, args.out_mp4)
    elif args.cmd == "gif":
        cmd_gif(
            args.video_in,
            args.out_gif,
            width=args.width,
            fps=args.fps,
            max_mb=args.max_mb,
        )
    elif args.cmd == "dissect":
        cmd_dissect(args.ref_video, args.out_dir, fps=args.fps)


if __name__ == "__main__":
    main()
