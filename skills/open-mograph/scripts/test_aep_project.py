"""Fail-closed regression tests for transaction plans, audits and exact undo."""
import importlib.util
import tempfile
from pathlib import Path
import unittest
import json
import os
import stat

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("tx", ROOT / "aep-project.py")
tx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tx)


class ProjectTransactions(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.d = Path(self.temp.name)
        self.source, self.edited, self.journal = (self.d / n for n in ("original.aep", "edited.aep", "undo.json"))
        board = tx.native.load(ROOT.parent / "references/ae-demo.json")
        tx.native.create(board, self.source, "windows", "24.0x55")
        self.plan = tx.inventory(self.source, "windows")
        self.c = self.plan["comps"][0]["id"]
        self.l = self.plan["comps"][0]["layers"][0]["id"]
        self.original = self.source.read_bytes()

    def apply(self, operations):
        self.plan["operations"] = operations
        return tx.apply(self.source, self.plan, self.edited, self.journal, "windows")

    def test_expression_and_marker_exact_undo(self):
        report = self.apply([{"op":"set-expression","compId":self.c,"layerId":self.l,
                              "property":"opacity","expression":"value * 0.5","enabled":True},
                             {"op":"marker","compId":self.c,"frame":1,"comment":"Test marker"}])
        self.assertEqual(report["operationsVerified"], 2)
        self.assertTrue(report["exactUndoVerified"])
        self.assertGreater(report["unchangedChunkScopes"], 0)
        self.assertGreater(report["unchangedRootChunks"], 0)
        self.assertNotEqual(self.original, self.edited.read_bytes())
        self.assertEqual(self.original, self.source.read_bytes())
        app = tx.py_aep.parse(self.edited, platform="windows")
        c = app.project.compositions[0]
        self.assertEqual(c.layers[0].transform.opacity.expression, "value * 0.5")
        self.assertEqual(c.marker_property.keyframes[0].value.comment, "Test marker")
        restored = self.d / "restored.aep"
        tx.undo(self.edited, tx.native.load(self.journal), restored, "windows")
        self.assertEqual(restored.read_bytes(), self.original)

    def test_invalid_plan_refused_without_output(self):
        with self.assertRaises(ValueError):
            self.apply([{"op":"set-parent","compId":self.c,"layerId":self.l,"parentId":self.l}])
        self.assertFalse(self.edited.exists())
        self.assertFalse(self.journal.exists())
        self.plan["sourceSha256"] = "wrong"
        with self.assertRaises(ValueError):
            self.apply([{"op":"set-comp","compId":self.c,"field":"comment","value":"test"}])
        self.assertFalse(self.edited.exists())

    def test_tampered_undo_and_overwrite_refused(self):
        self.apply([{"op":"set-comp","compId":self.c,"field":"comment","value":"test"}])
        record = tx.native.load(self.journal)
        bad = self.d / "bad.aep"
        bad.write_bytes(self.edited.read_bytes() + b"bad")
        with self.assertRaises(ValueError):
            tx.undo(bad, record, self.d / "no.aep", "windows")
        record["sourceSha256"] = "0" * 64
        with self.assertRaises(ValueError):
            tx.undo(self.edited, record, self.d / "no.aep", "windows")
        with self.assertRaises(ValueError):
            tx.undo(self.edited, tx.native.load(self.journal), self.source, "windows")
        self.assertFalse((self.d / "no.aep").exists())
        self.assertEqual(self.source.read_bytes(), self.original)

    @unittest.skipUnless(os.name == "posix", "POSIX permission bits")
    def test_undo_journal_is_private_even_with_permissive_umask(self):
        previous = os.umask(0)
        try:
            self.apply([{"op": "set-comp", "compId": self.c, "field": "comment", "value": "test"}])
        finally:
            os.umask(previous)
        self.assertEqual(stat.S_IMODE(self.journal.stat().st_mode), 0o600)
        restored = self.d / "restored.aep"
        tx.undo(self.edited, tx.native.load(self.journal), restored, "windows")
        self.assertEqual(restored.read_bytes(), self.original)

    def test_delta_insertion_deletion_and_noop(self):
        for original, edited in [(b"abc",b"abxc"),(b"abxc",b"abc"),(b"abc",b"abc"),(b"abc",b"xyz")]:
            self.assertEqual(tx.undo_bytes(edited, tx.delta(original, edited)), original)


if __name__ == "__main__":
    unittest.main()
