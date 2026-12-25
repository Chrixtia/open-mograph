#!/usr/bin/env python3
"""Run structural transactions against pinned, existing external AEP projects."""
import argparse
import importlib.util
import json
from pathlib import Path
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[3] / "skills" / "open-mograph" / "scripts"
spec = importlib.util.spec_from_file_location("tx", ROOT / "aep-project.py")
tx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tx)


def run(source, operations, temp, label):
    edited = temp / f"{label}.aep"
    journal = temp / f"{label}.undo.json"
    restored = temp / f"{label}.restored.aep"
    plan = {"format": tx.FORMAT, "sourceSha256": tx.native.digest(source),
            "platform": "windows", "operations": operations}
    result = tx.apply(source, plan, edited, journal, "windows")
    tx.undo(edited, tx.native.load(journal), restored, "windows")
    result["restoredSha256"] = tx.native.digest(restored)
    result["restoredBytesIdentical"] = restored.read_bytes() == source.read_bytes()
    result["editedBytesDifferent"] = edited.read_bytes() != source.read_bytes()
    result["undoBytes"] = journal.stat().st_size
    result["operations"] = [o["op"] for o in operations]
    if not result["restoredBytesIdentical"] or not result["editedBytesDifferent"]:
        raise ValueError("Transaction proof mismatch")
    return result, edited


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("cache", type=Path)
    ap.add_argument("--report", type=Path, required=True)
    ap.add_argument("--download", action="store_true")
    args = ap.parse_args()
    results = []
    args.cache.mkdir(parents=True, exist_ok=True)
    fixtures = (json.loads((ROOT.parent / "references/aep-corpus.json").read_text()) +
                json.loads((ROOT.parent / "references/aep-project-corpus-extra.json").read_text()))
    for fixture in fixtures:
        source = args.cache / fixture["file"]
        if not source.exists() and args.download:
            with urllib.request.urlopen(fixture["url"], timeout=60) as response:
                source.write_bytes(response.read())
        if tx.native.digest(source) != fixture["sha256"]:
            raise ValueError("Fixture checksum mismatch")
        row = {"file": fixture["file"], "sourceSha256": fixture["sha256"], "tests": {}}
        try:
            app = tx.py_aep.parse(source, platform="windows")
            pair = next(((c, l) for c in app.project.compositions for l in c.layers
                        if not l.locked and hasattr(l.transform, "opacity") and
                        l.transform.opacity.can_set_expression and not l.transform.opacity.expression), None)
            c, l = pair if pair else (app.project.compositions[0], None)
            frame = next(f for f in range(round(c.duration*c.frame_rate))
                         if not any(tx.native.equivalent(k.time, f/c.frame_rate)
                                    for k in c.marker_property.keyframes))
            operations = [{"op": "marker", "compId": c.id, "frame": frame, "comment": "OM test marker"}]
            if l:
                base = {"compId": c.id, "layerId": l.id}
                operations += [{"op": "set-expression", **base, "property": "opacity",
                               "expression": "value * 0.9", "enabled": True},
                               {"op": "set-layer", **base, "field": "comment", "value": "OM test layer"}]
            else:
                operations += [{"op":"set-comp","compId":c.id,"field":"comment","value":"OM test comp"}]
            inventory = tx.inventory(source, "windows")
            row.update(version=app.version, comps=len(inventory["comps"]),
                       layers=sum(len(c["layers"]) for c in inventory["comps"]),
                       existingExpressions=sum(len(l["expressions"]) for c in inventory["comps"] for l in c["layers"]))
            with tempfile.TemporaryDirectory() as d:
                temp = Path(d)
                row["noOpByteIdentical"] = tx.native.roundtrip(source, temp / "no-op.aep", "windows")["byteIdentical"]
                row["tests"]["expression_marker_metadata" if l else "comp_marker_metadata"], edited = run(source, operations, temp, "structural")
                # Separate planned transactions keep the earlier verification predicates independent.
                key_target = next(( (c2, l2, path, p) for c2 in app.project.compositions
                                   for l2 in c2.layers if not l2.locked
                                   for path, p in tx.walk(l2.properties)
                                   if p.match_name == "ADBE Opacity" and p.can_vary_over_time
                                   and not p.expression_enabled and not p.keyframes
                                   and tx.native.finite(p.value)), None)
                if key_target:
                    kc, kl, path, p = key_target
                    value = 75 if p.value != 75 else 50
                    add = {"op": "insert-key", "compId": kc.id, "layerId": kl.id,
                           "propertyPath": path, "frame": 0, "value": value}
                    row["tests"]["insert_key"], keyed = run(source, [add], temp, "insert")
                    remove = {"op": "remove-key", "compId": kc.id, "layerId": kl.id,
                              "propertyPath": path, "keyIndex": 1}
                    row["tests"]["remove_key"], _ = run(keyed, [remove], temp, "remove")
                if fixture["file"] == "forticheprod--probe.aep":
                    tc, tl = next((c2,l2) for c2 in app.project.compositions for l2 in c2.text_layers
                                  if not l2.locked and l2.text.source_text.keyframes and
                                  not l2.text.source_text.expression_enabled)
                    row["tests"]["animated_source_text"], _ = run(source, [{"op": "set-text", "compId": tc.id,
                        "layerId": tl.id, "property": "text", "keyIndex": 1,
                        "value": "Edited animated text"}], temp, "text")
                if fixture["file"] == "forticheprod--effects.aep":
                    row["tests"]["add_effect"], _ = run(source, [{"op":"add-effect", **base,
                        "matchName":"ADBE Slider Control"}], temp, "effect")
                if fixture["file"] == "forticheprod--camera_rigs.aep":
                    row["tests"]["add_camera"], _ = run(source, [{"op":"add-layer", "compId":c.id,
                        "kind":"camera", "name":"OM Camera"}], temp, "camera")
                if fixture["file"] == "airbnb--EmptyState.aep":
                    row["tests"]["add_comp"], _ = run(source, [{"op":"add-comp","name":"OM New Scene",
                        "width":1920,"height":1080,"fps":30,"duration":3}], temp, "comp")
                    row["tests"]["add_text_layer"], _ = run(source, [{"op":"add-layer","compId":c.id,
                        "kind":"text","name":"OM Text","text":"Editable text"}], temp, "newtext")
                if fixture["file"] == "forticheprod--reparent_more_v9.aep":
                    if l.parent is not None:
                        pid = None
                    else:
                        pid = next(x.id for x in c.layers if x.id != l.id and x.parent is None)
                    row["tests"]["set_parent"], _ = run(source, [{"op":"set-parent", **base,
                        "parentId":pid}], temp, "parent")
                if fixture["file"] == "forticheprod--track_matte_yes.aep":
                    target = next(l2 for l2 in c.layers if l2.track_matte_layer is not None)
                    row["tests"]["set_track_matte"], _ = run(source, [{"op":"set-track-matte",
                        "compId":c.id,"layerId":target.id,"matteId":target.track_matte_layer.id,
                        "mode":"ALPHA_INVERTED"}], temp, "matte")
                if fixture["file"] == "boltframe--Item-01.aep":
                    target = next(l2 for l2 in c.layers if getattr(l2,"source",None) is not None)
                    replacement = next(f for f in app.project.footages if f.id != target.source.id)
                    row["tests"]["replace_source"], _ = run(source, [{"op":"replace-source",
                        "compId":c.id, "layerId":target.id,"sourceId":replacement.id}], temp, "replace")
                if fixture["file"] == "forticheprod--keyframe_spatial_bezier_3D.aep":
                    row["tests"]["key_interpolation"], _ = run(source, [{"op":"set-key-interpolation", **base,
                        "property":"position","keyIndex":1,"inInterpolation":"LINEAR",
                        "outInterpolation":"LINEAR"}], temp, "interpolation")
                if fixture["file"] == "forticheprod--gradient_animated.aep":
                    gc, gl, gp = next((c2, l2, path) for c2 in app.project.compositions for l2 in c2.layers
                                     for path, p in tx.walk(l2.properties) if p.keyframes and
                                     isinstance(p.keyframes[0].value, tx.Gradient))
                    row["tests"]["animated_gradient"], _ = run(source, [{"op":"set-gradient-stop",
                        "compId":gc.id,"layerId":gl.id,"propertyPath":gp,"keyIndex":1,
                        "stopIndex":1,"color":[0.25,0.5,0.75]}], temp, "gradient")
                if fixture["file"] == "forticheprod--renderer_options_advanced_3d.aep":
                    row["tests"]["advanced_3d_quality"], _ = run(source, [{"op":"set-renderer-quality",
                        "compId":c.id,"value":75}], temp, "renderer")
                if fixture["file"] == "forticheprod--format_openexr_sequence.aep":
                    rq = app.project.render_queue.items[0]
                    row["tests"]["render_queue"], _ = run(source, [{"op":"set-render-queue",
                        "compId":rq.comp.id,"queueIndex":1,"field":"comment",
                        "value":"Open Mograph queue test"}], temp, "queue")
        except Exception as exc:
            row["error"] = f"{type(exc).__name__}: {exc}"
        results.append(row)
        print(row["file"], list(row["tests"]), row.get("error", "PASS"), flush=True)
    with args.report.open("x", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
        f.write("\n")
    return int(any("error" in row for row in results))


if __name__ == "__main__":
    raise SystemExit(main())
