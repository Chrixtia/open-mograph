"""Three content checks on decoded MP4s. Each measures a specific claim from the boards."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out/studies"


def decode(video, options, dtype=np.uint8):
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-xerror", "-i", str(video), *options, "-"
    ])
    return np.frombuffer(raw, dtype=dtype)


def nightjar(video):
    # Match the masonry below the train over the central travel key. A patch
    # displaced left by d in the next picture corresponds to columns x+d here.
    strip = decode(video, [
        "-an", "-vf", "select='between(n,206,226)',scale=1080:1080,crop=1080:68:0:800",
        "-fps_mode", "passthrough", "-pix_fmt", "gray", "-f", "rawvideo"
    ]).reshape(21, 68, 1080).astype(np.float32)
    shifts = []
    for a, b in zip(strip[:-5:5], strip[5::5]):
        def error(d):
            return np.mean(np.abs(a[:, 50+d:1030+d] - b[:, 50:1030]))

        shifts.append(min(range(-40, 41), key=error))
    # Rightward train travel should move the viaduct left through this shot.
    return {
        "sampleFrames": [206, 211, 216, 221, 226],
        "leftwardBridgeShiftPx": shifts,
        "passed": all(0 < d < 40 for d in shifts),
    }


def freshwater(video):
    # Sample the interiors of all 40 positions on the settled grid. Count by
    # color to catch a missing or displaced highlight in the MP4.
    frames = decode(video, [
        "-an", "-vf", "select='gte(n,240)',scale=270:270:flags=area",
        "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo"
    ]).reshape(240, 270, 270, 3)
    cols = (134 + np.arange(8) * 116) // 4
    rows = (421 + np.arange(5) * 132) // 4
    pixels = frames[:, rows[:, None], cols].reshape(240, 40, 3).astype(int)
    red_minus_blue = pixels[:, :, 0] - pixels[:, :, 2]
    before = red_minus_blue[:275-240]
    after = red_minus_blue[326-240:]
    initial = (before < -60).sum(axis=1)
    fresh = (after > 60).sum(axis=1)
    other = (after < -60).sum(axis=1)
    highlighted = np.flatnonzero((after > 60).all(axis=0))
    return {
        "gridFrames": [240, 275],
        "answerFrames": [326, 480],
        "initialBlueCounts": np.unique(initial).tolist(),
        "finalRedCounts": np.unique(fresh).tolist(),
        "finalBlueCounts": np.unique(other).tolist(),
        "highlightedIndices": highlighted.tolist(),
        "passed": bool((initial == 40).all() and (fresh == 1).all() and (other == 39).all()
                       and len(highlighted) == 1),
    }


def cadence(video):
    board = json.loads((ROOT / "src/studies/Cadence.json").read_text())
    cues = next(s["scoreMarkers"] for s in board["scenes"] if s["id"] == "rhythm")
    frames = decode(video, [
        "-an", "-vf", "scale=200:200:flags=area", "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo"
    ]).reshape(480, 200, 200, 3)
    # Area-weighted brightness of the lime illumination. The dial and display
    # also contribute, so measure only the six kick/snare cues on the pad bank.
    r, g, b = [frames[:, :, :, i].astype(np.float32) for i in range(3)]
    brightness = r * 0.2126 + g * 0.7152 + b * 0.0722
    light = np.mean(np.maximum(0, g - b - 80) * np.maximum(0, brightness - 155), axis=(1, 2))
    sound = decode(video, ["-vn", "-ar", "48000", "-ac", "1", "-f", "f32le"], "<f4")
    # Positive rise in high-frequency energy per quarter frame (200 samples)
    # locates the stick/click better than the low-frequency body of the drum.
    delta = np.diff(sound[:384000], prepend=0)
    rms = np.sqrt(np.mean(delta.reshape(-1, 200) ** 2, axis=1))
    attack = np.diff(rms, prepend=0)
    hits = []
    for cue in cues:
        f = cue["anchorFrame"]
        start, end = f - 5, f + 6
        peak = start + int(np.argmax(light[start:end]))
        onset = start + int(np.argmax(attack[4*start:4*end])) / 4
        # The preceding pad can still be lit at the window boundary.
        # Use the median of all five pre-cue frames as the local baseline.
        baseline = np.median(light[start:f])
        hits.append({
            **cue, "lightPeakFrame": peak, "attackFrame": onset,
            "detected": bool(light[peak] > 2 * baseline and attack[int(onset * 4)] > 0.005),
        })
    return {
        "hits": hits,
        "passed": len(hits) == 6 and all(h["detected"] and
            max(h["anchorFrame"], h["lightPeakFrame"], h["attackFrame"]) -
            min(h["anchorFrame"], h["lightPeakFrame"], h["attackFrame"]) <= 3 for h in hits),
    }


if __name__ == "__main__":
    checks = {"Nightjar": nightjar, "Freshwater": freshwater, "Cadence": cadence}
    (OUT / "reports").mkdir(parents=True, exist_ok=True)
    for film in (sys.argv[1:] or checks):
        video = OUT / (film + ".mp4")
        result = checks[film](video)
        result["sha256"] = hashlib.sha256(video.read_bytes()).hexdigest()
        if film == "Nightjar":
            # Compare identical-size drafts at a common 1080 px measurement scale.
            for variant in ("draft", "control"):
                source = OUT / variant / video.name
                if source.exists():
                    result[variant + "ShiftPx"] = nightjar(source)["leftwardBridgeShiftPx"]
        print(film, result)
        (OUT / "reports" / (film + "-content.json")).write_text(json.dumps(result, indent=2) + "\n")
        if not result["passed"]:
            raise SystemExit("Review the decoded " + film + " cues before delivery.")
