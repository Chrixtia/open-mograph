#!/usr/bin/env python3
"""Headless AEP creation, inspection and targeted edits with Fortiche's py-aep."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import tempfile
import sys

import py_aep
from py_aep.enums import ParagraphJustification

TRACKS = ("position", "scale", "rotation", "opacity")
FORMAT = "open-mograph-native-aep/1"


def finite(value):
    return type(value) in (int, float) and math.isfinite(value)


def positive(value):
    return finite(value) and value > 0


def vector(value, length):
    return isinstance(value, list) and len(value) == length and all(map(finite, value))


def rgb(value):
    if not isinstance(value, str) or len(value) != 7 or not value.startswith("#"):
        raise ValueError("Expected #RRGGBB color")
    return [int(value[i:i+2], 16) / 255 for i in (1, 3, 5)]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def new_output(path, suffix):
    if path.suffix.lower() != suffix or path.exists() or path.is_symlink():
        raise ValueError(f"Choose an unused {suffix} filename: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)


def validate_rifx(path):
    with path.open("rb") as f:
        header = f.read(12)
    if len(header) != 12 or header[:4] != b"RIFX" or header[8:] != b"Egg!":
        raise ValueError("Not a RIFX/Egg! AEP binary")
    if struct.unpack(">I", header[4:8])[0] + 8 != path.stat().st_size:
        raise ValueError("RIFX size mismatch")


def save(project, output, platform):
    new_output(output, ".aep")
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        candidate = Path(temp) / "candidate.aep"
        project.save(candidate)
        validate_rifx(candidate)
        # Reparse the bytes before publishing. This is not an AE compatibility test.
        py_aep.parse(candidate, platform=platform)
        os.link(candidate, output)


def create(board, output, platform, version):
    width, height, fps, frames = (board[k] for k in
                                  ("width", "height", "fps", "durationInFrames"))
    if (not all(type(v) is int and 1 <= v <= 30000 for v in (width, height))
            or not positive(fps) or not 1 <= fps <= 99
            or type(frames) is not int or not 1 <= frames <= fps * 10800):
        raise ValueError("Invalid composition dimensions, fps or duration")
    if not isinstance(board.get("title"), str) or not board["title"].strip():
        raise ValueError("Expected a title")
    if not board.get("scenes"):
        raise ValueError("Expected scenes")
    app = py_aep.new(version=version, platform=platform)
    comp = app.project.root_folder.add_comp(board["title"], width, height, 1.0, frames / fps, fps)
    for scene in reversed(board["scenes"]):
        start, count = scene["startFrame"], scene["durationInFrames"]
        if (type(start) is not int or type(count) is not int or
                start < 0 or count < 1 or start + count > frames):
            raise ValueError("Invalid scene range")
        if scene.get("fx") or scene.get("camera") or scene.get("audioCues") or scene.get("easing"):
            print("Warning: scene effects, cameras, audio and easing are not converted", file=sys.stderr)
        layers = scene.get("aeLayers")
        if not isinstance(layers, list) or not layers:
            raise ValueError("Scene requires explicit aeLayers")
        for item in reversed(layers):
            kind = item["type"]
            name = item["name"]
            extra = {"text": {"text", "fontSize", "color"},
                     "rectangle": {"size", "color"}, "ellipse": {"size", "color"}}
            if kind not in extra or set(item) - {"type", "name", *TRACKS, *extra[kind]}:
                raise ValueError(f"Unsupported layer or field: {name}")
            if not isinstance(name, str) or not name.strip():
                raise ValueError("A layer name is required")
            color = rgb(item["color"])
            if kind == "text":
                if not isinstance(item["text"], str) or not item["text"] or not positive(item["fontSize"]):
                    raise ValueError("Expected text and positive fontSize")
                layer = comp.add_text(item["text"])
                p = layer.text.source_text
                doc = p.value
                doc.font_size = item["fontSize"]
                doc.apply_fill = True
                doc.fill_color = color
                doc.apply_stroke = False
                doc.justification = ParagraphJustification.CENTER_JUSTIFY
                p.value = doc
            else:
                if not vector(item["size"], 2) or not all(map(positive, item["size"])):
                    raise ValueError("Invalid shape size")
                layer = comp.add_shape()
                rect = kind == "rectangle"
                shape = layer.contents.add_property("ADBE Vector Shape - Rect" if rect
                                                    else "ADBE Vector Shape - Ellipse")
                shape.property("ADBE Vector Rect Size" if rect else "ADBE Vector Ellipse Size").value = item["size"]
                fill = layer.contents.add_property("ADBE Vector Graphic - Fill")
                fill.property("ADBE Vector Fill Color").value = color + [1]
            layer.name = name
            layer.in_point = start / fps
            layer.out_point = (start + count) / fps
            for track in TRACKS:
                if track not in item:
                    continue
                keys = item[track]
                if not isinstance(keys, list) or not keys:
                    raise ValueError(f"Expected {track} keys")
                last = -1
                prop = getattr(layer.transform, track)
                for frame, value in keys:
                    if type(frame) is not int or not last < frame < count:
                        raise ValueError(f"Invalid {track} frame")
                    last = frame
                    if track in ("position", "scale"):
                        if not vector(value, 2):
                            raise ValueError(f"Invalid {track} value")
                        value = value + [prop.value[2]]
                    elif not finite(value) or (track == "opacity" and not 0 <= value <= 100):
                        raise ValueError(f"Invalid {track} value")
                    if len(keys) == 1:
                        prop.value = value
                    else:
                        prop.set_value_at_time((start + frame) / fps, value)
    save(app.project, output, platform)


def get_prop(layer, name):
    return layer.text.source_text if name == "text" else getattr(layer.transform, name)


def read_prop(layer, name):
    try:
        p = get_prop(layer, name)
        if p.expression_enabled or (name == "position" and p.dimensions_separated):
            return {"unsupported": "expression or separated dimensions"}
        if name == "text":
            if p.keyframes:
                return {"unsupported": "animated source text"}
            return {"value": p.value.text}
        if p.keyframes:
            return {"keys": [{"time": k.time, "value": k.value} for k in p.keyframes]}
        return {"value": p.value}
    except (AttributeError, NotImplementedError, ValueError, TypeError):
        return {"unsupported": "not available"}


def inspect(path, platform):
    validate_rifx(path)
    app = py_aep.parse(path, platform=platform)
    comps = []
    for c in app.project.compositions:
        layers = []
        for layer in c.layers:
            layers.append({"id": layer.id, "name": layer.name, "inPoint": layer.in_point,
                           "outPoint": layer.out_point, "locked": layer.locked,
                           "properties": {n: read_prop(layer, n) for n in ("text", *TRACKS)}})
        comps.append({"id": c.id, "name": c.name, "width": c.width, "height": c.height,
                      "fps": c.frame_rate, "duration": c.duration, "layers": layers})
    return {"format": FORMAT, "sourceSha256": digest(path), "platform": platform,
            "comps": comps, "edits": []}


def edit(source, snapshot, output, platform):
    if (snapshot.get("format") != FORMAT or snapshot.get("sourceSha256") != digest(source)
            or snapshot.get("platform") != platform or not snapshot.get("edits")):
        raise ValueError("Expected a matching native snapshot with explicit edits; inspect again")
    validate_rifx(source)
    app = py_aep.parse(source, platform=platform)
    tasks, seen = [], set()
    for operation in snapshot["edits"]:
        cid, lid, name, value = (operation[k] for k in ("compId", "layerId", "property", "value"))
        if name not in ("name", "text", *TRACKS) or type(cid) is not int or type(lid) is not int:
            raise ValueError("Unsupported edit target")
        c = next((c for c in app.project.compositions if c.id == cid), None)
        layer = next((l for l in c.layers if l.id == lid), None) if c else None
        if layer is None or layer.locked:
            raise ValueError("Unknown or locked layer")
        key = operation.get("keyIndex")
        identity = (cid, lid, name, key)
        if identity in seen:
            raise ValueError("Duplicate edit")
        seen.add(identity)
        current = {"value": layer.name} if name == "name" else read_prop(layer, name)
        if "unsupported" in current:
            raise ValueError(f"Unsupported property: {name}")
        prop = None if name == "name" else get_prop(layer, name)
        if key is None:
            original = current.get("value")
        else:
            keys = current.get("keys", [])
            if type(key) is not int or not 1 <= key <= len(keys):
                raise ValueError("Invalid keyIndex")
            original = keys[key - 1]["value"]
        if isinstance(original, str):
            valid = isinstance(value, str) and (name != "name" or bool(value.strip()))
        elif isinstance(original, list):
            valid = vector(value, len(original))
        else:
            valid = finite(original) and finite(value)
        if not valid or (name == "opacity" and not 0 <= value <= 100):
            raise ValueError(f"Invalid {name} value or missing keyIndex")
        tasks.append((layer, prop, name, key, value))
    for layer, prop, name, key, value in tasks:
        if name == "name":
            layer.name = value
        elif name == "text":
            doc = prop.value
            doc.text = value
            prop.value = doc
        elif key is not None:
            prop.keyframes[key - 1].value = value
        else:
            prop.value = value
    save(app.project, output, platform)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--platform", choices=["windows", "macos"], default="windows")
    commands = parser.add_subparsers(dest="command", required=True)
    make = commands.add_parser("create")
    make.add_argument("board", type=Path)
    make.add_argument("output", type=Path)
    make.add_argument("--version", default="24.0x55")
    read = commands.add_parser("inspect")
    read.add_argument("source", type=Path)
    read.add_argument("output", type=Path)
    patch = commands.add_parser("edit")
    patch.add_argument("source", type=Path)
    patch.add_argument("snapshot", type=Path)
    patch.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "create":
            create(load(args.board), args.output, args.platform, args.version)
        elif args.command == "inspect":
            new_output(args.output, ".json")
            result = inspect(args.source, args.platform)
            with args.output.open("x", encoding="utf-8") as f:
                json.dump(result, f, indent=2, ensure_ascii=False, allow_nan=False)
        else:
            edit(args.source, load(args.snapshot), args.output, args.platform)
        print(f"Saved {args.output}")
    except (ValueError, KeyError, AttributeError, TypeError, OSError, NotImplementedError) as exc:
        parser.exit(1, f"Native AEP error: {exc}\n")


if __name__ == "__main__":
    main()
