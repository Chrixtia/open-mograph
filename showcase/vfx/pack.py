"""Build a self-contained AE study archive. No After Effects install is required here."""
import argparse
import json
from pathlib import Path
from shutil import copyfileobj
import subprocess
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

from PIL import Image


ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("media", type=Path, help="Directory with Lift.mp4, Iris.mp4 and Sounding.mp4")
parser.add_argument("--render", type=Path, default=ROOT.parent / "out/vfx")
parser.add_argument("--motion", action="store_true", help="Include the moving layers and a multilayer EXR")
parser.add_argument("--guide", type=Path, help="Include a PDF copy of the study notes")
parser.add_argument("--viewer", action="store_true", help="Also include the self-contained Proof.html viewer")
args = parser.parse_args()

focus = {"Lift": 120, "Iris": 56, "Sounding": 45}
layers = {"Lift": ["screen", "matte", "recovered", "valley", "light"],
          "Iris": [],
          "Sounding": ["sky", "whale", "water", "spray"]}
controls = {"Lift": ["empty", "single", "truth"],
            "Iris": ["clay", "small", "key"],
            "Sounding": ["matte", "revealed"]}


def files():
    yield "Build Studies.jsx", ROOT / "ae/Build Studies.jsx"
    yield "inspect-shot.jsx", REPO / "skills/open-mograph/scripts/inspect-shot.jsx"
    yield "README.md", ROOT / "ae/README.md"
    yield "LICENSE.txt", REPO / "LICENSE"
    yield "open-mograph.mjs", REPO / "packages/cli/dist/open-mograph.mjs"
    yield "Screen Key.html", REPO / "skills/open-mograph/scripts/screen-key.html"
    yield "open-mograph.skill", REPO / "dist/open-mograph.skill"
    if args.viewer:
        yield "Proof.html", args.media / "Proof.html"
    for name in ["check-composite.py", "check-light.py"]:
        yield name, REPO / "research" / name
    if args.guide:
        yield "Field guide.pdf", args.guide
    final = args.render / "final"
    for shot, frame in focus.items():
        base = final / shot.lower()
        yield f"{shot}/reference.mp4", args.media / f"{shot}.mp4"
        yield f"{shot}/result.png", base / f"{frame:04d}.png"
        for name in layers[shot] + controls[shot]:
            yield f"{shot}/{name}.png", base / name / f"{frame:04d}.png"
        if args.motion:
            for name in layers[shot]:
                for i in range(240):
                    yield f"{shot}/{name}/{i:04d}.png", base / name / f"{i:04d}.png"
    yield "Sounding/hero.png", final / "sounding/0087.png"
    yield "Sounding/paper.png", final / "sounding/paper/static.png"
    for fmt in ["444","420"]:
        yield f"Lift/chroma-{fmt}.png", args.render / "diagnostics" / f"lift-{fmt}.png"
    for times in ["once","twice"]:
        yield f"Sounding/{times}.png", args.render / "diagnostics" / f"sounding-{times}.png"
    for name in ["depth.png", "normals.png"]:
        yield f"Iris/{name}", final / "iris/data" / name
    for name in ["Iris.blend", "Iris.glb"]:
        yield f"Iris/{name}", args.render / "model" / name
    for name in ["key-small", "key-broad", "studio"]:
        yield f"Iris/lighting/{name}.hdr", args.render / "model" / f"{name}.hdr"
        yield f"Iris/lighting/ibl-{name}.png", args.render / f"ibl-{name}.png"
    for name in ["light-map.mjs", "studio-lights.json"]:
        yield f"Iris/lighting/{name}", REPO / "skills/open-mograph/scripts" / name
    yield "Iris/lighting/reflector-comparison.png", REPO / "assets/vfx/iris-reflections.png"
    yield "check-illumination.py", REPO / "research/check-illumination.py"
    if args.motion:
        yield "Iris/0056.exr", final / "iris/data/0056.exr"
        yield "verify-iris.py", REPO / "research/verify-iris.py"


def validate(src):
    if not src.is_file() or not src.stat().st_size:
        raise ValueError(f"Missing or empty file: {src}")
    if src.suffix == ".png":
        with Image.open(src) as image:
            target_size = (540, 540) if src.name.startswith("ibl-") else (1080, 1080)
            if src.name == "iris-reflections.png":
                target_size = (1350, 450)
            if image.size != target_size:
                raise ValueError(f"Wrong image size: {src}")
            image.verify()
    if src.suffix == ".hdr":
        with src.open("rb") as file:
            header = file.read(150)
        if not header.startswith(b"#?RADIANCE") or b"-Y 1024 +X 2048" not in header:
            raise ValueError(f"Wrong RGBE header: {src}")
    if src.suffix == ".skill":
        with ZipFile(src) as package:
            if package.testzip() or "open-mograph/references/vfx-cgi.md" not in package.namelist():
                raise ValueError("Rebuild the skill with npm run sync.")
    if src.suffix == ".mp4":
        streams = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(src)]))["streams"]
        stream = streams[0]
        if (len(streams) != 1 or stream["width"] != 1080 or stream["height"] != 1080
                or stream["avg_frame_rate"] != "60/1" or stream["nb_frames"] != "240"
                or abs(float(stream["duration"]) - 4) > 1e-5):
            raise ValueError(f"Expected a silent 4 second 1080-square 60p movie: {src}")


entries = list(files())
if any(not src.is_file() for _, src in entries if src.parent.name == "diagnostics"):
    parser.error("Run proof.py first to create the matching chroma and occlusion stills.")
name = "Motion-layers" if args.motion else "Study-kit"
prefix = "Open-Mograph-" + name + "/"
target = args.media / (name + ".zip")
temp = target.with_suffix(".zip.part")
for _, source in entries:
    validate(source)
print(f"Checked {len(entries)} sources for {target}", flush=True)
with ZipFile(temp, "w") as archive:
    for filename, source in entries:
        info = ZipInfo(prefix + filename)
        info.external_attr = 0o100644 << 16
        info.compress_type = (ZIP_DEFLATED if source.suffix in [".glb", ".html", ".jsx", ".md", ".py"]
                              else ZIP_STORED)
        with source.open("rb") as src, archive.open(info, "w") as dest:
            copyfileobj(src, dest)
    if args.motion:
        archive.writestr(ZipInfo(prefix + "sequences.txt"),
                         "Keep this file next to Build Studies.jsx to import the nine 60 fps sequences.\n")
with ZipFile(temp) as z:
    if len(set(z.namelist())) != len(entries) + int(args.motion) or z.testzip() is not None:
        raise ValueError(f"Archive verification failed: {temp}")
temp.replace(target)
print(f"Verified {target.name} ({target.stat().st_size:,} bytes)", flush=True)
