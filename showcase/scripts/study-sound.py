"""Three original stereo scores, timed in picture frames. Requires NumPy and FFmpeg."""

import json
import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out/studies/audio"
RATE, FPS, SECONDS = 48000, 60, 8
TAU = 2 * np.pi


def time(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def shape(t, attack, decay, fade=0.035):
    return (1 - np.exp(-t / attack)) * np.exp(-t / decay) * np.clip((t[-1] - t) / fade, 0, 1)


def noise(t, rng, low, high):
    # Smooth band limits leave space in the mix for the pitched instruments.
    f = np.fft.rfftfreq(len(t), 1 / RATE)
    band = 1 / ((1 + (low / np.maximum(f, 1)) ** 6) * (1 + (f / high) ** 6))
    signal = np.fft.irfft(np.fft.rfft(rng.standard_normal(len(t))) * band, n=len(t))
    return signal / max(signal.std(), 1e-8)


class Mix:
    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.dry = np.zeros((RATE * SECONDS, 2))
        self.wet = np.zeros_like(self.dry)

    def play(self, frame, signal, volume, pan=0, send=0.28):
        start = round(frame * RATE / FPS)
        tail = self.dry[start:start + len(signal)]
        angle = (pan + 1) * np.pi / 4
        spread = volume * signal[:len(tail), None] * np.array([np.cos(angle), np.sin(angle)])
        tail += spread
        self.wet[start:start + len(tail)] += send * spread

    def keys(self, frame, notes, volume, length=2.6, pan=0, wood=False):
        # Felt hammer and detuned partials. The wood mallets use two much
        # higher resonances, giving the infographic a different attack.
        t = time(length)
        for i, note in enumerate(notes):
            freq = hz(note)
            voice = np.zeros_like(t)
            harmonics = [(1, 1), (4, 0.31), (9.8, 0.09)] if wood else [
                (1, 1), (2.001, 0.46), (3.003, 0.23), (4.01, 0.11), (5.04, 0.061), (6.06, 0.035)
            ]
            for ratio, level in harmonics:
                phase = TAU * freq * ratio * t
                ringing = np.sin(phase) + np.sin(phase * 1.0016) * 0.48
                decay = length / (3.2 + ratio * 0.85)
                voice += ringing * level * shape(t, 0.0018 if wood else 0.004, decay)
            tap = noise(t, self.rng, 630, 3500) * shape(t, 0.0012, 0.011)
            position = np.clip(pan + (i - len(notes) / 2) * 0.135, -0.85, 0.85)
            self.play(frame + i * 0.6, voice + tap * 0.065, volume, position, 0.45)

    def strings(self, frame, notes, volume, length):
        t = time(length)
        sustain = shape(t, 0.39, 4.4, fade=0.9)
        for i, note in enumerate(notes):
            for side in [-1, 1]:
                phase = self.rng.uniform(0, TAU)
                pitch = hz(note) * (1 + side * 0.0025)
                vibrato = np.sin(TAU * (4.65 + 0.12 * i) * t + phase) * 0.13
                cycle = TAU * pitch * t + vibrato + phase
                voice = sum(np.sin(h * cycle) / h**1.72 for h in range(1, 8))
                self.play(frame, voice * sustain, volume, side * 0.64, 0.6)

    def export(self, name, room, fade):
        # A short stereo impulse with direct reflections and a diffuse tail.
        n = len(self.wet) * 2
        t = time(room)
        for side in range(2):
            response = noise(t, self.rng, 190, 4500) * shape(t, 0.044, room / 5)
            response[:int(RATE * 0.025)] = 0
            response /= np.sqrt(np.dot(response, response))
            for i, gain in enumerate([0.26, 0.19, 0.12]):
                response[int(RATE * (0.041 + 0.022 * i + 0.006 * side))] += gain
            wet = self.wet[:, side] * 0.8 + self.wet[:, 1 - side] * 0.2
            tail = np.fft.irfft(np.fft.rfft(response, n) * np.fft.rfft(wet, n), n)
            self.dry[:, side] += tail[:n // 2]
        self.dry[-round(fade * RATE):] *= np.linspace(1, 0, round(fade * RATE))[:, None] ** 1.4
        # Soft limiting before R128 loudness normalization, with AAC headroom.
        mix = np.tanh(1.35 * self.dry)
        raw = OUT / (name + "-mix.wav")
        with wave.open(str(raw), "wb") as audio:
            audio.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
            audio.writeframes((32767 * mix).round().astype("<i2").tobytes())
        filt = "loudnorm=I=-14:LRA=9:TP=-1.8"
        run = ["ffmpeg", "-y", "-hide_banner", "-i", str(raw), "-af"]
        analysis = subprocess.run(run + [filt + ":print_format=json", "-f", "null", "-"],
                                  stderr=subprocess.PIPE, check=True, text=True).stderr
        read = json.loads(analysis[analysis.rindex("{"):analysis.rindex("}") + 1])
        for tag in ["i", "tp", "lra", "thresh"]:
            filt += f":measured_{tag}={read['input_' + tag]}"
        filt += ":offset=" + read["target_offset"] + ":linear=true"
        subprocess.run(run + [filt, "-loglevel", "error", "-ar", str(RATE), "-c:a", "pcm_s24le",
                              str(OUT / (name + ".wav"))], check=True)


def nightjar():
    m = Mix(101)
    # D major, B minor, G major and a return to the first chord.
    for frame, chord, length in [
        (0, [38, 45, 54, 61, 64], 3.3), (150, [35, 42, 50, 57, 61], 3.3),
        (300, [31, 43, 50, 59, 66], 2.35), (396, [38, 45, 54, 61, 64], 1.7)
    ]:
        m.strings(frame, chord, 0.083, length)
        m.keys(frame, chord[:3], 0.103, length, -0.16)
    for frame, note, gain in [
        (0, 66, 0.19), (37.5, 69, 0.128), (75, 76, 0.14), (131, 73, 0.091),
        (150, 71, 0.18), (187.5, 66, 0.114), (225, 62, 0.122), (281, 64, 0.098),
        (300, 66, 0.2), (337, 69, 0.143), (375, 73, 0.108)
    ]:
        m.keys(frame, [note], gain, 2.9, (note - 66) / 30)
    m.keys(396, [62, 69, 74, 78], 0.116, 2.5, 0.05)

    t = time(8)
    for side in [-1, 1]:
        rumble = noise(t, m.rng, 40, 138)
        air = noise(t, m.rng, 240, 2200)
        depth = 0.65 + 0.3 * np.cos(t * 0.84)
        m.play(0, (rumble + air * 0.24) * depth * shape(t, 0.016, 11), 0.047, 0.65 * side)
    # The joints come in pairs, receding as the camera leaves the train.
    t = time(0.27)
    for frame in np.arange(1, 443, 18.75):
        for delta, gain in [(0, 0.092), (4.4, 0.063)]:
            wheel = 0.6 * noise(t, m.rng, 230, 3200) + np.sin(TAU * (160 - t * 160) * t)
            m.play(frame + delta, wheel * shape(t, 0.001, 0.025), gain * (1 - frame / 580), 0.27)
    m.export("Nightjar", 2.25, 0.74)


def freshwater():
    m = Mix(102)
    for frame, note in [(0, 62), (24, 69), (62, 73), (94, 76), (156, 66), (228, 69), (252, 74)]:
        m.keys(frame, [note], 0.175, 1.45, 0.24 * np.sin(frame), wood=True)
    m.strings(0, [38, 45, 54, 64], 0.048, 3.1)
    m.strings(156, [43, 50, 59, 66], 0.054, 2.7)
    m.strings(300, [38, 45, 54, 61], 0.068, 3.0)
    t = time(8)
    for side in [-1, 1]:
        sea = noise(t, m.rng, 130, 840)
        foam = noise(t, m.rng, 1100, 4700)
        crest = np.exp(-((t - 2.28 - 0.08 * side) / 0.42)**2)
        m.play(0, (sea + foam * 0.39) * (0.12 + crest) * shape(t, 0.15, 8), 0.085, side * 0.73)
    t = time(0.17)
    for row in range(5):
        for col in range(8):
            pitch = hz([74, 76, 78, 81, 83][row]) * (1 + col * 0.035)
            blip = np.sin(TAU * pitch * t * (1 + 2.2 * t)) * shape(t, 0.004, 0.028)
            m.play(167 + row * 8 + col * 2 + 8, blip, 0.039, (col - 3.5) / 5)
    m.keys(300, [50, 57, 66, 74], 0.139, 2.6, -0.2, wood=True)
    t = time(0.6)
    m.play(300, np.sin(TAU * 655 * (t + 1.6 * t**2)) * shape(t, 0.004, 0.060), 0.175, -0.08, 0.7)
    m.keys(323, [81], 0.082, 2.4, 0.26, wood=True)
    m.keys(348, [78], 0.073, 2.4, 0.34, wood=True)
    m.export("Freshwater", 1.6, 0.6)


def cadence():
    score = json.loads((ROOT / "src/studies/score.json").read_text())
    step_frames = FPS * 60 / score["bpm"] / 4
    m = Mix(103)
    t = time(0.43)
    for bar, pattern in enumerate(score["bars"]):
        for pad, steps in enumerate(pattern):
            for step in steps:
                # Same round-to-nearest as Math.round on positive frames.
                frame = math.floor((16 * bar + step) * step_frames + 0.5)
                if pad == 0:
                    phase = TAU * (51 * t + 2.72 * (1 - np.exp(-t / 0.021)))
                    kick = np.tanh(1.48 * np.sin(phase)) * shape(t, 0.0005, 0.116)
                    click = noise(t, m.rng, 1200, 4600) * shape(t, 0.0002, 0.004)
                    m.play(frame, kick + click * 0.21, 0.82 if step % 4 == 0 else 0.66, send=0.022)
                elif pad == 1:
                    skin = np.sin(TAU * (191 * t + 1.62 * (1 - np.exp(-t / 0.013))))
                    wires = noise(t, m.rng, 760, 7250)
                    m.play(frame, skin * shape(t, 0.0007, 0.071), 0.46, send=0.14)
                    m.play(frame, wires * shape(t, 0.0004, 0.064), 0.25, pan=-0.12, send=0.23)
                elif pad == 2:
                    chime = sum(np.sin(TAU * f * t) for f in [5383, 7460, 8392, 9582]) * 0.16
                    hat = noise(t, m.rng, 6400, 13400) + chime
                    m.play(frame, hat * shape(t, 0.0004, 0.04 if step == 14 else 0.019), 0.108, 0.39, 0.12)
                else:
                    for tap, pan in [(0, 0.19), (0.63, -0.29), (1.34, 0.06)]:
                        clap = noise(t, m.rng, 900, 3750)
                        m.play(frame + tap, clap * shape(t, 0.0004, 0.042 if tap > 1 else 0.007), 0.157, pan, 0.23)
        root = [33, 36, 38, 33][bar]
        for step, interval, length in [(0, 0, 0.41), (3, 12, 0.11), (6, 7, 0.17),
                                       (8, 0, 0.31), (11, 10, 0.11), (14, 12, 0.18)]:
            t_bass = time(length)
            phase = TAU * hz(root + interval) * t_bass
            bass = np.sin(phase) + 0.36 * np.sin(phase * 2) + 0.22 * np.sin(phase * 3) + 0.13 * np.sin(phase * 4)
            gate = shape(t_bass, 0.022 if step % 4 == 0 else 0.004, 0.31)
            m.play((bar * 16 + step) * step_frames, bass * gate, 0.32, send=0.025)
        chord = [[60, 64, 67, 71], [64, 67, 71, 74], [65, 69, 72, 76], [60, 64, 67, 71]][bar]
        for step in ([2, 7, 10] if bar < 3 else [2, 7, 12]):
            m.keys((bar * 16 + step) * step_frames, chord, 0.081, 0.59, -0.19)
    m.export("Cadence", 0.68, 0.126)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    scores = {"Nightjar": nightjar, "Freshwater": freshwater, "Cadence": cadence}
    for name in (sys.argv[1:] or scores):
        scores[name]()
        print(OUT / (name + ".wav"))
