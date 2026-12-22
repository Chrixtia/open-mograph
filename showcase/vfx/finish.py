"""Encode a study and check every presentation frame. See README for visual review."""
import argparse
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("frames", type=Path, help="Directory named lift, iris or sounding")
parser.add_argument("output", type=Path, help="MP4 viewing copy")
parser.add_argument("--sheets", type=Path, help="Write three sequential sheets of 80 frames")
args = parser.parse_args()
board = json.loads((root / (args.frames.name + ".json")).read_text())
n, fps = board["durationInFrames"], board["fps"]
expected = [f"{i:04}.png" for i in range(n)]
if sorted(p.name for p in args.frames.glob("*.png")) != expected:
    raise SystemExit(f"Expected exactly {expected[0]} through {expected[-1]} in {args.frames}")

args.output.parent.mkdir(parents=True, exist_ok=True)
ffmpeg = ["ffmpeg", "-loglevel", "error", "-nostdin", "-xerror", "-y"]
subprocess.run(ffmpeg + [
    "-framerate", str(fps), "-i", str(args.frames / "%04d.png"), "-frames:v", str(n),
    # Set frame metadata as well as encoder options. Some FFmpeg versions
    # otherwise let unspecified PNG tags replace the requested primaries/TRC.
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,"
           "setparams=range=limited:color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1",
    "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-threads", "3",
    "-movflags", "+faststart", str(args.output)
], check=True)
info = json.loads(subprocess.check_output([
    "ffprobe", "-loglevel", "error", "-show_frames", "-show_streams", "-select_streams", "v:0",
    "-show_entries", "stream=codec_name,duration,avg_frame_rate,width,height,nb_frames,"
                     "color_space,color_transfer,color_range,color_primaries:frame=pts_time",
    "-of", "json", str(args.output)
]))
stream, frames = info["streams"][0], info["frames"]
if (stream["avg_frame_rate"] != f"{fps}/1" or len(frames) != n
        or abs(float(stream["duration"]) - n/fps) > 1e-5
        or (stream["width"], stream["height"]) != (board["width"], board["height"])
        or stream.get("color_space") != "bt709" or stream.get("color_range") != "tv"
        or stream.get("color_primaries") != "bt709" or stream.get("color_transfer") != "iec61966-2-1"
        or any(abs(float(f["pts_time"]) - i/fps) > 1e-5 for i, f in enumerate(frames))):
    raise RuntimeError(f"Unexpected format or presentation timing {stream}")
print(args.output, stream, flush=True)
if args.sheets:
    args.sheets.mkdir(parents=True, exist_ok=True)
    subprocess.run(ffmpeg + [
        "-i", str(args.output), "-vf",
        "scale=108:108:flags=lanczos,tile=10x8:padding=1:margin=1:color=white",
        "-q:v", "2", str(args.sheets / (args.frames.name + "-%02d.jpg"))
    ], check=True)
