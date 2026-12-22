"""Read Iris RGBE maps in FFmpeg. Compare key direction and solid angle to the source geometry."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path, help="model render output, or Iris/lighting from the study kit")
parser.add_argument("--stills", type=Path, help="Also check ibl-*.png at frame 56")
args = parser.parse_args()
source = args.folder / "studio-lights.json"
if not source.exists():
    source = Path(__file__).resolve().parents[1] / "skills/open-mograph/scripts/studio-lights.json"
rig = json.loads(source.read_text())
key = next(light for light in rig["lights"] if light["name"] == "Warm key")
position = np.array(key["position"]) - rig["origin"]
distance = np.linalg.norm(position)
target = position / distance
w, h = 2048, 1024
# Row solid angles from exact strip boundaries. Pixel centers for the first moment.
inclination = np.arange(h + 1) * np.pi / h
area = 2 * np.pi / w * -np.diff(np.cos(inclination))
phi = ((np.arange(w) + .5) / w - .5) * 2 * np.pi
latitude = (.5 - (np.arange(h) + .5) / h) * np.pi


def read(name):
    path = str(args.folder / (name + ".hdr"))
    meta = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", path]))["streams"][0]
    if (meta["codec_name"], meta["width"], meta["height"]) != ("hdr", w, h):
        raise ValueError("Expected an Iris 2048 x 1024 Radiance map")
    raw = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", path, "-frames:v", "1", "-threads", "1",
        "-f", "rawvideo", "-pix_fmt", "gbrpf32le", "-"])
    rgb = np.frombuffer(raw, "<f4").reshape(3, h, w)[[2, 0, 1]]
    if not np.isfinite(rgb).all() or rgb.min() < 0 or rgb.max() <= 1:
        raise ValueError("Invalid light values")
    if np.max(np.abs(rgb[:, -1, w // 2] - rig["ambient"])) > .002:
        raise ValueError("Check RGB order and ambient field")
    return rgb


result = {}
for name in ["key-small", "key-broad", "studio"]:
    rgb = read(name)
    row = result[name] = dict(peak_rgb=rgb.max((1, 2)).tolist())
    if name == "studio":
        continue
    red = rgb[0].astype(float) - rgb[0, -1, w // 2]
    weighted = red * area[:, None]
    horizontal = (weighted * np.cos(latitude)[:, None]).sum(axis=0)
    direction = np.array([
        horizontal @ np.cos(phi), weighted.sum(axis=1) @ np.sin(latitude), horizontal @ np.sin(phi)
    ])
    direction /= np.linalg.norm(direction)
    angle = np.degrees(np.arccos(np.clip(direction @ target, -1, 1)))
    # For a centered rectangle, integrate the area element projected onto the unit sphere.
    a, b = np.asarray(key["size"]) / (20 if name == "key-small" else 2)
    expected = 4 * np.arctan(a*b / (distance * np.sqrt(distance**2 + a**2 + b**2)))
    expected_peak = key["power"] / (4 * np.pi * a * b)
    measured = weighted.sum() / red.max()
    row.update(direction_error_deg=float(angle), expected_sr=float(expected), measured_sr=float(measured),
               expected_key_red=float(expected_peak), measured_key_red=float(red.max()))
    if angle > .05 or abs(measured / expected - 1) > .015 or abs(red.max() / expected_peak - 1) > .015:
        raise ValueError("Check the light position, angular size and range")

if args.stills:
    y, x = np.indices((540, 540))
    lens = (x-228)**2 + (y-329)**2 < 53**2
    first = None
    for name, row in result.items():
        with Image.open(args.stills / f"ibl-{name}.png") as f:
            if f.size != (540, 540) or f.mode != "RGBA":
                raise ValueError("Expected a 540-square RGBA lighting still")
            pixels = np.asarray(f)
        alpha = pixels[..., 3]
        if first is None:
            first = alpha
        if not np.array_equal(alpha, first) or not np.any(alpha == 255) or np.any(alpha[[0,-1], :]):
            raise ValueError("Check object or camera movement between lighting variants")
        code = pixels[lens, :3].mean(axis=1)
        row["sample_pixels"] = int(lens.sum())
        row["at_or_above_rgb_mean"] = {t: int((code >= t).sum()) for t in [100, 150, 185]}
print(json.dumps(result, indent=2))
