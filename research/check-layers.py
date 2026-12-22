"""Measure the two canvas studies from complete render logs and exported alpha."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path, help="Output folder named lift or sounding (render with --layers)")
parser.add_argument("log", type=Path, help="JSON lines emitted by showcase/vfx/render.py")
args = parser.parse_args()
base = args.folder
rows = [json.loads(line) for line in args.log.read_text().splitlines() if line]
if [row["frame"] for row in rows] != list(range(240)):
    raise ValueError("Expected 240 consecutive source frames")


def key_stats(stats):
    out = {}
    for area, loss in [("core", "miss"), ("outside", "leak"), ("edge", "error")]:
        count = sum(row[area] for row in stats)
        errors = [100 * row[loss] / row[area] for row in stats]
        out[area] = dict(pixels=count, mean=100 * sum(row[loss] for row in stats) / count,
                         maximum_frame_mean=max(errors), worst_frame=int(np.argmax(errors)))
    return out


def alpha(layer, i):
    with Image.open(base / layer / f"{i:04}.png") as im:
        if im.mode != "RGBA":
            raise ValueError(f"Missing alpha in {layer} frame {i}")
        return np.asarray(im.getchannel("A"), dtype=np.float32) / 255


if base.name == "lift":
    result = {"single": key_stats([row["singleSample"] for row in rows]),
              "registered": key_stats(rows)}
elif base.name == "sounding":
    # Use the encoded PNGs and independently recover the correct coverage.
    # Double application is what happens if an already matted layer is placed
    # behind a visible wave that applies the same fractional opacity again.
    overlap = count = 0
    max_deviation = missing_sum = missing_max = 0.0
    for i in range(len(rows)):
        a = alpha("whale", i)
        m = alpha("water", i)
        out = alpha("revealed", i)
        correct = a * (1 - m)
        max_deviation = max(max_deviation, float(np.abs(out - correct).max()))
        edge = (a > 0) & (m > 0) & (m < 1)
        missing = (correct * m)[edge]
        if missing.size:
            overlap += 1
            count += missing.size
            missing_sum += float(missing.sum(dtype=np.float64))
            missing_max = max(missing_max, float(missing.max()))
    if max_deviation > .501 / 255 or not count:
        raise ValueError("Unexpected matte coverage in exported sequence")
    result = dict(intersection_frames=overlap, fractional_intersections=count,
                  mean_loss_pp=100 * missing_sum / count, max_loss_pp=100 * missing_max,
                  max_reveal_error_bytes=255 * max_deviation,
                  max_float_residual=max(x["residual"] for x in rows),
                  visible_fraction={r["frame"]: r["shown"] / r["total"]
                                    for r in rows if r["total"] and r["frame"] in [0, 45, 87, 120, 184, 239]})
else:
    parser.error("Pass either the lift or sounding render directory")
print(json.dumps(result, indent=2))
