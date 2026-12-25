"""Regression tests for the actual binary AEP backend (requires py-aep)."""
import hashlib
import importlib.util
from unittest.mock import patch
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import py_aep
from py_aep.enums import KeyframeInterpolationType

ROOT = Path(__file__).resolve().parents[3] / "skills" / "open-mograph" / "scripts"
SCRIPT = ROOT / "aep-native.py"
BOARD = ROOT.parent / "references" / "ae-demo.json"


class NativeAepTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.aep = self.dir / "original.aep"
        self.snapshot = self.dir / "snapshot.json"
        self.edited = self.dir / "edited.aep"
        self.run_cli("create", BOARD, self.aep)
        self.run_cli("inspect", self.aep, self.snapshot)
        self.data = json.loads(self.snapshot.read_text())
        self.original = hashlib.sha256(self.aep.read_bytes()).hexdigest()
        c = self.data["comps"][0]
        self.c, self.l = c["id"], c["layers"][0]["id"]

    def run_cli(self, *args, success=True):
        result = subprocess.run([sys.executable, str(SCRIPT), *map(str, args)],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode == 0, success, result.stderr)
        return result

    def patch(self, edits):
        self.data["edits"] = [{"compId": self.c, "layerId": self.l, **e} for e in edits]
        self.snapshot.write_text(json.dumps(self.data))

    def test_actual_binary_creation_and_edit(self):
        self.assertEqual(self.aep.read_bytes()[:4], b"RIFX")
        self.assertEqual(self.aep.read_bytes()[8:12], b"Egg!")
        self.patch([{"property": "text", "value": "CLOUD AEP"},
                    {"property": "name", "value": "New headline"},
                    {"property": "opacity", "keyIndex": 2, "value": 80}])
        self.run_cli("edit", self.aep, self.snapshot, self.edited)
        app = py_aep.parse(self.edited, platform="windows")
        comp = app.project.compositions[0]
        self.assertEqual((comp.width, comp.height, comp.frame_rate, comp.duration), (1080, 1080, 60, 3))
        title, disc, paper = comp.layers
        self.assertEqual([l.name for l in comp.layers], ["New headline", "Disc", "Paper"])
        self.assertEqual(title.text.source_text.value.text, "CLOUD AEP")
        self.assertEqual(title.text.source_text.value.font_size, 196)
        self.assertEqual([(k.time, k.value) for k in title.transform.opacity.keyframes],
                         [(0, 0), (20/60, 80)])
        self.assertEqual(disc.contents.properties[0].property("ADBE Vector Ellipse Size").value, [880, 470])
        self.assertEqual(paper.contents.properties[0].property("ADBE Vector Rect Size").value, [1080, 1080])
        self.assertEqual(hashlib.sha256(self.aep.read_bytes()).hexdigest(), self.original)
        self.assertNotEqual(self.edited.read_bytes(), self.aep.read_bytes())

    def test_checks_snapshot_and_rejects_overwrite(self):
        self.patch([{"property": "opacity", "keyIndex": 2, "value": 101}])
        self.run_cli("edit", self.aep, self.snapshot, self.edited, success=False)
        self.assertFalse(self.edited.exists())
        self.patch([{"property": "opacity", "keyIndex": 10, "value": 70}])
        self.run_cli("edit", self.aep, self.snapshot, self.edited, success=False)
        self.patch([{"property": "name", "value": "new"}])
        self.run_cli("edit", self.aep, self.snapshot, self.aep, success=False)
        self.data["sourceSha256"] = "wrong"
        self.snapshot.write_text(json.dumps(self.data))
        self.run_cli("edit", self.aep, self.snapshot, self.edited, success=False)
        self.assertEqual(hashlib.sha256(self.aep.read_bytes()).hexdigest(), self.original)

    def test_roundtrip_xmp_and_invalid_trailer(self):
        data = self.aep.read_bytes()
        import struct
        end = struct.unpack(">I", data[4:8])[0] + 8
        packet = b'<?xpacket begin=""?><x:xmpmeta xmlns:x="adobe:ns:meta/"/><?xpacket end="w"?>'
        source = self.dir / "with-xmp.aep"
        source.write_bytes(data[:end] + packet)
        self.run_cli("roundtrip", source, self.edited)
        self.assertEqual(source.read_bytes(), self.edited.read_bytes())
        invalid = self.dir / "invalid.aep"
        invalid.write_bytes(data[:end] + b"junk")
        self.run_cli("roundtrip", invalid, self.dir / "bad-out.aep", success=False)
        self.assertFalse((self.dir / "bad-out.aep").exists())

    def test_nested_path_and_match_name_guard(self):
        deep = self.dir / "deep.json"
        self.run_cli("inspect", self.aep, deep, "--deep")
        data = json.loads(deep.read_text())
        c = data["comps"][0]
        disc = c["layers"][1]
        def leaves(nodes):
            for p in nodes:
                if "children" in p:
                    yield from leaves(p["children"])
                else:
                    yield p
        prop = next(p for p in leaves(disc["propertyTree"]) if p["matchName"] == "ADBE Vector Ellipse Size")
        op = {"compId": c["id"], "layerId": disc["id"], "propertyPath": prop["path"], "value": [900, 500]}
        data["edits"] = [op]
        deep.write_text(json.dumps(data))
        self.run_cli("edit", self.aep, deep, self.edited)
        layer = py_aep.parse(self.edited, platform="windows").project.compositions[0].layers[1]
        self.assertEqual(layer.contents.properties[0].property("ADBE Vector Ellipse Size").value, [900, 500])
        op["propertyPath"][-1]["matchName"] = "wrong"
        deep.write_text(json.dumps(data))
        self.run_cli("edit", self.aep, deep, self.dir / "bad-path.aep", success=False)
        self.assertFalse((self.dir / "bad-path.aep").exists())

    def test_shorthand_rejects_spatial_keyframe_metadata_drift(self):
        source = self.dir / "spatial.aep"
        app = py_aep.new(version="24.0x55", platform="windows")
        c = app.project.root_folder.add_comp("Spatial", 1920, 1080, 1, 5, 30)
        l = c.add_solid([0, 0, 0], "Motion", 1920, 1080)
        p = l.transform.position
        for time, value in [(0, [0, 0, 0]), (1, [100, 50, 0]), (2, [50, 100, 0])]:
            p.set_value_at_time(time, value)
        key = p.keyframes[1]
        key.in_interpolation_type = key.out_interpolation_type = KeyframeInterpolationType.BEZIER
        key.spatial_auto_bezier = True
        app.project.save(source)
        original = source.read_bytes()
        self.run_cli("inspect", source, self.dir / "spatial.json")
        snapshot = self.dir / "spatial.json"
        data = json.loads(snapshot.read_text())
        data["edits"] = [{"compId": c.id, "layerId": l.id, "property": "position",
                          "keyIndex": 1, "value": [10, 0, 0]}]
        snapshot.write_text(json.dumps(data))
        result = self.run_cli("edit", source, snapshot, self.edited, success=False)
        self.assertIn("Keyframe timing or interpolation changed", result.stderr)
        self.assertFalse(self.edited.exists())
        self.assertEqual(source.read_bytes(), original)

    def test_unedited_key_value_drift_refused_and_batch_allowed(self):
        spec = importlib.util.spec_from_file_location("native", SCRIPT)
        native = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(native)
        self.patch([{"property": "opacity", "keyIndex": 2, "value": 80}])
        def corrupt_save(project, output, platform, verify):
            temp = self.dir / "fault.aep"
            project.save(temp)
            parsed = py_aep.parse(temp, platform=platform)
            l = native.locate(parsed, self.c, self.l)
            l.transform.opacity.keyframes[0].value = 4
            verify(temp, parsed)
        with patch.object(native, "save", side_effect=corrupt_save):
            with self.assertRaisesRegex(ValueError, "Unexpected keyframe value change"):
                native.edit(self.aep, self.data, self.edited, "windows")
        self.assertFalse(self.edited.exists())
        self.patch([{"property": "opacity", "keyIndex": 1, "value": 10},
                    {"property": "opacity", "keyIndex": 2, "value": 80}])
        self.run_cli("edit", self.aep, self.snapshot, self.edited)
        app = py_aep.parse(self.edited, platform="windows")
        self.assertEqual([k.value for k in native.locate(app,self.c,self.l).transform.opacity.keyframes], [10,80])

    def test_no_silent_unsupported_layers(self):
        board = json.loads(BOARD.read_text())
        board["scenes"][0]["aeLayers"][0]["type"] = "image"
        bad = self.dir / "bad.json"
        bad.write_text(json.dumps(board))
        self.run_cli("create", bad, self.edited, success=False)
        self.assertFalse(self.edited.exists())


if __name__ == "__main__":
    unittest.main()
