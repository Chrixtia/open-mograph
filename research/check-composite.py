"""Rebuild the two layer stacks from PNG data without the renderer. NumPy and Pillow only."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("root", type=Path, nargs="?", default=Path(__file__).resolve().parent,
                    help="Directory containing lift/ and sounding/, or the extracted kit")
parser.add_argument("--frames", type=int, nargs="+", help="Subset of the 240 source frames")
args = parser.parse_args()
kit = (args.root / "Build Studies.jsx").is_file()
if kit and args.frames:
    parser.error("The kit includes lossless reference stills for the two focus frames only.")

# Match sRGB transfer and straight-alpha PNG. The two hosts must agree on
# these conventions before an image difference has any useful meaning.
u = np.arange(256, dtype=np.float64) / 255
linear = np.where(u <= .04045, u / 12.92, ((u + .055) / 1.055)**2.4)


def read(shot, name, f):
    if kit:
        path = args.root / shot.capitalize() / (name + ".png")
    elif name == "paper":
        path = args.root / shot / "paper/static.png"
    else:
        path = args.root / shot / ("" if name == "result" else name) / f"{f:04d}.png"
    with Image.open(path) as im:
        if im.size != (1080, 1080):
            raise ValueError(f"Unexpected dimensions for {path}")
        return np.asarray(im.convert("RGBA"))


def over(layer, back):
    opacity = layer[..., 3:4] / 255
    return linear[layer[..., :3]] * opacity + back * (1 - opacity)


def srgb(rgb):
    values = np.clip(rgb, 0, 1)
    return np.rint(255 * np.where(values <= .0031308, values * 12.92, 1.055 * values**(1/2.4) - .055))


def compare(shot, focus):
    frames = [focus] if kit else args.frames or range(240)
    paper = read("sounding", "paper", 0)[..., :1].astype(np.int16) - 128 if shot == "sounding" else 0
    hist = np.zeros(256, dtype=np.int64)
    partial = 0
    loss = np.zeros(2)
    for frame in frames:
        def layer(name):
            return read(shot, name, frame)

        if shot == "lift":
            plate = linear[layer("valley")[..., :3]]
            scene = over(layer("recovered"), plate) + linear[layer("light")[..., :3]]
            truth = layer("truth")[..., 0]
            edge = (truth > 0) & (truth < 255)
            partial += np.count_nonzero(edge)
            a = truth[edge].astype(np.int16)
            for j, name in enumerate(["single", "matte"]):
                loss[j] += np.abs(layer(name)[..., 0][edge] - a).sum()
        else:
            scene = linear[layer("sky")[..., :3]]
            for name in ["whale", "water", "spray"]:
                scene = over(layer(name), scene)
        result = np.clip(srgb(scene) + paper, 0, 255)
        delta = np.abs(result - layer("result")[..., :3]).astype(np.uint8)
        hist += np.bincount(delta.ravel(), minlength=256)
    report = dict(frames=len(frames), rgb_samples=int(hist.sum()),
                  same_fraction=float(hist[0] / hist.sum()),
                  mean_abs_byte=float(hist @ np.arange(256) / hist.sum()),
                  max_abs_byte=int(np.flatnonzero(hist)[-1]))
    if partial:
        report["partial_pixels"] = int(partial)
        report["single_and_registered_alpha_error_pp"] = (100 * loss / (255 * partial)).tolist()
    print(shot, json.dumps(report, indent=2), flush=True)
    if report["mean_abs_byte"] > .1:
        raise ValueError("Check the layer order, alpha, color pipeline and paper map.")


compare("lift", 120)
compare("sounding", 45)
