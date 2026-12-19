#!/usr/bin/env python3
"""Original flagship score for ONE SHAPE. EVERY STUDIO.

120 BPM, A minor, 14 seconds, 48 kHz stereo WAV. Pure standard library:
no samples, no external assets, deterministic (seeded noise only).

Arrangement arc over seven 2-second bars (Am F C G Am F Am):
intro pulse -> bass and hats -> arp and claps -> full groove ->
build with riser -> sparse resolve on the wordmark.

Usage: python3 gen_flagship_music.py [out.wav]
Default output: showcase/out/flagship-music.wav (relative to this script).
"""

import math
import random
import struct
import sys
import wave
from pathlib import Path

SR = 48000
DURATION = 14.0
BPM = 120.0
BEAT = 60.0 / BPM  # 0.5s; one bar = 2s; cue anchors land on beats
N = int(SR * DURATION)

# A minor progression, one chord per bar: (root Hz, chord tones Hz)
CHORDS = [
    (55.00, [220.00, 261.63, 329.63]),   # Am
    (43.65, [174.61, 220.00, 261.63]),   # F
    (65.41, [261.63, 329.63, 392.00]),   # C
    (49.00, [196.00, 246.94, 293.66]),   # G
    (55.00, [220.00, 261.63, 329.63]),   # Am
    (43.65, [174.61, 220.00, 261.63]),   # F
    (55.00, [220.00, 261.63, 329.63, 440.00]),  # Am resolve
]
# A-minor pentatonic arp figure (semitone offsets from A4), 8th notes.
ARP = [0, 3, 7, 12, 10, 7, 3, 7]

left = [0.0] * N
right = [0.0] * N
rng = random.Random(20261219)


def add(start_sec: float, samples: list[float], gain: float = 1.0, pan: float = 0.0) -> None:
    """Mix mono samples at a time offset with equal-power-ish pan."""
    start = int(start_sec * SR)
    lg = gain * math.sqrt(max(0.0, 1.0 - pan))
    rg = gain * math.sqrt(max(0.0, 1.0 + pan))
    for i, value in enumerate(samples):
        idx = start + i
        if 0 <= idx < N:
            left[idx] += value * lg
            right[idx] += value * rg


def tone(freq: float, dur: float, decay: float, harmonics=(1.0, 0.28, 0.1)) -> list[float]:
    n = int(dur * SR)
    out = []
    for i in range(n):
        t = i / SR
        env = math.exp(-t * decay) * min(1.0, t * 400.0)
        out.append(env * sum(h * math.sin(2 * math.pi * freq * (k + 1) * t)
                             for k, h in enumerate(harmonics)))
    return out


def kick() -> list[float]:
    n = int(0.26 * SR)
    out, phase = [], 0.0
    for i in range(n):
        t = i / SR
        freq = 42.0 + 150.0 * math.exp(-t * 34.0)
        phase += 2 * math.pi * freq / SR
        out.append(math.sin(phase) * math.exp(-t * 11.0))
    return out


def noise_burst(dur: float, decay: float, bright: float) -> list[float]:
    n = int(dur * SR)
    out, prev = [], 0.0
    for i in range(n):
        t = i / SR
        white = rng.uniform(-1.0, 1.0)
        hp = white - prev
        prev = white
        out.append((bright * hp + (1 - bright) * white) * math.exp(-t * decay))
    return out


def pad(freqs: list[float], dur: float) -> tuple[list[float], list[float]]:
    n = int(dur * SR)
    l_out, r_out = [], []
    for i in range(n):
        t = i / SR
        attack = min(1.0, t / 0.45)
        release = min(1.0, max(0.0, (dur - t) / 0.6))
        env = attack * release * (0.82 + 0.18 * math.sin(2 * math.pi * 0.25 * t))
        l_val = sum(math.sin(2 * math.pi * f * 0.999 * t) for f in freqs) / len(freqs)
        r_val = sum(math.sin(2 * math.pi * f * 1.001 * t) for f in freqs) / len(freqs)
        l_out.append(env * l_val)
        r_out.append(env * r_val)
    return l_out, r_out


