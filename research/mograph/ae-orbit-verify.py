"""Check received Orbit host artifacts for the AE-01 smoke test."""

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import subprocess


WIDTH = HEIGHT = 1080
FPS = 60
FRAME = 20
ARTIFACTS = ("Before.json", "After.json", "Original.aep", "Reopened.aep", "Before.png", "After.png")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def file_digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_json(path):
    value = json.loads(path.read_text(encoding="utf-8-sig"))
    require(isinstance(value, dict), f"Expected an object in {path.name}")
    return value


def check_files(directory, declared, names):
    require(isinstance(declared, dict), "Missing artifact digests")
    digests = {}
    for name in names:
        digest = file_digest(directory / name)
        require(digest == declared.get(name), f"Digest mismatch for {name}")
        digests[name] = digest
    return digests


def close_to(value, expected):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isclose(
        value, expected, rel_tol=0, abs_tol=1e-6,
    )


def check_snapshot(path, headline, opacity_frame):
    snapshot = read_json(path)
    require(snapshot["format"] == "open-mograph-ae/1" and snapshot["edits"] == [],
            f"{path.name} is not a read-only AE bridge snapshot")
    (comp,) = snapshot["comps"]
    require(
        comp["name"] == "Orbit" and comp["width"] == WIDTH and comp["height"] == HEIGHT
        and close_to(comp["fps"], FPS) and close_to(comp["duration"], 3),
        f"Unexpected Orbit composition settings in {path.name}",
    )
    layers = comp["layers"]
    require([layer["name"] for layer in layers] == ["Headline", "Disc", "Paper"],
            f"Unexpected layer order in {path.name}")
    require([layer["index"] for layer in layers] == [1, 2, 3] and
            all(type(layer["id"]) is int and layer["id"] > 0 for layer in layers) and
            len({layer["id"] for layer in layers}) == 3,
            f"Invalid layer identity in {path.name}")
    properties = layers[0]["properties"]
    require(properties.pop("text") == {"value": headline}, f"Unexpected editable headline in {path.name}")
    opacity = properties["opacity"]["keys"]
    require(len(opacity) == 2, f"Expected two editable opacity keys in {path.name}")
    require(close_to(opacity[0]["time"], 0) and opacity[0]["value"] == 0
            and close_to(opacity[1]["time"], opacity_frame / FPS) and opacity[1]["value"] == 100,
            f"Unexpected editable opacity timing in {path.name}")
    del opacity[1]["time"]
    return comp


def check_aep(path):
    with path.open("rb") as stream:
        header = stream.read(12)
    require(header.startswith(b"RIFX") and header[8:12] == b"Egg!" and path.stat().st_size > 12,
            f"Expected a binary After Effects project in {path.name}")


def decode_rgb(path):
    with path.open("rb") as stream:
        header = stream.read(24)
    require(len(header) == 24 and header[:16] == b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR",
            f"Expected a PNG in {path.name}")
    require(struct.unpack(">II", header[16:]) == (WIDTH, HEIGHT), f"Unexpected dimensions in {path.name}")
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-frames:v", "1",
        "-c:v", "rawvideo", "-pix_fmt", "rgb24", "-threads:v", "1", "-f", "rawvideo", "pipe:1",
    ], timeout=30)


def compare_frames(before_path, after_path):
    before, after = decode_rgb(before_path), decode_rgb(after_path)
    require(len(before) == len(after) == WIDTH * HEIGHT * 3, "Unexpected decoded frame size")
    row_bytes = WIDTH * 3
    corner_bytes = 64 * 3
    require(all(
        before[offset:offset + corner_bytes] == after[offset:offset + corner_bytes]
        for offset in range(0, 64 * row_bytes, row_bytes)
    ), "The unchanged top-left corner differs")
    changed = 0
    for y in range(400, 820):
        start = y * row_bytes + 80 * 3
        end = y * row_bytes + 1000 * 3
        for offset in range(start, end, 3):
            if any(abs(before[offset + channel] - after[offset + channel]) >= 8 for channel in range(3)):
                changed += 1
    require(changed >= 300, "Expected at least 300 changed pixels in the title region")
    return changed


def verify(bundle, evidence):
    require(bundle.resolve() != evidence.resolve(), "Use a separate evidence directory")
    manifest = read_json(bundle / "manifest.json")
    host = read_json(evidence / "host.json")
    require(manifest.get("schemaVersion") == host.get("schemaVersion") == 1, "Unsupported manifest version")
    require(
        isinstance(manifest.get("revision"), str) and re.fullmatch(r"[0-9a-f]{40}", manifest["revision"])
        and manifest["revision"] == host.get("revision")
        and manifest.get("fixtureSha256") == host.get("fixtureSha256"),
        "Evidence revision or fixture differs from the bundle",
    )
    platform, route = host["platform"], host["route"]
    require(platform in ("windows", "macos") and route in ("native", "jsx"), "Unknown platform or route")
    require(
        isinstance(host.get("build"), str) and re.fullmatch(r"\d+\.\d+(?:\.\d+)?x\d+", host["build"])
        and isinstance(host.get("renderer"), str) and host["renderer"].strip()
        and isinstance(host.get("dependencies"), list)
        and all(isinstance(item, str) and item.strip() for item in host["dependencies"])
        and host.get("frame") == FRAME,
        "Expected exact Adobe build, renderer, dependencies and displayed frame 20",
    )

    source = f"Orbit-{platform}.aep" if route == "native" else "Orbit.jsx"
    bundle_digests = check_files(bundle, manifest["artifacts"], ("Orbit.json", "Inspect.jsx", source))
    require(bundle_digests["Orbit.json"] == manifest["fixtureSha256"], "Bundle fixture digest mismatch")
    digests = check_files(evidence, host["artifacts"], ARTIFACTS)
    if route == "native":
        require(digests["Original.aep"] == bundle_digests[source], "Original native project differs from the bundle")
    require(digests["Original.aep"] != digests["Reopened.aep"], "Original and reopened projects are identical")
    check_aep(evidence / "Original.aep")
    check_aep(evidence / "Reopened.aep")
    before = check_snapshot(evidence / "Before.json", "ORBIT", 20)
    after = check_snapshot(evidence / "After.json", "ORBIT EDITED", 32)
    require(before == after, "Unexpected snapshot changes beyond text and the second opacity key")
    changed = compare_frames(evidence / "Before.png", evidence / "After.png")
    return {
        "artifactCheck": "pass",
        "hostProvenanceVerified": False,
        "host": {key: host[key] for key in ("platform", "build", "renderer", "route", "dependencies", "frame")},
        "revision": manifest["revision"],
        "fixtureSha256": manifest["fixtureSha256"],
        "changedTitlePixels": changed,
        "artifacts": digests,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle", type=Path)
    parser.add_argument("evidence", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(verify(args.bundle, args.evidence), indent=2))
    except (OSError, ValueError, TypeError, KeyError, subprocess.SubprocessError) as error:
        parser.exit(1, f"Orbit evidence failed: {error}\n")


if __name__ == "__main__":
    main()
