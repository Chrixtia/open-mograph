#!/usr/bin/env python3
"""Reproduce the third-party AEP compatibility matrix; no fixtures are redistributed."""
import argparse
import importlib.util
import json
from pathlib import Path
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[3] / "skills" / "open-mograph" / "scripts"
spec = importlib.util.spec_from_file_location("native", ROOT / "aep-native.py")
native = importlib.util.module_from_spec(spec)
spec.loader.exec_module(native)
MANIFEST = ROOT.parent / "references" / "aep-corpus.json"


def leaves(nodes):
    for node in nodes:
        if "children" in node:
            yield from leaves(node["children"])
        else:
            yield node


def candidates(snapshot):
    for c in snapshot["comps"]:
        for l in c["layers"]:
            if l["locked"]:
                continue
            for p in leaves(l["propertyTree"]):
                if "unsupported" in p:
                    continue
                key = 1 if p.get("keys") else None
                original = p["keys"][0]["value"] if key else p.get("value")
                if isinstance(original, dict):
                    if not original["vertices"]:
                        continue
                    updated = json.loads(json.dumps(original))
                    updated["vertices"][0][0] += 1
                elif isinstance(original, list):
                    updated = list(original)
                    updated[0] += 0.125
                elif native.finite(original):
                    updated = original - 1 if original > 1 else original + 1
                else:
                    continue
                operation = {"compId": c["id"], "layerId": l["id"],
                             "propertyPath": p["path"], "value": updated}
                if key:
                    operation["keyIndex"] = key
                yield p, original, operation


def priority(p, filename):
    name = p["matchName"]
    if "mask_shape" in filename and name == "ADBE Mask Shape":
        return 0
    if "keyframe_spatial" in filename and p.get("keys") and name == "ADBE Position":
        return 0
    if "camera_rigs" in filename and name == "ADBE Camera Zoom":
        return 0
    if "effects" in filename and "ADBE Effect Parade" in [s["matchName"] for s in p["path"]]:
        return 0
    if "airbnb" in filename and p.get("keys") and "ADBE Vector" in name:
        return 0
    if name == "ADBE Opacity":
        return 1
    return 2


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("cache", type=Path)
    cli.add_argument("--download", action="store_true")
    cli.add_argument("--report", type=Path, required=True)
    args = cli.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    results = []
    for fixture in json.loads(MANIFEST.read_text()):
        source = args.cache / fixture["file"]
        if not source.exists() and args.download:
            with urllib.request.urlopen(fixture["url"], timeout=60) as response:
                source.write_bytes(response.read())
        if not source.is_file() or native.digest(source) != fixture["sha256"]:
            raise ValueError(f"Missing or mismatched fixture: {source}")
        row = {"file": fixture["file"], "sourceSha256": fixture["sha256"]}
        with tempfile.TemporaryDirectory() as d:
            out = Path(d)
            try:
                row.update(native.roundtrip(source, out / "roundtrip.aep", "windows"))
                snap = native.inspect(source, "windows", deep=True)
                row.update(comps=len(snap["comps"]), layers=sum(len(c["layers"]) for c in snap["comps"]))
                possible = sorted(candidates(snap), key=lambda item: priority(item[0], source.name))
                if not possible:
                    raise ValueError("No supported editable property")
                rejected = []
                # Try a small number of preferred properties; report every rejected
                # candidate, rather than relaxing the keyframe preservation guard.
                for i, (prop, original, op) in enumerate(possible[:20]):
                    candidate = out / f"edited-{i}.aep"
                    restored_path = out / f"restored-{i}.aep"
                    snap["edits"] = [op]
                    try:
                        native.edit(source, snap, candidate, "windows")
                        edited = native.inspect(candidate, "windows", deep=True)
                        edited["edits"] = [{**op, "value": original}]
                        native.edit(candidate, edited, restored_path, "windows")
                        restored = native.inspect(restored_path, "windows", deep=True)
                        if not native.equivalent(restored["comps"], snap["comps"]):
                            raise ValueError("Decoded state differed after restore")
                    except (ValueError, TypeError, NotImplementedError) as exc:
                        rejected.append({"property": prop["matchName"], "reason": str(exc)})
                        continue
                    row.update(restoredDecodedIdentical=True,
                               editVerified=True, editChanged=native.digest(candidate) != fixture["sha256"],
                               editedProperty=prop["matchName"], editedPath=op["propertyPath"],
                               keyIndex=op.get("keyIndex"),
                               restoredByteIdentical=native.digest(restored_path) == fixture["sha256"],
                               sourceUnchanged=native.digest(source) == fixture["sha256"])
                    break
                row["rejectedEdits"] = rejected
                if not row.get("editVerified"):
                    raise ValueError("No preferred edit passed preservation checks")
            except Exception as exc:
                row["error"] = f"{type(exc).__name__}: {exc}"
        results.append(row)
        print(row["file"], "roundtrip", row.get("byteIdentical"), "edit", row.get("editVerified"),
              "restore bytes", row.get("restoredByteIdentical"), "restore decoded", row.get("restoredDecodedIdentical"), row.get("error", ""), flush=True)
    with args.report.open("x", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
        f.write("\n")
    return 0 if all(r.get("byteIdentical") and r.get("editVerified") and r.get("editChanged")
                    and r.get("restoredDecodedIdentical") and r.get("sourceUnchanged")
                    for r in results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