def mix_stereo(start_sec: float, l_samples: list[float], r_samples: list[float], gain: float) -> None:
    start = int(start_sec * SR)
    for i in range(min(len(l_samples), len(r_samples))):
        idx = start + i
        if 0 <= idx < N:
            left[idx] += l_samples[i] * gain
            right[idx] += r_samples[i] * gain


KICK = kick()
CLAP = [a + 0.6 * b for a, b in zip(noise_burst(0.16, 24.0, 0.55), tone(210.0, 0.16, 30.0, (1.0,)))]
HAT = noise_burst(0.055, 85.0, 0.92)
HAT_OPEN = noise_burst(0.22, 16.0, 0.92)

for bar, (root, chord) in enumerate(CHORDS):
    bar_start = bar * 4 * BEAT
    final_bar = bar == len(CHORDS) - 1
    energy = [0.55, 0.75, 0.9, 1.0, 1.0, 0.92, 0.5][bar]

    pad_l, pad_r = pad(chord, 2.05)
    mix_stereo(bar_start, pad_l, pad_r, 0.16 * energy + (0.05 if final_bar else 0.0))

    for beat in range(4):
        t = bar_start + beat * BEAT
        if not final_bar or beat == 0:
            add(t, KICK, 0.72 * energy)
        if bar >= 2 and not final_bar and beat in (1, 3):
            add(t, CLAP, 0.34 * energy, pan=0.06)
        # Bass: root pulse on beats, octave lift on the offbeat from bar 2.
        if bar >= 1 and not final_bar:
            add(t, tone(root * 2, 0.42, 7.0, (1.0, 0.35)), 0.34 * energy)
            add(t + BEAT / 2, tone(root * 4, 0.2, 12.0, (1.0, 0.2)), 0.13 * energy)
        if final_bar and beat == 0:
            add(t, tone(root * 2, 1.8, 1.8, (1.0, 0.3, 0.12)), 0.3)

    if bar >= 1 and not final_bar:
        for eighth in range(8):
            t = bar_start + eighth * BEAT / 2
            add(t, HAT_OPEN if eighth == 7 and bar in (3, 5) else HAT,
                (0.16 if eighth % 2 else 0.09) * energy, pan=0.18 if eighth % 2 else -0.12)

    if 2 <= bar <= 5:
        for eighth, semis in enumerate(ARP):
            freq = 440.0 * (2 ** (semis / 12.0))
            add(bar_start + eighth * BEAT / 2,
                tone(freq, 0.34, 10.0, (1.0, 0.22, 0.06)),
                0.13 * energy, pan=-0.3 + 0.6 * (eighth / 7))

# Riser into the 12s lock, then a soft resolve chime figure.
riser_n = int(1.0 * SR)
riser = []
prev = 0.0
for i in range(riser_n):
    t = i / SR
    white = rng.uniform(-1.0, 1.0)
    hp = white - prev
    prev = white
    riser.append(hp * (t ** 2) * 0.5)
add(11.0, riser, 0.32)
for j, semis in enumerate([0, 3, 7, 12]):
    add(12.0 + j * 0.25, tone(440.0 * (2 ** (semis / 12.0)), 0.9, 4.5, (1.0, 0.18)),
        0.1, pan=-0.2 + j * 0.13)

# Master: gentle saturation, peak normalize, short fades.
peak = 0.0
for i in range(N):
    fade = min(1.0, i / (0.005 * SR), max(0.0, (N - i) / (0.35 * SR)))
    left[i] = math.tanh(left[i] * 1.12) * fade
    right[i] = math.tanh(right[i] * 1.12) * fade
    peak = max(peak, abs(left[i]), abs(right[i]))
scale = 0.89 / peak if peak > 0 else 1.0

out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else (
    Path(__file__).resolve().parent.parent / 'out' / 'flagship-music.wav'
)
out_path.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(out_path), 'wb') as wav:
    wav.setnchannels(2)
    wav.setsampwidth(2)
    wav.setframerate(SR)
    frames = bytearray()
    for l_val, r_val in zip(left, right):
        frames += struct.pack(
            '<hh',
            int(max(-1.0, min(1.0, l_val * scale)) * 32767),
            int(max(-1.0, min(1.0, r_val * scale)) * 32767),
        )
    wav.writeframes(bytes(frames))
print(f'wrote {out_path} ({DURATION:.0f}s, {BPM:.0f} BPM, A minor, {SR} Hz stereo)')
