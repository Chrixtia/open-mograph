"""Screen-space transition widths for Iris frame 56. Requires NumPy and Pillow."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path, help="Iris output folder with small/ and key/")
args = parser.parse_args()


def crossings(luma):
    # The lens ends above y=858. Take parallel profiles through its shadow.
    widths = []
    for x in range(500, 681, 10):
        line = luma[858:938, x-3:x+4].mean(axis=1)
        lo, hi = line[:5].mean(), line[-5:].mean()
        if hi <= lo:
            raise ValueError("No transition on the expected floor patch")
        level = (line - lo) / (hi - lo)

        def first_hit(q):
            i = int(np.flatnonzero(level >= q)[0])
            if i == 0:
                raise ValueError("Threshold crosses outside measurement strip")
            return i - 1 + (q - level[i-1]) / (level[i] - level[i-1])

        widths.append(first_hit(.9) - first_hit(.1))
    return np.percentile(widths, [0, 25, 50, 75, 100])


for lamp in ["small", "key"]:
    file = args.folder / lamp / "0056.png"
    if (args.folder.parent / "Build Studies.jsx").is_file():
        file = args.folder / (lamp + ".png")
    with Image.open(file) as im:
        if im.size != (1080,1080):
            raise ValueError("Use the 1080 square diagnostic frame")
        pixels = np.asarray(im.convert("RGB"), dtype=float) / 255
    # Decode the display transfer curve only. AgX tone mapping remains baked in.
    rgb = np.where(pixels <= .04045, pixels/12.92, ((pixels+.055)/1.055)**2.4)
    luma = rgb @ [.2126, .7152, .0722]
    print(lamp, "min, Q1, median, Q3, max (pixels)", np.round(crossings(luma), 2))
