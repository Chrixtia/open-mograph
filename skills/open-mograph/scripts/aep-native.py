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
from py_aep.enums import ParagraphJustification, PropertyValueType
from py_aep.models.properties import Property, PropertyGroup, Shape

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
    data = path.read_bytes()
    if len(data) < 12 or data[:4] != b"RIFX" or data[8:12] != b"Egg!":
        raise ValueError("Not a RIFX/Egg! AEP binary")
    end = struct.unpack(">I", data[4:8])[0] + 8
    if not 12 <= end <= len(data):
        raise ValueError("Truncated or invalid RIFX extent")
    tail = data[end:]
    if tail:
        packet = tail.decode("utf-8").strip()
        if not (packet.startswith("<?xpacket begin=") and
                packet.endswith(('<?xpacket end="w"?>', '<?xpacket end="r"?>'))):
            raise ValueError("Unrecognized data after RIFX container")
    return {"containerBytes": end, "xmpBytes": len(tail),
            "xmpSha256": hashlib.sha256(tail).hexdigest()}


def check_exact(project, source, platform):
    """Refuse to rewrite files the backend cannot losslessly serialize as-is."""
    with tempfile.TemporaryDirectory() as temp:
        candidate = Path(temp) / "roundtrip.aep"
        project.save(candidate)
        validate_rifx(candidate)
        py_aep.parse(candidate, platform=platform)
        if candidate.read_bytes() != source.read_bytes():
            raise ValueError("Backend cannot preserve this source byte-for-byte; use AE")


def save(project, output, platform, verify=None):
    new_output(output, ".aep")
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        candidate = Path(temp) / "candidate.aep"
        project.save(candidate)
        validate_rifx(candidate)
        parsed = py_aep.parse(candidate, platform=platform)
        if verify:
            verify(candidate, parsed)
        os.link(candidate, output)


def roundtrip(source, output, platform):
    info = validate_rifx(source)
    app = py_aep.parse(source, platform=platform)
    def verify(candidate, parsed):
        if candidate.read_bytes() != source.read_bytes():
            raise ValueError("Roundtrip changed binary data; no output published")
    save(app.project, output, platform, verify)
    return {"byteIdentical": True, "sha256": digest(output), "version": app.version, **info}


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


NUMERIC = {PropertyValueType.OneD, PropertyValueType.TwoD, PropertyValueType.ThreeD,
           PropertyValueType.TwoD_SPATIAL, PropertyValueType.ThreeD_SPATIAL,
           PropertyValueType.COLOR}


def native_value(value):
    if isinstance(value, Shape):
        if value.feather_points:
            raise ValueError("Shape has feather points")
        return {"vertices": [list(v) for v in value.vertices],
                "inTangents": [list(v) for v in value.in_tangents],
                "outTangents": [list(v) for v in value.out_tangents],
                "closed": value.closed}
    if finite(value):
        return value
    if isinstance(value, (list, tuple)) and all(map(finite, value)):
        return list(value)
    raise ValueError("Unsupported value representation")


def key_controls(k):
    row = {"time": k.time, "label": k.label,
           "inInterpolation": k.in_interpolation_type.name,
           "outInterpolation": k.out_interpolation_type.name}
    for field in ("roving", "spatial_auto_bezier", "spatial_continuous",
                  "temporal_auto_bezier", "temporal_continuous"):
        row[field] = getattr(k, field)
    for field in ("in_spatial_tangent", "out_spatial_tangent"):
        tangent = getattr(k, field)
        if tangent is not None:
            row[field] = list(tangent)
    for field in ("in_temporal_ease", "out_temporal_ease"):
        ease = getattr(k, field)
        if ease is not None:
            row[field] = [{"speed": e.speed, "influence": e.influence} for e in ease]
    return row


def key_record(k):
    return {**key_controls(k), "value": native_value(k.value)}


def read_native(p):
    try:
        if p.expression_enabled or (p.is_separation_leader and p.dimensions_separated):
            raise ValueError("Expression or separated dimensions")
        if p.property_value_type not in NUMERIC | {PropertyValueType.SHAPE}:
            raise ValueError("Unsupported or custom value type")
        if p.keyframes:
            return {"keys": [key_record(k) for k in p.keyframes]}
        return {"value": native_value(p.value)}
    except (AttributeError, NotImplementedError, ValueError, TypeError, IndexError, KeyError) as exc:
        return {"unsupported": str(exc) or "Unavailable"}


