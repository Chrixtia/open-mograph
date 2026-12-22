"""Build a local comparison viewer with full-resolution stills and one synchronized movie."""
import argparse
from base64 import b64encode
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("media", type=Path, help="Directory containing Lift, Iris and Sounding MP4s")
parser.add_argument("--render", type=Path, default=ROOT.parent / "out/vfx")
parser.add_argument("--use-existing", action="store_true", help="Reuse a previously joined film unchanged")
parser.add_argument("--gallery", type=Path, help="Also write a lightweight 1080 x 360 gallery clip")
args = parser.parse_args()
images = args.render / "final"
movie = args.media / "Three-studies.mp4"
program = args.media / "Proof.html"
shots = ["Lift", "Iris", "Sounding"]

def join_movie(dest, size, crf):
    src = []
    scale = ""
    # The viewer reads arbitrary frames while scrubbing. Bound the distance
    # to a seek point there. The small gallery clip prioritizes file size.
    seeking = ["-g", "12"] if dest == movie else []
    for index, shot in enumerate(shots):
        src.extend(["-i", str(args.media / (shot + ".mp4"))])
        scale += f"[{index}:v]scale={size}:{size}:flags=lanczos,setsar=1[v{index}];"
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        "ffmpeg", "-v", "error", "-nostdin", "-xerror", "-y", *src, "-filter_complex_threads", "2",
        "-filter_complex", scale + "[v0][v1][v2]hstack=inputs=3,"
        "setparams=range=limited:color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709[out]",
        "-map", "[out]",
        "-c:v", "libx264", "-crf", str(crf), "-preset", "slow", "-pix_fmt", "yuv420p",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1",
        "-threads", "2", *seeking, "-movflags", "+faststart", str(dest)], check=True)


def check_movie(dest, size):
    probe = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_frames", "-show_streams", "-show_entries",
        "stream=codec_name,width,height,avg_frame_rate,color_space,color_primaries,"
        "color_transfer,color_range:frame=pts_time,key_frame", "-of", "json", str(dest)
    ]))
    stream = probe["streams"][0]
    if (len(probe["streams"]) != 1 or (stream["width"], stream["height"]) != (size * 3, size)
            or stream["avg_frame_rate"] != "60/1" or len(probe["frames"]) != 240
            or stream.get("color_space") != "bt709" or stream.get("color_range") != "tv"
            or stream.get("color_primaries") != "bt709" or stream.get("color_transfer") != "iec61966-2-1"
            or any(abs(float(frame["pts_time"]) - i / 60) > 1e-5 for i, frame in enumerate(probe["frames"]))):
        raise ValueError("Expected 240 frames of synchronized, silent 60 fps video")
    if dest == movie:
        points = [i for i, f in enumerate(probe["frames"]) if f["key_frame"]]
        if not points or points[0] != 0 or max(b - a for a, b in zip(points, points[1:] + [240])) > 12:
            raise ValueError("Rebuild the viewer movie with key frames at most 12 frames apart.")


if not args.use_existing:
    join_movie(movie, 540, 15)
check_movie(movie, 540)
if args.gallery:
    if args.gallery.resolve() in {movie.resolve(), *((args.media / (s + ".mp4")).resolve() for s in shots)}:
        parser.error("Choose a separate destination for the gallery clip.")
    join_movie(args.gallery, 360, 18)
    check_movie(args.gallery, 360)


def uri(filename, kind):
    return "data:" + kind + ";base64," + b64encode(filename.read_bytes()).decode("ascii")


assets = {}
for shot, focus, keys in [
    ("lift", "0120", ["screen", "single", "truth", "matte", "result"]),
    ("iris", "0056", ["small", "key", "clay", "result"]),
    ("sounding", "0045", ["whale", "matte", "revealed", "result"]),
]:
    for key in keys:
        file = images / shot / ("" if key == "result" else key) / (focus + ".png")
        assets[shot + "/" + key] = uri(file, "image/png")
assets["sounding/hero"] = uri(images / "sounding/0087.png", "image/png")

# Use lossless, frame-matched data for the enlarged comparisons. The H.264
# viewing copy has already lost the chroma resolution being tested.
details = args.render / "diagnostics"
details.mkdir(parents=True, exist_ok=True)
subprocess.run(["node", str(ROOT.parents[1] / "research/check-chroma.mjs"),
                str(images / "lift"), "--stills", str(details)], check=True, stdout=subprocess.DEVNULL)
for sampling in ["444", "420"]:
    assets["lift/" + sampling] = uri(details / f"lift-{sampling}.png", "image/png")
for channel in ["depth", "normals"]:
    assets["iris/" + channel] = uri(images / "iris/data" / f"{channel}.png", "image/png")
for name, times in [("once", 1), ("twice", 2)]:
    target = details / f"sounding-{name}.png"
    # A second occlusion is simulated from the original alpha pair. Round only
    # after computing the final contribution so both previews quantize once.
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-y",
        "-i", str(images / "sounding/whale/0045.png"), "-i", str(images / "sounding/water/0045.png"),
        "-filter_complex", "[0:v]alphaextract[a];[1:v]alphaextract[m];"
        f"[a][m]lut2=c0='floor(x*pow(1-y/255,{times})+0.5)'",
        "-frames:v", "1", "-pix_fmt", "gray", "-threads", "1", str(target)
    ], check=True)
    assets["sounding/" + name] = uri(target, "image/png")


def font(folder, stem):
    package = ROOT.parent / "node_modules" / folder
    if not package.is_dir():
        package = ROOT.parents[1] / "node_modules" / folder
    return (uri(package / "files" / (stem + ".woff2"), "font/woff2"),
            (package / "LICENSE").read_text().replace("-->", "—>"))


heading, heading_license = font("@fontsource/instrument-serif", "instrument-serif-latin-400-normal")
sans, sans_license = font("@fontsource-variable/inter", "inter-latin-wght-normal")
page = (ROOT / "proof.html").read_text()
guide = ROOT.parents[1] / "skills/open-mograph/references/vfx-cgi.md"
urls = dict(re.findall(r"^\[([^\]]+)\]: (https:[^\n]+)", guide.read_text(), re.M))
for key, value in [
    ("__KEY_URL__", urls["preset"]),
    ("__SAMPLE_URL__", urls["scaler"]),
    ("__LIGHT_URL__", urls["area"]),
    ("__SHADOW_URL__", urls["catcher"]),
    ("__DATA_URL__", urls["channels"]),
    ("__MATTE_URL__", urls["matte"]),
    ("__OVER_URL__", urls["over"]),
    ("/* LICENSES */", heading_license + "\n" + sans_license),
    ("__SERIF__", heading),
    ("__SANS__", sans),
    ("__VIDEO__", uri(movie, "video/mp4")),
    ("/* PASSES */ null", json.dumps(assets, separators=(",", ":"))),
]:
    if page.count(key) != 1:
        raise ValueError(f"Check template marker: {key}")
    page = page.replace(key, value)
program.write_text(page)
for file in [movie, program]:
    print(file, f"{file.stat().st_size:,} bytes")
