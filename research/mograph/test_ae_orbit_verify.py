"""Exercise the Orbit evidence CLI with synthetic, non-Adobe artifacts."""

import copy
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
import zlib


SCRIPT = Path(__file__).with_name("ae-orbit-verify.py")
SIDE = 1080


def write_json(path, value):
    path.write_text(json.dumps(value), encoding="utf-8")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def png_chunk(kind, payload):
    return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))


def write_synthetic_png(path, title_changed=False, corner_changed=False):
    plain = b"\x00" + b"\x30\x30\x30" * SIDE
    rows = [plain] * SIDE
    if title_changed:
        patch = b"\x00" + b"\x30\x30\x30" * 500 + b"\xe0\xe0\xe0" * 30 + b"\x30\x30\x30" * 550
        rows[550:570] = [patch] * 20
    if corner_changed:
        rows[0] = b"\x00\xe0\xe0\xe0" + plain[4:]
    path.write_bytes(b"\x89PNG\r\n\x1a\n" +
                     png_chunk(b"IHDR", struct.pack(">IIBBBBB", SIDE, SIDE, 8, 2, 0, 0, 0)) +
                     png_chunk(b"IDAT", zlib.compress(b"".join(rows))) + png_chunk(b"IEND", b""))


def snapshot(headline, frame):
    layers = [
        {
            "id": index + 10, "index": index, "name": name, "inPoint": 0, "outPoint": 3,
            "locked": False, "properties": {"opacity": {"value": 100}},
        }
        for index, name in enumerate(("Headline", "Disc", "Paper"), 1)
    ]
    layers[0]["properties"] = {
        "text": {"value": headline},
        "opacity": {"keys": [{"time": 0, "value": 0}, {"time": frame / 60, "value": 100}]},
    }
    return {
        "format": "open-mograph-ae/1", "projectPath": "test-only.aep", "edits": [],
        "comps": [{"name": "Orbit", "id": 10, "fps": 60, "width": SIDE, "height": SIDE,
                   "duration": 3, "layers": layers}],
    }


class OrbitVerifierTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.bundle = Path(directory.name) / "bundle"
        self.evidence = Path(directory.name) / "evidence"
        self.bundle.mkdir()
        self.evidence.mkdir()

        (self.bundle / "Orbit.json").write_text("{}", encoding="utf-8")
        (self.bundle / "Inspect.jsx").write_text("// fixture", encoding="utf-8")
        # Signatures in these synthetic files exercise the CLI shape checks only.
        aep_header = b"RIFX\x00\x00\x00\x0cEgg!"
        (self.bundle / "Orbit-windows.aep").write_bytes(aep_header + b"base")
        (self.evidence / "Original.aep").write_bytes(aep_header + b"base")
        (self.evidence / "Reopened.aep").write_bytes(aep_header + b"edit")

        self.provenance = {
            "schemaVersion": 1,
            "revision": "a" * 40,
            "fixtureSha256": digest(self.bundle / "Orbit.json"),
        }
        write_json(self.bundle / "manifest.json", self.provenance | {
            "artifacts": {path.name: digest(path) for path in self.bundle.iterdir()},
        })
        write_json(self.evidence / "Before.json", snapshot("ORBIT", 20))
        write_json(self.evidence / "After.json", snapshot("ORBIT EDITED", 32))
        write_synthetic_png(self.evidence / "Before.png")
        write_synthetic_png(self.evidence / "After.png", title_changed=True)
        self.host = self.provenance | {
            "platform": "windows", "route": "native", "frame": 20, "build": "24.0x55",
            "renderer": "synthetic RGB test", "dependencies": [],
        }
        self.update_digests()

    def update_digests(self):
        write_json(self.evidence / "host.json", self.host | {
            "artifacts": {path.name: digest(path) for path in self.evidence.iterdir() if path.name != "host.json"},
        })

    def run_cli(self):
        return subprocess.run(
            [sys.executable, SCRIPT, self.bundle, self.evidence], capture_output=True, text=True,
        )

    @unittest.skipUnless(shutil.which("ffmpeg"), "ffmpeg required for PNG comparison")
    def test_checks_both_frames_and_does_not_attest_host_provenance(self):
        before = {path: digest(path) for directory in (self.bundle, self.evidence) for path in directory.iterdir()}
        run = self.run_cli()
        self.assertEqual(run.returncode, 0, run.stderr)
        report = json.loads(run.stdout)
        self.assertEqual(report["artifactCheck"], "pass")
        self.assertEqual(report["changedTitlePixels"], 600)
        self.assertFalse(report["hostProvenanceVerified"])
        self.assertEqual({path: digest(path) for path in before}, before)

    def test_rejects_mismatched_digest_and_keep_source_unchanged(self):
        (self.evidence / "After.json").write_text("{}", encoding="utf-8")
        run = self.run_cli()
        self.assertEqual(run.returncode, 1)
        self.assertIn("Digest mismatch for After.json", run.stderr)

    def test_rejects_other_snapshot_changes_and_flattened_opacity(self):
        after = snapshot("ORBIT EDITED", 32)
        changed = copy.deepcopy(after)
        changed["comps"][0]["layers"][1]["locked"] = True
        write_json(self.evidence / "After.json", changed)
        self.update_digests()
        self.assertIn("Unexpected snapshot changes", self.run_cli().stderr)

        after["comps"][0]["layers"][0]["properties"]["opacity"] = {"value": 100}
        write_json(self.evidence / "After.json", after)
        self.update_digests()
        self.assertEqual(self.run_cli().returncode, 1)

    @unittest.skipUnless(shutil.which("ffmpeg"), "ffmpeg required for PNG comparison")
    def test_rejects_stale_and_unexpected_corner_pixels(self):
        shutil.copyfile(self.evidence / "Before.png", self.evidence / "After.png")
        self.update_digests()
        self.assertIn("at least 300 changed pixels", self.run_cli().stderr)

        write_synthetic_png(self.evidence / "After.png", title_changed=True, corner_changed=True)
        self.update_digests()
        self.assertIn("unchanged top-left corner", self.run_cli().stderr)


if __name__ == "__main__":
    unittest.main()