def tree(properties, parent=()):
    result = []
    for index, p in enumerate(properties):
        path = [*parent, {"index": index, "matchName": p.match_name}]
        node = {"name": p.name, "matchName": p.match_name, "path": path}
        if isinstance(p, PropertyGroup):
            node["children"] = tree(p.properties, path)
        elif isinstance(p, Property):
            node["valueType"] = p.property_value_type.name
            node.update(read_native(p))
        result.append(node)
    return result


def resolve(layer, path):
    if not isinstance(path, list) or not path:
        raise ValueError("Expected non-empty propertyPath")
    props = layer.properties
    for i, segment in enumerate(path):
        index = segment["index"]
        if type(index) is not int or not 0 <= index < len(props):
            raise ValueError("Invalid propertyPath index")
        p = props[index]
        if p.match_name != segment["matchName"]:
            raise ValueError("Property path matchName mismatch")
        if i < len(path) - 1:
            if not isinstance(p, PropertyGroup):
                raise ValueError("Expected property group")
            props = p.properties
    if not isinstance(p, Property):
        raise ValueError("Expected leaf property")
    return p


def inspect(path, platform, deep=False):
    info = validate_rifx(path)
    app = py_aep.parse(path, platform=platform)
    comps = []
    for c in app.project.compositions:
        layers = []
        for layer in c.layers:
            item = {"id": layer.id, "name": layer.name, "inPoint": layer.in_point,
                    "outPoint": layer.out_point, "locked": layer.locked,
                    "properties": {n: read_prop(layer, n) for n in ("text", *TRACKS)}}
            if deep:
                item.update({"type": type(layer).__name__,
                             "parentId": getattr(layer.parent, "id", None),
                             "sourceId": getattr(getattr(layer, "source", None), "id", None),
                             "threeD": getattr(layer, "three_d_layer", None),
                             "propertyTree": tree(layer.properties)})
            layers.append(item)
        comps.append({"id": c.id, "name": c.name, "width": c.width, "height": c.height,
                      "fps": c.frame_rate, "duration": c.duration, "layers": layers})
    return {"format": FORMAT, "sourceSha256": digest(path), "platform": platform,
            "version": app.version, "binary": info, "comps": comps, "edits": []}


def locate(app, cid, lid):
    c = next((c for c in app.project.compositions if c.id == cid), None)
    return next((l for l in c.layers if l.id == lid), None) if c else None


def compatible(original, value):
    if isinstance(original, dict):
        return (isinstance(value, dict) and set(value) == set(original)
                and type(value["closed"]) is bool
                and all(isinstance(value[k], list) and len(value[k]) == len(original[k])
                        and all(vector(v, 2) for v in value[k])
                        for k in ("vertices", "inTangents", "outTangents")))
    if isinstance(original, str):
        return isinstance(value, str)
    if isinstance(original, list):
        return vector(value, len(original))
    return finite(original) and finite(value)


def equivalent(a, b):
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(equivalent(a[k], b[k]) for k in a)
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return len(a) == len(b) and all(equivalent(x, y) for x, y in zip(a, b))
    if finite(a) and finite(b):
        return math.isclose(a, b, rel_tol=1e-6, abs_tol=1e-6)
    return a == b


def key_metadata(record):
    """Preserve authored animation metadata, not a linear segment's slope.

    py-aep reports LINEAR temporal speed computed from adjacent values; a
    legitimate value edit changes that speed without changing interpolation.
    BEZIER ease (including auto-bezier changes) and spatial tangents remain
    subject to the same strict read-back checks for every addressing method.
    """
    meta = {k: v for k, v in record.items() if k != "value"}
    for side in ("in", "out"):
        field = side + "_temporal_ease"
        if meta.get(side + "Interpolation") == "LINEAR" and field in meta:
            meta[field] = [{k: v for k, v in ease.items() if k != "speed"} for ease in meta[field]]
    return meta


