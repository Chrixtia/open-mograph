import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("verify.py")
BUILD = "24.0x55"
AEP = b"RIFX\x00\x00\x00\x08Egg!data"
AEPX = b'<AfterEffectsProject xmlns="http://www.adobe.com/products/aftereffects"/>'
FIXTURES = {"aepx": ("Interchange.aepx", AEPX), "aet": ("Template.aet", AEP)}


def write_snapshot(path, project, layer_id):
    data = {
        "format": "open-mograph-ae/1",
        "projectPath": project,
        "edits": [],
        "comps": [{
            "id": layer_id + 1,
            "name": "Orbit",
            "width": 1080,
            "height": 1080,
            "fps": 60,
            "duration": 3,
            "layers": [{
                "id": layer_id,
                "index": 1,
                "name": "Headline",
                "inPoint": 0,
                "outPoint": 3,
                "locked": False,
                "properties": {"text": {"value": "ORBIT"}},
            }],
        }],
    }
    root = data["comps"][0]
    root["layers"].append({
        **root["layers"][0], "id": layer_id + 10, "index": 2, "name": "Precomp",
        "sourceCompId": layer_id + 100, "properties": {},
    })
    for offset in (100, 200):
        data["comps"].append({**root, "id": layer_id + offset, "name": "Nested", "layers": []})
    path.write_text(json.dumps(data))


class InterchangeEvidence(unittest.TestCase):
    def setUp(self):
        self.scratch = tempfile.TemporaryDirectory()
        self.addCleanup(self.scratch.cleanup)
        self.directory = Path(self.scratch.name)

    def cli(self, stage, *args):
        return subprocess.run([sys.executable, str(SCRIPT), stage, str(self.run_dir), *args],
                              text=True, capture_output=True, check=False)

    def record(self, scenario):
        self.run_dir = self.directory / scenario
        self.run_dir.mkdir()
        self.source = self.run_dir / "Source.aep"
        self.source.write_bytes(AEP)
        write_snapshot(self.run_dir / "Before.json", r"C:\fixture\Source.aep", 1)
        write_snapshot(self.run_dir / "After.json", "/fixture/Result.aep", 3)
        self.result = self.run_dir / "Result.aep"
        self.result.write_bytes(AEP)
        recorded = self.cli("record-source", scenario, BUILD, "windows")
        self.assertEqual(recorded.returncode, 0, recorded.stderr)
        if scenario in FIXTURES:
            filename, data = FIXTURES[scenario]
            self.intermediate = self.run_dir / filename
            self.intermediate.write_bytes(data)
            recorded = self.cli("record-intermediate")
            self.assertEqual(recorded.returncode, 0, recorded.stderr)

    def assert_rejected(self, result, diagnostic):
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(diagnostic, result.stderr)
        self.assertFalse(result.stdout)

    def test_four_scenarios_accept_renumbered_ids_and_check_all_artifacts(self):
        for scenario in ("aep", "aepx", "aet", "older"):
            with self.subTest(scenario=scenario):
                self.record(scenario)
                target = "23.6x1" if scenario == "older" else BUILD
                result = self.cli("verify", target)
                self.assertEqual(result.returncode, 0, result.stderr)
                verified = json.loads(result.stdout)
                self.assertEqual(verified["scenario"], scenario)
                self.assertFalse(verified["hostProvenanceVerified"])
                self.assertEqual(len(verified["artifacts"]), 5 if scenario in FIXTURES else 4)

    def test_source_overwrite_or_intermediate_change_refused(self):
        self.record("aepx")
        self.intermediate.write_bytes(AEPX.replace(b"/>", b" majorVersion=\"1\"/>"))
        self.assert_rejected(self.cli("verify", BUILD), "Interchange.aepx changed")
        self.source.write_bytes(AEP + b"corrupt")
        self.assert_rejected(self.cli("verify", BUILD), "Source.aep changed")

    def test_source_record_cannot_be_replaced(self):
        self.record("aep")
        self.assert_rejected(self.cli("record-source", "aep", BUILD, "windows"), "File exists")

    def test_previous_major_required_for_older_format(self):
        self.record("older")
        self.assert_rejected(self.cli("verify", BUILD), "previous Adobe major")

    def test_reject_wrong_type_and_truncated_binary(self):
        self.record("aep")
        for content in (AEPX, AEP[:-1]):
            self.result.write_bytes(content)
            self.assert_rejected(self.cli("verify", BUILD), "complete RIFX/Egg!")

    def test_reject_xml_impostor_and_entity_declarations(self):
        self.record("aepx")
        self.intermediate.write_bytes(b"<project/>")
        self.assert_rejected(self.cli("verify", BUILD), "After Effects XML project root")
        self.intermediate.write_bytes(b'<!DOCTYPE x [<!ENTITY ref "no">]>' + AEPX)
        self.assert_rejected(self.cli("verify", BUILD), "DTD or entity")

    def test_accept_utf16_xml_and_refuse_its_doctype(self):
        self.record("aepx")
        record = self.run_dir / "Intermediate.record.json"
        record.unlink()
        self.intermediate.write_bytes(AEPX.decode().encode("utf-16"))
        recorded = self.cli("record-intermediate")
        self.assertEqual(recorded.returncode, 0, recorded.stderr)
        verified = self.cli("verify", BUILD)
        self.assertEqual(verified.returncode, 0, verified.stderr)
        self.intermediate.write_bytes(('<!DOCTYPE x>' + AEPX.decode()).encode("utf-16"))
        self.assert_rejected(self.cli("verify", BUILD), "DTD or entity")

    def test_reject_direct_alias_of_source(self):
        self.record("aep")
        self.result.unlink()
        self.result.hardlink_to(self.source)
        self.assert_rejected(self.cli("verify", BUILD), "must be independent")

    def test_reject_wrong_or_unresolved_precomp_binding(self):
        self.record("aep")
        after = self.run_dir / "After.json"
        capture = json.loads(after.read_text())
        layer = capture["comps"][0]["layers"][1]
        layer["sourceCompId"] = capture["comps"][2]["id"]
        after.write_text(json.dumps(capture))
        self.assert_rejected(self.cli("verify", BUILD), "inspected values differ")
        layer["sourceCompId"] = 999
        after.write_text(json.dumps(capture))
        self.assert_rejected(self.cli("verify", BUILD), "Unknown source composition")

    def test_reject_content_drift_and_stale_capture(self):
        self.record("aep")
        path = self.run_dir / "After.json"
        path.write_text(path.read_text().replace('"ORBIT"', '"ALTERED"'))
        self.assert_rejected(self.cli("verify", BUILD), "inspected values differ")
        write_snapshot(path, "/fixture/Source.aep", 3)
        self.assert_rejected(self.cli("verify", BUILD), "not captured with Result.aep open")


if __name__ == "__main__":
    unittest.main()
