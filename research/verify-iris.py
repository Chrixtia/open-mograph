"""Check the meanings of a Cycles multilayer EXR. Run on an Iris data frame."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
import OpenEXR

parser = argparse.ArgumentParser()
parser.add_argument("exr", help="Iris frame produced with --pass-name data")
parser.add_argument("--previews", type=Path, help="Optional depth and normal visualizations using FFmpeg")
args = parser.parse_args()
data = OpenEXR.File(args.exr)
channels = {k.removeprefix("ViewLayer."): v.pixels for k, v in data.channels().items()}
depth = channels["Depth.Z"]
if any(not np.isfinite(frame).all() or frame.shape[:2] != depth.shape
       or frame.dtype != np.float32 for frame in channels.values()):
    raise ValueError("Expected finite 32-bit float channels of matching dimensions")
if depth.min() <= 0 or depth.max() <= depth.min():
    raise ValueError("Unexpected depth range")

# Opaque set. No background rays, volumes, other contributions or compositing nodes.
# Denoising is nonlinear. Compare with the pre-denoise beauty first.
reconstruction = channels["Emit"].copy()
for name in ["Diff", "Gloss", "Trans"]:
    reconstruction += channels[name+"Col"] * (channels[name+"Dir"] + channels[name+"Ind"])
def error(channel):
    residual = np.abs(reconstruction - channels[channel][..., :3])
    return dict(mean=float(residual.mean()), maximum=float(residual.max()))

result = dict(
    width=depth.shape[1], height=depth.shape[0],
    depth_range=[float(depth.min()), float(depth.max())],
    normal_ranges={axis: [float(channels["Normal."+axis].min()),
                          float(channels["Normal."+axis].max())] for axis in "XYZ"},
    peak_rgb=float(channels["Combined"][..., :3].max()),
    raw=error("Noisy Image"),
    denoised=error("Combined"),
)
print(json.dumps(result, indent=2))
if result["raw"]["mean"] > 1e-5 or result["raw"]["maximum"] > 1e-3:
    raise ValueError("The raw lighting contributions do not reconstruct the raw image")

if args.previews:
    args.previews.mkdir(exist_ok=True, parents=True)

    def visualize(name, samples, layout):
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pixel_format", layout,
            "-video_size", f"{depth.shape[1]}x{depth.shape[0]}", "-i", "-",
            "-frames:v", "1", "-threads", "1", str(args.previews / (name + ".png"))
        ], input=samples.tobytes(), check=True)

    # Raw diagnostic values. No view transform, optical blur or object selection.
    near, far = result["depth_range"]
    normalized = np.clip((far - depth) / (far - near), 0, 1)
    visualize("depth", np.rint(65535 * normalized).astype("<u2"), "gray16le")
    normals = np.stack([channels["Normal."+a] for a in "XYZ"], axis=-1)
    visualize("normals", np.rint(255 * np.clip(.5 + .5 * normals, 0, 1)).astype(np.uint8), "rgb24")
