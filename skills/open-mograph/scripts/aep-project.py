#!/usr/bin/env python3
"""Verified structural edit transactions for native AE projects; does not render or execute expressions."""
import argparse
import base64
import binascii
from copy import deepcopy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import struct
from collections import Counter
import zlib

import py_aep
from py_aep.models.properties import Property, PropertyGroup, MarkerValue
from py_aep.enums import TrackMatteType, KeyframeInterpolationType
from py_aep.models.properties.gradient import Gradient

spec = importlib.util.spec_from_file_location("native", Path(__file__).with_name("aep-native.py"))
native = importlib.util.module_from_spec(spec)
spec.loader.exec_module(native)
FORMAT = "open-mograph-aep-transaction/1"
UNDO = "open-mograph-aep-undo/1"
# Explicit resource ceiling before allocating, decoding or decompressing.
MAX_PROJECT_BYTES = 256 * 1024 * 1024
MAX_COMPRESSED_BYTES = MAX_PROJECT_BYTES + (MAX_PROJECT_BYTES >> 12) + (MAX_PROJECT_BYTES >> 14) + (MAX_PROJECT_BYTES >> 25) + 13
MAX_ENCODED_BYTES = 4 * ((MAX_COMPRESSED_BYTES + 2) // 3)
MAX_JOURNAL_BYTES = MAX_ENCODED_BYTES + 1024 * 1024


def bounded_read(path, limit):
    with path.open("rb") as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError(f"File exceeds supported {limit}-byte limit")
    return data


def load_undo(path):
    record = json.loads(bounded_read(path, MAX_JOURNAL_BYTES))
    if not isinstance(record, dict):
        raise ValueError("Malformed undo record")
    return record


def sha(data):
    return hashlib.sha256(data).hexdigest()


def root_records(data):
    """Independent RIFX root scan of on-disk chunks, including pad bytes."""
    end = struct.unpack_from(">I", data, 4)[0] + 8
    counts = Counter()
    result = {}
    pos = 12
    while pos < end:
        if pos + 8 > end:
            raise ValueError("Truncated RIFX chunk header")
        tag = data[pos:pos+4]
        size = struct.unpack_from(">I", data, pos+4)[0]
        stop = pos + 8 + size + (size & 1)
        if stop > end:
            raise ValueError("RIFX chunk exceeds root extent")
        subtype = data[pos+8:pos+12] if tag == b"LIST" and size >= 4 else b""
        key = (tag + (b":" + subtype if subtype else b"")).decode("ascii", errors="backslashreplace")
        counts[key] += 1
        # Fold contains the project-item hierarchy; item/layer scopes cover it.
        if key != "LIST:Fold":
            result[f"{key}#{counts[key]}"] = sha(data[pos:stop])
        pos = stop
    return result


def raw_state(app):
    # The upstream chunk APIs are version-pinned. Hash actual serialized chunks,
    # not just decoded JSON, so opaque effect/plugin payloads in untouched
    # layers/items are covered too.
    result = {}
    for item in app.project.items.values():
        if item.id and getattr(item, "_item_list", None) is not None:
            if type(item).__name__ == "FolderItem":
                # The Sfdr list embeds child item payloads. Each child has its
                # own scope; including it here would count a legitimate child
                # edit as a change to every ancestor folder.
                chunks = [ch for ch in item._item_list.chunks
                          if getattr(ch, "list_type", None) != "Sfdr"]
                data = b"".join(ch.tobytes() for ch in chunks)
            else:
                data = item._item_list.tobytes()
            result[f"item:{item.id}"] = sha(data + b"\x00parent:" + str(getattr(item.parent_folder, "id", None)).encode("ascii"))
    for comp in app.project.compositions:
        for layer in comp.layers:
            result[f"layer:{comp.id}:{layer.id}"] = sha(layer._layer_list.tobytes())
    return result


def walk(properties, path=()):
    for i, p in enumerate(properties):
        here = [*path, {"index": i, "matchName": p.match_name}]
        if isinstance(p, PropertyGroup):
            yield from walk(p.properties, here)
        elif isinstance(p, Property):
            yield here, p


def inventory(source, platform):
    native.validate_rifx(source)
    app = py_aep.parse(source, platform=platform)
    items = [{"id": i.id, "name": i.name, "type": type(i).__name__}
             for i in app.project.items.values()]
    comps = []
    for c in app.project.compositions:
        layers = []
        for l in c.layers:
            expressions, gradients = [], []
            for path, p in walk(l.properties):
                if p.expression:
                    expressions.append({"propertyPath": path, "expression": p.expression,
                                        "enabled": p.expression_enabled})
                if p.match_name == "ADBE Vector Grad Colors":
                    values = [(i+1, k.value) for i,k in enumerate(p.keyframes)] if p.keyframes else [(None,p.value)]
                    for index, g in values:
                        if isinstance(g, Gradient):
                            gradients.append({"propertyPath": path, "keyIndex": index,
                                              "colors": [{"offset": x.offset, "midpoint": x.midpoint,
                                                          "color": list(x.color)} for x in g.color_stops],
                                              "alpha": [{"offset": x.offset, "midpoint": x.midpoint,
                                                         "alpha": x.alpha} for x in g.alpha_stops]})
            layers.append({"id": l.id, "name": l.name, "type": type(l).__name__,
                           "locked": l.locked, "parentId": getattr(l.parent, "id", None),
                           "sourceId": getattr(getattr(l, "source", None), "id", None),
                           "expressions": expressions, "gradients": gradients})
        comps.append({"id": c.id, "name": c.name, "width": c.width, "height": c.height,
                      "fps": c.frame_rate, "duration": c.duration, "renderer": c.renderer, "layers": layers,
                      "markers": [{"time": k.time, "comment": k.value.comment}
                                  for k in c.marker_property.keyframes]})
    return {"format": FORMAT, "sourceSha256": native.digest(source), "platform": platform,
            "version": app.version, "items": items, "comps": comps,
            "renderQueue": [{"queueIndex": i+1, "compId": rq.comp.id, "comment": rq.comment,
                             "render": rq.render} for i,rq in enumerate(app.project.render_queue.items)],
            "chunkHashes": raw_state(app), "operations": []}


def comp_by_id(app, cid):
    if type(cid) is not int:
        raise ValueError("Invalid compId")
    c = next((c for c in app.project.compositions if c.id == cid), None)
    if c is None:
        raise ValueError("Unknown composition")
    return c


def layer_by_id(app, cid, lid, locked=False):
    if type(lid) is not int:
        raise ValueError("Invalid layerId")
    l = native.locate(app, cid, lid)
    if l is None or (l.locked and not locked):
        raise ValueError("Unknown or locked layer")
    return l


def prop_for(layer, op):
    if "propertyPath" in op:
        return native.resolve(layer, op["propertyPath"])
    name = op.get("property")
    if name not in (*native.TRACKS, "text"):
        raise ValueError("Specify a propertyPath or supported shorthand")
    return native.get_prop(layer, name)


def string(v):
    if not isinstance(v, str) or "\x00" in v:
        raise ValueError("Expected a string without NUL")
    return v


def flag(v):
    if type(v) is not bool:
        raise ValueError("Expected boolean")
    return v


def key_time(c, op):
    frame = op["frame"]
    if type(frame) is not int or not 0 <= frame < round(c.duration * c.frame_rate):
        raise ValueError("Frame outside composition")
    return frame / c.frame_rate


def authored_key_records(prop):
    records = [native.key_record(key) for key in prop.keyframes]
    for record in records:
        for direction in ("in", "out"):
            if record[direction + "Interpolation"] == "LINEAR":
                # The backend derives this speed from the adjacent key and span.
                for ease in record.get(direction + "_temporal_ease", ()):
                    del ease["speed"]
    return records


def prop_data(p):
    # Expressions are stored, never evaluated.
    if p.property_value_type in native.NUMERIC | {native.PropertyValueType.SHAPE}:
        return ([native.key_record(k) for k in p.keyframes] if p.keyframes
                else native.native_value(p.value))
    return None


def checked_source(app, cid, source_id):
    if type(source_id) is not int:
        raise ValueError("Invalid sourceId")
    item = app.project.items.get(source_id)
    if item is None or type(item).__name__ not in ("CompItem", "FootageItem"):
        raise ValueError("Invalid source item")
    pending = [item]
    visited = set()
    while pending:
        node = pending.pop()
        if node.id == cid:
            raise ValueError("Composition source cycle")
        if node.id in visited:
            continue
        visited.add(node.id)
        if type(node).__name__ == "CompItem":
            pending.extend(x for l in node.layers if (x := getattr(l, "source", None)) is not None)
    return item


def validate_value_index(prop, index):
    if prop.keyframes:
        if type(index) is not int or not 1 <= index <= len(prop.keyframes):
            raise ValueError("Expected existing 1-based keyIndex")
    elif index is not None:
        raise ValueError("Static property cannot have keyIndex")


def sequence_state(prop, value_state):
    if prop.keyframes:
        return {"keys": [{**native.key_metadata(native.key_controls(k)),
                           "value": value_state(k.value)} for k in prop.keyframes]}
    return {"value": value_state(prop.value)}


def sequence_plan(states, prop, value_state, target):
    # Shared expected state supports independent changes on the same property
    # without weakening the verification of untouched keys.
    key = ("sequence", id(prop))
    current = sequence_state(prop, value_state)
    state = states.setdefault(key, {"expected": current, "targets": set()})
    if not native.equivalent(current, state["expected"]):
        raise ValueError("Property sequence changed outside verified edits")
    if target in state["targets"]:
        raise ValueError("Duplicate sequence edit")
    state["targets"].add(target)
    return state["expected"]


def text_state(doc):
    # The COS inner document holds text and all authored character/paragraph
    # runs; the outer composition cache can legitimately be rebuilt by AE.
    return deepcopy(doc._doc["0"])


def text_styles(doc):
    inner = doc._doc["0"]
    styles = []
    for field in ("5", "6"):
        runs = inner.get(field, {}).get("0", [])
        if not runs:
            raise ValueError("Missing text style runs")
        distinct = [r["0"] for r in runs]
        if any(r != distinct[0] for r in distinct):
            raise ValueError("Mixed text styling requires a deliberate style-run mapping")
        styles.append(deepcopy(distinct[0]))
    return styles


def gradient_state(g):
    if not isinstance(g, Gradient):
        raise ValueError("Expected gradient")
    return {"version": g.version, "colors": [[s.offset, s.midpoint, list(s.color)] for s in g.color_stops],
            "alphas": [[s.offset, s.midpoint, s.alpha] for s in g.alpha_stops]}


def operation(app, op, touched, new_ids, effect_states):
    """Apply one allowlisted operation, return a read-back verifier."""
    kind = op["op"]
    if kind == "add-comp":
        w, h, fps, duration = (op[k] for k in ("width", "height", "fps", "duration"))
        if (type(w) is not int or type(h) is not int or not 1 <= w <= 30000 or
                not 1 <= h <= 30000 or not native.positive(fps) or not 1 <= fps <= 99 or
                not native.positive(duration) or duration > 10800):
            raise ValueError("Invalid composition dimensions/timing")
        c = app.project.root_folder.add_comp(string(op["name"]), w, h, 1, duration, fps)
        new_ids.add(f"item:{c.id}")
        cid = c.id
        return lambda a: (lambda x: x.name == op["name"] and x.width == w and x.height == h
                          and native.equivalent(x.frame_rate, fps) and native.equivalent(x.duration, duration))(comp_by_id(a, cid))
    cid = op["compId"]
    c = comp_by_id(app, cid)
    if kind == "set-render-queue":
        index, field, value = op["queueIndex"], op["field"], op["value"]
        def queue_item(a):
            items = a.project.render_queue.items
            if type(index) is not int or not 1 <= index <= len(items) or items[index-1].comp.id != cid:
                raise ValueError("Render queue index/comp mismatch")
            return items[index-1]
        if field == "comment":
            string(value)
        elif field == "render":
            flag(value)
        else:
            raise ValueError("Unsupported render queue field")
        setattr(queue_item(app), field, value)
        return lambda a: getattr(queue_item(a), field) == value
    touched.add(f"item:{cid}")
    if kind == "set-renderer-quality":
        value = op["value"]
        if c.renderer != "ADBE Calder" or type(value) is not int or not 0 <= value <= 100:
            raise ValueError("Expected Advanced 3D renderer and integer quality")
        c.renderer_options.quality = value
        return lambda a: comp_by_id(a, cid).renderer_options.quality == value
    if kind == "set-comp":
        field, value = op["field"], op["value"]
        if field in ("name", "comment"):
            string(value)
        elif field in ("motion_blur", "hide_shy_layers"):
            flag(value)
        else:
            raise ValueError("Unsupported composition field")
        setattr(c, field, value)
        return lambda a: getattr(comp_by_id(a, cid), field) == value
    if kind == "add-layer":
        typ = op["kind"]
        name = string(op["name"])
        if typ == "text":
            l = c.add_text(string(op["text"]))
        elif typ == "shape":
            l = c.add_shape()
        elif typ == "null":
            l = c.add_null()
        elif typ == "camera":
            l = c.add_camera(name, [c.width / 2, c.height / 2])
        elif typ == "light":
            l = c.add_light(name, [c.width / 2, c.height / 2])
        elif typ == "source":
            item = checked_source(app, cid, op["sourceId"])
            l = c.add(item)
        else:
            raise ValueError("Unsupported layer kind")
        l.name = name
        lid = l.id
        new_ids.add(f"layer:{cid}:{lid}")
        # Adding a null may introduce a solid backing footage/folder. New items
        # are separately reported, and existing untouched item hashes still checked.
        expected_type = type(l).__name__
        source_id = getattr(getattr(l, "source", None), "id", None)
        def verify_layer(a):
            x = layer_by_id(a, cid, lid, locked=True)
            return (x.name == name and type(x).__name__ == expected_type
                    and getattr(getattr(x, "source", None), "id", None) == source_id
                    and (typ != "text" or x.text.source_text.value.text == op["text"]))
        return verify_layer
    if kind == "marker" and "layerId" not in op:
        p = c.marker_property
        get = lambda a: comp_by_id(a, cid).marker_property
    else:
        lid = op["layerId"]
        l = layer_by_id(app, cid, lid)
        touched.add(f"layer:{cid}:{lid}")
        get_layer = lambda a: layer_by_id(a, cid, lid, locked=True)
        if kind == "set-layer":
            field, value = op["field"], op["value"]
            if field in ("name", "comment"):
                string(value)
            elif field in ("enabled", "shy", "motion_blur", "guide_layer"):
                flag(value)
            else:
                raise ValueError("Unsupported layer field")
            setattr(l, field, value)
            return lambda a: getattr(get_layer(a), field) == value
        if kind == "set-parent":
            pid = op["parentId"]
            parent = None if pid is None else layer_by_id(app, cid, pid, locked=True)
            ancestor = parent
            while ancestor is not None:
                if ancestor.id == lid:
                    raise ValueError("Parent cycle")
                ancestor = ancestor.parent
            l.set_parent_with_jump(parent)
            return lambda a: getattr(get_layer(a).parent, "id", None) == pid
        if kind == "set-track-matte":
            mid = op["matteId"]
            mode = TrackMatteType[op["mode"]]
            old = getattr(l, "track_matte_layer", None)
            if old is not None:
                touched.add(f"layer:{cid}:{old.id}")
            if mid is None:
                if mode != TrackMatteType.NO_TRACK_MATTE:
                    raise ValueError("No matte requires NO_TRACK_MATTE")
                l.remove_track_matte()
            else:
                if mid == lid or mode == TrackMatteType.NO_TRACK_MATTE:
                    raise ValueError("Invalid matte")
                matte = layer_by_id(app, cid, mid)
                touched.add(f"layer:{cid}:{mid}")
                l.set_track_matte(matte, mode)
            return lambda a: (getattr(get_layer(a).track_matte_layer, "id", None) == mid
                              and get_layer(a).track_matte_type == mode)
        if kind == "replace-source":
            item = checked_source(app, cid, op["sourceId"])
            l.replace_source(item, fix_expressions=False)
            return lambda a: getattr(get_layer(a).source, "id", None) == item.id
        if kind == "set-effect-parameter":
            import aep_preset_codec as codec
            path = op["propertyPath"]
            if len(path) < 3 or path[0]["matchName"] != "ADBE Effect Parade":
                raise ValueError("Expected a nested effect property path")
            p = native.resolve(l,path)
            if p.expression_enabled or p.property_value_type not in native.NUMERIC:
                raise ValueError("Expected decoded non-expression numeric effect parameter")
            before = native.read_native(p)
            old_effect_blocks = codec.effect_hashes(l.effects)
            state = effect_states.setdefault((cid, lid), {"blocks": old_effect_blocks, "parameters": {}, "targets": set()})
            if state["blocks"] != old_effect_blocks:
                raise ValueError("Effect blocks changed outside verified parameter edits")
            effect_index = path[1]["index"]
            if not 0 <= effect_index < len(old_effect_blocks) or old_effect_blocks[effect_index][0] != path[1]["matchName"]:
                raise ValueError("Effect instance block/path mismatch")
            if "unsupported" in before:
                raise ValueError("Unsupported effect parameter")
            param_id = tuple((segment["index"], segment["matchName"]) for segment in path)
            if param_id in state["parameters"] and not native.equivalent(before, state["parameters"][param_id]):
                raise ValueError("Effect parameter metadata changed between edits")
            idx, value = op.get("keyIndex"), op["value"]
            target = (param_id, idx)
            if target in state["targets"]:
                raise ValueError("Duplicate effect parameter edit")
            state["targets"].add(target)
            if idx is None:
                if p.keyframes or not native.compatible(before.get("value"),value):
                    raise ValueError("Expected compatible static value")
                p.value = value
                before = {"value": value}
            else:
                keys = before.get("keys",[])
                if type(idx) is not int or not 1 <= idx <= len(keys) or not native.compatible(keys[idx-1]["value"],value):
                    raise ValueError("Invalid effect key/value")
                keys[idx-1]["value"] = value
                p.keyframes[idx-1].value = value
            expected = codec.effect_hashes(l.effects)
            if (len(expected) != len(old_effect_blocks) or
                    any(a != b for i,(a,b) in enumerate(zip(expected,old_effect_blocks)) if i != effect_index)):
                raise ValueError("Unrelated effect block changed")
            state["blocks"] = expected
            state["parameters"][param_id] = before
            def verify_effect_param(a):
                after_layer = get_layer(a)
                actual = codec.effect_hashes(after_layer.effects)
                after = native.read_native(native.resolve(after_layer,path))
                return (actual == state["blocks"] and
                        native.equivalent(after, state["parameters"][param_id]))
            return verify_effect_param
        if kind == "apply-ffx":
            import aep_preset_codec as codec
            data = bounded_read(Path(string(op["presetPath"])), codec.MAX_FFX_BYTES)
            if codec.sha(data) != op["presetSha256"]:
                raise ValueError("FFX checksum mismatch")
            verify, expected, report = codec.apply_native(app, l, data, op.get("allowExternal", False))
            return verify
        if kind == "add-effect":
            match = string(op["matchName"])
            before = len(l.effects.properties)
            effect = l.effects.add_property(match)
            # Match name, not localized display name.
            actual = effect.match_name
            if actual != match:
                raise ValueError("Effect match name mismatch")
            return lambda a: (len(get_layer(a).effects.properties) == before + 1
                              and get_layer(a).effects.properties[-1].match_name == match)
        if kind == "marker":
            p = l.marker
            get = lambda a: get_layer(a).marker
        else:
            p = prop_for(l, op)
            get = lambda a: prop_for(get_layer(a), op)
    if kind == "marker":
        t, comment = key_time(c, op), string(op["comment"])
        if any(native.equivalent(k.time, t) for k in p.keyframes):
            raise ValueError("Existing marker at this frame")
        p.set_value_at_time(t, MarkerValue(comment=comment))
        return lambda a: any(native.equivalent(k.time, t) and k.value.comment == comment
                             for k in get(a).keyframes)
    if kind == "set-expression":
        expr, enabled = string(op["expression"]), flag(op["enabled"])
        if enabled and not expr or not p.can_set_expression:
            raise ValueError("Expression cannot be set/enabled")
        before = prop_data(p)
        p.expression = expr
        p.expression_enabled = enabled
        return lambda a: (get(a).expression == expr and get(a).expression_enabled == enabled
                          and native.equivalent(prop_data(get(a)), before))
    if kind == "set-text":
        if p.property_value_type != native.PropertyValueType.TEXT_DOCUMENT or p.expression_enabled:
            raise ValueError("Expected non-expression source text")
        value = string(op["value"])
        index = op.get("keyIndex")
        validate_value_index(p, index)
        before = sequence_plan(effect_states, p, text_state, index)
        doc = p.keyframes[index-1].value if index is not None else p.value
        # The pinned backend redistributes runs on text replacement. Refuse
        # mixed-style target documents until a deliberate run mapping exists.
        styles = text_styles(doc)
        doc.text = value
        if doc.text != value or text_styles(doc) != styles:
            raise ValueError("Text replacement changed authored styles")
        if index is not None:
            p.keyframes[index-1].value = doc
            before["keys"][index-1]["value"] = text_state(doc)
        else:
            p.value = doc
            before["value"] = text_state(doc)
        return lambda a: native.equivalent(sequence_state(get(a), text_state), before)
    if kind == "set-gradient-stop":
        if p.expression_enabled:
            raise ValueError("Expression-driven gradient")
        index = op.get("keyIndex")
        validate_value_index(p, index)
        g = p.keyframes[index-1].value if index is not None else p.value
        stop, value = op["stopIndex"], op["color"]
        if (not isinstance(g, Gradient) or type(stop) is not int or not 1 <= stop <= len(g.color_stops)
                or not native.vector(value, 3) or not all(0 <= v <= 1 for v in value)):
            raise ValueError("Invalid gradient stop")
        before = sequence_plan(effect_states, p, gradient_state, (index, stop))
        target = before["keys"][index-1]["value"] if index is not None else before["value"]
        target["colors"][stop-1][2] = value
        g.color_stops[stop-1].color = tuple(value)
        if index is not None:
            p.keyframes[index-1].value = g
        else:
            p.value = g
        return lambda a: native.equivalent(sequence_state(get(a), gradient_state), before)
    if kind == "set-key-interpolation":
        if p.expression_enabled or p.property_value_type not in native.NUMERIC:
            raise ValueError("Unsupported key interpolation target")
        idx = op["keyIndex"]
        if type(idx) is not int or not 1 <= idx <= len(p.keyframes):
            raise ValueError("Invalid keyIndex")
        before = [native.key_record(k) for k in p.keyframes]
        k = p.keyframes[idx - 1]
        k.in_interpolation_type = KeyframeInterpolationType[op["inInterpolation"]]
        k.out_interpolation_type = KeyframeInterpolationType[op["outInterpolation"]]
        def verify_interpolation(a):
            after = [native.key_record(k) for k in get(a).keyframes]
            return (len(after) == len(before) and
                    native.equivalent([{"time":k["time"],"value":k["value"]} for k in after],
                                      [{"time":k["time"],"value":k["value"]} for k in before])
                    and after[idx-1]["inInterpolation"] == op["inInterpolation"]
                    and after[idx-1]["outInterpolation"] == op["outInterpolation"])
        return verify_interpolation
    if kind in ("insert-key", "remove-key", "move-key"):
        if p.expression_enabled or p.property_value_type not in native.NUMERIC or (
                p.is_separation_leader and p.dimensions_separated):
            raise ValueError("Only non-expression numeric properties support this key operation")
        old = [native.key_record(k) for k in p.keyframes]
        if kind == "insert-key":
            t, value = key_time(c, op), op["value"]
            sample = old[0]["value"] if old else native.native_value(p.value)
            if not native.compatible(sample, value) or any(native.equivalent(k["time"], t) for k in old):
                raise ValueError("Invalid key value or duplicate frame")
            p.set_value_at_time(t, value)
            def verify_key(a):
                keys = [native.key_record(k) for k in get(a).keyframes]
                inserted = [k for k in keys if native.equivalent(k["time"], t)]
                others = [k for k in keys if not native.equivalent(k["time"], t)]
                return (len(inserted) == 1 and native.equivalent(inserted[0]["value"], value)
                        and native.equivalent(old, others))
            return verify_key
        idx = op["keyIndex"]
        if type(idx) is not int or not 1 <= idx <= len(old):
            raise ValueError("Invalid keyIndex")
        if kind == "move-key":
            t = key_time(c, op)
            previous = old[idx - 2]["time"] if idx > 1 else -float("inf")
            following = old[idx]["time"] if idx < len(old) else float("inf")
            if not previous < t < following:
                raise ValueError("Destination must stay between adjacent keys")
            if any(key["roving"] or key["temporal_auto_bezier"] or key["spatial_auto_bezier"]
                   for key in old):
                raise ValueError("Move-key requires a track without roving or auto-bezier keys")
            before = authored_key_records(p)
            before[idx - 1]["time"] = t
            p.keyframes[idx - 1].time = t
            if not native.equivalent(authored_key_records(p), before):
                raise ValueError("Retiming altered key data or rounded the target time")
            expected = [native.key_record(key) for key in p.keyframes]
            return lambda a: native.equivalent([native.key_record(k) for k in get(a).keyframes], expected)
        p.remove_key(idx-1)
        remaining = old[:idx-1] + old[idx:]
        return lambda a: (native.equivalent([native.key_record(k) for k in get(a).keyframes], remaining)
                          and (bool(remaining) or native.equivalent(native.native_value(get(a).value), old[0]["value"])))
    raise ValueError(f"Unsupported operation: {kind}")


def delta(before, after):
    """A reversible byte splice, not a claim of inverse semantic serialization."""
    if max(len(before), len(after)) > MAX_PROJECT_BYTES:
        raise ValueError("Project exceeds undo size limit")
    prefix = 0
    limit = min(len(before), len(after))
    while prefix < limit and before[prefix] == after[prefix]:
        prefix += 1
    suffix = 0
    while suffix < limit-prefix and before[-suffix-1] == after[-suffix-1]:
        suffix += 1
    original = before[prefix:len(before)-suffix if suffix else len(before)]
    return {"format": UNDO, "sourceSha256": sha(before), "editedSha256": sha(after),
            "prefix": prefix, "suffix": suffix, "sourceBytes": len(before),
            "originalMiddleZlib": base64.b64encode(zlib.compress(original)).decode("ascii")}


def undo_bytes(edited, record):
    if len(edited) > MAX_PROJECT_BYTES:
        raise ValueError("Edited project exceeds undo size limit")
    if not isinstance(record, dict) or record.get("format") != UNDO or sha(edited) != record.get("editedSha256"):
        raise ValueError("Undo record does not match edited file")
    prefix, suffix, size = (record.get(k) for k in ("prefix", "suffix", "sourceBytes"))
    if (not all(type(v) is int and v >= 0 for v in (prefix, suffix, size)) or
            size > MAX_PROJECT_BYTES or prefix + suffix > min(size, len(edited))):
        raise ValueError("Malformed undo record")
    expected = size - prefix - suffix
    encoded = record.get("originalMiddleZlib")
    if not isinstance(encoded, str) or len(encoded) > MAX_ENCODED_BYTES:
        raise ValueError("Undo payload exceeds supported size or has invalid encoding")
    try:
        compressed = base64.b64decode(encoded, validate=True)
        if len(compressed) > MAX_COMPRESSED_BYTES:
            raise ValueError("Compressed undo payload exceeds size limit")
        decoder = zlib.decompressobj()
        middle = decoder.decompress(compressed, expected + 1)
    except (binascii.Error, zlib.error, OverflowError) as exc:
        raise ValueError("Malformed undo payload") from exc
    if len(middle) != expected or not decoder.eof or decoder.unused_data or decoder.unconsumed_tail:
        raise ValueError("Malformed undo payload")
    original = edited[:prefix] + middle + (edited[-suffix:] if suffix else b"")
    if sha(original) != record.get("sourceSha256"):
        raise ValueError("Undo checksum mismatch")
    return original


def undo(edited, record, output, platform):
    native.new_output(output, ".aep")
    restored = undo_bytes(bounded_read(edited, MAX_PROJECT_BYTES), record)
    with tempfile.TemporaryDirectory(dir=output.parent) as d:
        candidate = Path(d) / "restored.aep"
        candidate.write_bytes(restored)
        native.validate_rifx(candidate)
        py_aep.parse(candidate, platform=platform)
        os.link(candidate, output)


def apply(source, plan, output, undo_file, platform):
    original = bounded_read(source, MAX_PROJECT_BYTES)
    if (plan.get("format") != FORMAT or plan.get("sourceSha256") != sha(original)
            or plan.get("platform") != platform or not plan.get("operations")):
        raise ValueError("Expected matching inventory and explicit operations")
    native.new_output(output, ".aep")
    native.new_output(undo_file, ".json")
    info = native.validate_rifx(source)
    native.check_exact(py_aep.parse(source, platform=platform).project, source, platform)
    app = py_aep.parse(source, platform=platform)
    before = raw_state(app)
    touched, new_ids = set(), set()
    effect_states = {}
    checks = [operation(app, op, touched, new_ids, effect_states) for op in plan["operations"]]
    with tempfile.TemporaryDirectory(dir=output.parent) as d:
        candidate = Path(d) / "edited.aep"
        app.project.save(candidate)
        if native.validate_rifx(candidate)["xmpSha256"] != info["xmpSha256"]:
            raise ValueError("XMP changed")
        parsed = py_aep.parse(candidate, platform=platform)
        for i, check in enumerate(checks):
            if not check(parsed):
                raise ValueError(f"Operation {i+1} failed read-back verification")
        after = raw_state(parsed)
        changed = sorted(k for k in before if before[k] != after.get(k))
        collateral = set(changed) - touched
        if collateral:
            raise ValueError("Untouched serialized items/layers changed: " + ", ".join(sorted(collateral)))
        edited = bounded_read(candidate, MAX_PROJECT_BYTES)
        root_before, root_after = root_records(original), root_records(edited)
        root_changed = sorted(k for k in set(root_before) | set(root_after)
                              if root_before.get(k) != root_after.get(k))
        kinds = {op["op"] for op in plan["operations"]}
        # AE-maintained project counters may change when new objects are created.
        allowed = {"head", "nhed", "nnhd"}
        if kinds & {"add-comp", "add-layer"}:
            allowed |= {"fcid", "LIST:CPPl"}
        if "add-effect" in kinds:
            allowed.add("LIST:EfdG")
        if "set-render-queue" in kinds:
            allowed.add("LIST:LRdr")
        unexpected = [k for k in root_changed if k.rsplit("#", 1)[0] not in allowed]
        if unexpected:
            raise ValueError("Unexpected global RIFX chunks changed: " + ", ".join(unexpected))
        if not new_ids <= set(after):
            raise ValueError("Expected new item/layer missing")
        if source.read_bytes() != original:
            raise ValueError("Source changed during transaction")
        record = delta(original, edited)
        if undo_bytes(edited, record) != original:
            raise ValueError("Inverse byte-splice check failed")
        audit = {"operationsVerified": len(checks), "unchangedChunkScopes": len(before)-len(changed),
                 "changedChunkScopes": changed, "newChunkScopes": sorted(set(after)-set(before)),
                 "sourceSha256": sha(original), "editedSha256": sha(edited),
                 "xmpUnchanged": True, "exactUndoVerified": True,
                 "unchangedRootChunks": len(root_before)-sum(k in root_before for k in root_changed),
                 "changedRootChunks": root_changed}
        record["audit"] = audit
        # Stage undo next to its final path, publish both without overwriting.
        with tempfile.TemporaryDirectory(dir=undo_file.parent) as ud:
            journal = Path(ud) / "undo.json"
            # The journal contains original project bytes. Set its mode at
            # creation, before publishing the hard link (independent of umask).
            fd = os.open(journal, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as stream:
                stream.write(json.dumps(record, indent=2) + "\n")
            os.link(journal, undo_file)
            try:
                os.link(candidate, output)
            except OSError:
                undo_file.unlink()
                raise
    return audit


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--platform", choices=["windows", "macos"], default="windows")
    sub = cli.add_subparsers(dest="command", required=True)
    scan = sub.add_parser("inventory")
    scan.add_argument("source", type=Path)
    scan.add_argument("output", type=Path)
    edit = sub.add_parser("apply")
    edit.add_argument("source", type=Path)
    edit.add_argument("plan", type=Path)
    edit.add_argument("output", type=Path)
    edit.add_argument("--undo", type=Path, required=True)
    restore = sub.add_parser("undo")
    restore.add_argument("edited", type=Path)
    restore.add_argument("journal", type=Path)
    restore.add_argument("output", type=Path)
    args = cli.parse_args()
    try:
        if args.command == "inventory":
            native.new_output(args.output, ".json")
            data = inventory(args.source, args.platform)
            with args.output.open("x", encoding="utf-8") as f:
                json.dump(data, f, indent=2, ensure_ascii=False, allow_nan=False)
        elif args.command == "apply":
            print(json.dumps(apply(args.source, native.load(args.plan), args.output, args.undo, args.platform), indent=2))
        else:
            undo(args.edited, load_undo(args.journal), args.output, args.platform)
            print(json.dumps({"restoredSha256": native.digest(args.output), "byteIdentical": True}))
    except (ValueError, KeyError, IndexError, AttributeError, TypeError, OSError, NotImplementedError, zlib.error) as exc:
        cli.exit(1, f"AEP transaction rejected: {exc}\n")


if __name__ == "__main__":
    main()
