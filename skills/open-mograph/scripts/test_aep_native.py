"""Regression tests for the actual binary AEP backend (requires py-aep)."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import py_aep

ROOT = Path(__file__).resolve().parent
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

    def test_no_silent_unsupported_layers(self):
        board = json.loads(BOARD.read_text())
        board["scenes"][0]["aeLayers"][0]["type"] = "image"
        bad = self.dir / "bad.json"
        bad.write_text(json.dumps(board))
        self.run_cli("create", bad, self.edited, success=False)
        self.assertFalse(self.edited.exists())


if __name__ == "__main__":
    unittest.main()
