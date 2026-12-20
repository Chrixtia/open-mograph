#!/usr/bin/env python3
"""
Synthesize a crisp 15.5-second 128 BPM modern commercial soundtrack (punchy kick,
tight transient clap, 16th-note pulse, warm sub chord) via pure NumPy + FFmpeg,
and extract 60 fps beat-sync JSON via open_mograph_cli.py.
"""

import argparse
import os
import subprocess
import sys
from pathlib import Path

import numpy as np


def synthesize_beat(out_mp3: str, duration_sec: float = 15.5, bpm: float = 128.0, sr: int = 44100) -> None:
    n = int(round(duration_sec * sr))
    audio = np.zeros(n, dtype=np.float64)

    beat_dur = 60.0 / bpm
    total_beats = int(duration_sec / beat_dur) + 1
    rng = np.random.default_rng(77)

    # Clean minimal editorial chord progression (warm sub-bass + upper Rhodes-like sine cluster)
    chords = [
        [110.0, 220.0, 261.63, 329.63],   # Am
        [87.31, 174.61, 220.0, 261.63],   # Fmaj7
        [98.0, 196.0, 246.94, 293.66],    # G6
        [82.41, 164.81, 196.0, 246.94],   # Em7
    ]

    for b in range(total_beats):
        s_idx = int(round(b * beat_dur * sr))
        if s_idx >= n:
            break

        # 1. Tight commercial kick
        k_len = min(int(0.24 * sr), n - s_idx)
        kt = np.arange(k_len, dtype=np.float64) / sr
        freq_env = 44.0 + 145.0 * np.exp(-kt * 36.0)
        phase = 2.0 * np.pi * np.cumsum(freq_env) / sr
        kick = np.sin(phase) * np.exp(-kt * 12.5) * 0.64
        audio[s_idx : s_idx + k_len] += kick

        # 2. Tight clap/rim transient on beats 1 & 3
        if b % 2 == 1:
            c_len = min(int(0.14 * sr), n - s_idx)
            ct = np.arange(c_len, dtype=np.float64) / sr
            noise = rng.normal(0.0, 1.0, size=c_len)
            rim = np.sin(2.0 * np.pi * 240.0 * ct) * np.exp(-ct * 28.0)
            clap = (noise * np.exp(-ct * 26.0) * 0.24) + rim * 0.20
            audio[s_idx : s_idx + c_len] += clap

        # 3. Crisp 8th-note hats
        for sub in (0.0, 0.5):
            h_idx = int(round((b + sub) * beat_dur * sr))
            if h_idx < n:
                h_len = min(int(0.05 * sr), n - h_idx)
                ht = np.arange(h_len, dtype=np.float64) / sr
                hat = np.diff(rng.normal(0.0, 1.0, size=h_len), prepend=0.0)
                hat *= np.exp(-ht * 74.0) * (0.06 if sub == 0 else 0.12)
                audio[h_idx : h_idx + h_len] += hat

        # 4. Warm sidechained chord pulse on bar downbeats
        if b % 4 == 0 or b % 4 == 2:
            bar_idx = (b // 4) % len(chords)
            freqs = chords[bar_idx]
            p_len = min(int(beat_dur * 1.9 * sr), n - s_idx)
            pt = np.arange(p_len, dtype=np.float64) / sr
            sidechain = 1.0 - np.exp(-pt * 15.0)
            decay = np.exp(-pt * 1.7)
            pad = np.zeros(p_len, dtype=np.float64)
            for f0 in freqs:
                pad += np.sin(2.0 * np.pi * f0 * pt) + 0.22 * np.sin(2.0 * np.pi * (f0 * 2.0) * pt)
            audio[s_idx : s_idx + p_len] += (pad / len(freqs)) * sidechain * decay * 0.24

    # Smooth loop-friendly tail fade over last 0.25s
    fade_len = min(int(0.25 * sr), n)
    audio[-fade_len:] *= np.linspace(1.0, 0.0, fade_len)
    audio = np.tanh(audio * 1.15) * 0.86

    pcm16 = np.clip(audio * 32767.0, -32767.0, 32767.0).astype("<i2")
    os.makedirs(os.path.dirname(os.path.abspath(out_mp3)), exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(sr),
            "-ac",
            "1",
            "-i",
            "-",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            out_mp3,
        ],
        input=pcm16.tobytes(),
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--if-missing", action="store_true", help="Keep an existing soundtrack.")
    args = parser.parse_args()
    showcase_dir = Path(__file__).resolve().parent.parent
    out_mp3 = showcase_dir / "public" / "demo-beat.mp3"
    if args.if_missing and out_mp3.is_file():
        return
    out_json = showcase_dir / "out" / "beat-sync.json"
    cli_path = showcase_dir.parent / "skills" / "open-mograph" / "scripts" / "open_mograph_cli.py"

    synthesize_beat(str(out_mp3), duration_sec=15.5, bpm=128.0)
    subprocess.run(
        [
            sys.executable,
            str(cli_path),
            "audio",
            str(out_mp3),
            str(out_mp3),
            str(out_json),
            "--fps",
            "60",
        ],
        check=True,
    )


if __name__ == "__main__":
    main()