def edit(source, snapshot, output, platform):
    if (snapshot.get("format") != FORMAT or snapshot.get("sourceSha256") != digest(source)
            or snapshot.get("platform") != platform or not snapshot.get("edits")):
        raise ValueError("Expected a matching native snapshot with explicit edits; inspect again")
    source_info = validate_rifx(source)
    app = py_aep.parse(source, platform=platform)
    check_exact(app.project, source, platform)
    # Reparse because serialization may mutate the upstream in-memory model.
    app = py_aep.parse(source, platform=platform)
    tasks, seen, planned_keys = [], set(), {}
    for operation in snapshot["edits"]:
        cid, lid, value = (operation[k] for k in ("compId", "layerId", "value"))
        path, name = operation.get("propertyPath"), operation.get("property")
        if (type(cid) is not int or type(lid) is not int or
                (path is None and name not in ("name", "text", *TRACKS)) or
                (path is not None and name is not None)):
            raise ValueError("Unsupported edit target")
        layer = locate(app, cid, lid)
        if layer is None or layer.locked:
            raise ValueError("Unknown or locked layer")
        prop = resolve(layer, path) if path is not None else (
            None if name == "name" else get_prop(layer, name))
        current = ({"value": layer.name} if name == "name" else
                   read_prop(layer, name) if name == "text" else read_native(prop))
        key = operation.get("keyIndex")
        identity = (cid, lid, id(prop) if prop is not None else "name", key)
        if identity in seen:
            raise ValueError("Duplicate edit")
        seen.add(identity)
        if "unsupported" in current:
            raise ValueError(f"Unsupported property: {current['unsupported']}")
        if key is None:
            original = current.get("value")
        else:
            keys = current.get("keys", [])
            if type(key) is not int or not 1 <= key <= len(keys):
                raise ValueError("Invalid keyIndex")
            original = keys[key - 1]["value"]
        if (not compatible(original, value) or (name == "name" and not value.strip()) or
                (prop is not None and prop.match_name == "ADBE Opacity" and not 0 <= value <= 100)):
            raise ValueError("Invalid property value or missing keyIndex")
        if key is not None:
            planned_keys.setdefault(identity[:-1], {})[key] = value
        tasks.append((cid, lid, layer, prop, path, name, key, value, current))
    for cid, lid, layer, prop, path, name, key, value, current in tasks:
        if name == "name":
            layer.name = value
        elif name == "text":
            doc = prop.value
            doc.text = value
            prop.value = doc
        else:
            native = (Shape(value["vertices"], value["inTangents"], value["outTangents"],
                            closed=value["closed"]) if isinstance(value, dict) else value)
            if key is not None:
                prop.keyframes[key - 1].value = native
            else:
                prop.value = native

    def verify(candidate, parsed):
        if validate_rifx(candidate)["xmpSha256"] != source_info["xmpSha256"]:
            raise ValueError("XMP metadata changed unexpectedly")
        for cid, lid, layer, prop, path, name, key, value, before in tasks:
            after_layer = locate(parsed, cid, lid)
            after = ({"value": after_layer.name} if name == "name" else
                     read_prop(after_layer, name) if name == "text" else
                     read_native(resolve(after_layer, path) if path is not None else get_prop(after_layer, name)))
            if key is None:
                actual = after.get("value")
            else:
                keys = after.get("keys", [])
                if len(keys) != len(before["keys"]) or any(
                        not equivalent(key_metadata(x), key_metadata(y))
                        for x, y in zip(keys, before["keys"])):
                    raise ValueError("Keyframe timing or interpolation changed unexpectedly")
                intended = planned_keys[(cid, lid, id(prop))]
                for index, (old, new) in enumerate(zip(before["keys"], keys), 1):
                    if not equivalent(new["value"], intended.get(index, old["value"])):
                        raise ValueError("Unexpected keyframe value change")
                actual = keys[key - 1]["value"]
            if not equivalent(actual, value):
                raise ValueError("Edited value did not survive serialization")
    save(app.project, output, platform, verify)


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
    read.add_argument("--deep", action="store_true")
    cycle = commands.add_parser("roundtrip")
    cycle.add_argument("source", type=Path)
    cycle.add_argument("output", type=Path)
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
            result = inspect(args.source, args.platform, args.deep)
            with args.output.open("x", encoding="utf-8") as f:
                json.dump(result, f, indent=2, ensure_ascii=False, allow_nan=False)
        elif args.command == "roundtrip":
            print(json.dumps(roundtrip(args.source, args.output, args.platform)))
        else:
            edit(args.source, load(args.snapshot), args.output, args.platform)
        print(f"Saved {args.output}")
    except (ValueError, KeyError, AttributeError, TypeError, OSError, NotImplementedError, UnicodeError) as exc:
        parser.exit(1, f"Native AEP error: {exc}\n")


if __name__ == "__main__":
    main()
