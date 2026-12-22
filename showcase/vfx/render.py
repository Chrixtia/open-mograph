"""Capture the two Canvas studies locally with the built, dependency-free runtime."""
import argparse
from base64 import b64decode
import json
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("name", choices=("lift", "sounding"))
parser.add_argument("out", type=Path)
parser.add_argument("--frames", type=int, nargs="+")
parser.add_argument("--size", type=int)
parser.add_argument("--controls-only", action="store_true", help="Save only Lift reference alpha or Sounding paper.")
parser.add_argument("--layers", action="store_true", help="Save the construction passes too.")
parser.add_argument("--pass-frames", type=int, nargs="+", default=[], help="Additional frames to save with all passes.")
opts = parser.parse_args()
board = json.loads((ROOT / (opts.name + ".json")).read_text())
palette = json.loads((ROOT / "references/tokens.json").read_text())[opts.name]
size = board["width"] if opts.size is None else opts.size
if size < 1:
    parser.error("The image size must be positive.")
if opts.controls_only and (opts.layers or opts.pass_frames):
    parser.error("Choose either controls only or the normal layer exports.")
opts.out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as player:
    browser = player.chromium.launch(executable_path=shutil.which("chromium"), headless=True)
    page = browser.new_page()
    page.set_default_timeout(120_000)
    page.add_script_tag(content=(ROOT.parents[1] / "dist/open-mograph-html.min.js").read_text())
    for script in ["canvas.js", opts.name + ".js"]:
        page.add_script_tag(content=(ROOT / script).read_text())
    page.evaluate("input => configure(input)", dict(board=board, palette=palette, size=size))
    def save_control(frame):
        dest = opts.out / ("truth" if opts.name == "lift" else "paper")
        dest.mkdir(exist_ok=True)
        filename = f"{frame:04d}.png" if opts.name == "lift" else "static.png"
        data = page.evaluate("f => exportControl(f)", frame)
        (dest / filename).write_bytes(b64decode(data.split(",")[1]))

    if opts.name == "sounding" and (opts.controls_only or opts.layers or opts.pass_frames):
        save_control(0)
    for frame in opts.frames or range(board["durationInFrames"]):
        if not 0 <= frame < board["durationInFrames"]:
            raise ValueError(f"Frame outside storyboard: {frame}")
        layers = opts.layers or frame in opts.pass_frames
        if opts.name == "lift" and opts.controls_only:
            save_control(frame)
        if opts.controls_only:
            continue
        result = page.evaluate("([f,passes]) => capture(f,passes)", [frame, layers])
        for name, url in result["images"].items():
            folder = opts.out if name == "final" else opts.out / name
            folder.mkdir(exist_ok=True)
            (folder / f"{frame:04d}.png").write_bytes(b64decode(url.split(",")[1]))
        print(json.dumps(dict(frame=frame, **result["metrics"])), flush=True)
    browser.close()
