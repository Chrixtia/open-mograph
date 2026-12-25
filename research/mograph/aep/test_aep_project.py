"""Fail-closed regression tests for transaction plans, audits and exact undo."""
import importlib.util
import tempfile
from pathlib import Path
import unittest
import json
import os
import stat
import base64
from unittest.mock import patch
from py_aep.models.text.text_document import TextDocument
from py_aep.models.properties.gradient import Gradient, GradientColorStop, GradientAlphaStop
from py_aep.models.properties.keyframe_ease import KeyframeEase

ROOT = Path(__file__).resolve().parents[3] / "skills" / "open-mograph" / "scripts"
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

    def test_reject_unbounded_and_malformed_undo_payloads(self):
        record = tx.delta(b"old", b"new")
        for change in ({"sourceBytes": 2**100},
                       {"sourceBytes": tx.MAX_PROJECT_BYTES + 1},
                       {"originalMiddleZlib": "%%%%"},
                       {"originalMiddleZlib": base64.b64encode(b"invalid zlib").decode()},
                       {"sourceBytes": True}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                tx.undo_bytes(b"new", {**record, **change})
        with patch.object(tx, "MAX_ENCODED_BYTES", 4):
            with self.assertRaisesRegex(ValueError, "size"):
                tx.undo_bytes(b"new", record)
        with patch.object(tx, "MAX_COMPRESSED_BYTES", 1):
            with self.assertRaisesRegex(ValueError, "size"):
                tx.undo_bytes(b"new", record)
        self.journal.write_text("x" * 10)
        with patch.object(tx, "MAX_JOURNAL_BYTES", 5):
            with self.assertRaisesRegex(ValueError, "limit"):
                tx.load_undo(self.journal)
        self.assertFalse(self.edited.exists())

    def animated_fixture(self):
        app = tx.py_aep.new(version="24.0x55", platform="windows")
        c = app.project.root_folder.add_comp("Animated", 1920, 1080, 1, 5, 30)
        text = c.add_text("First")
        shape = c.add_shape()
        gradient = shape.contents.add_property("ADBE Vector Graphic - G-Fill").property("ADBE Vector Grad Colors")
        for time in (0, 1):
            doc = TextDocument("First" if time == 0 else "Other")
            text.text.source_text.set_value_at_time(time, doc)
            text.text.source_text.keyframes[time].value.font_size = 20 + time
            value = Gradient([GradientColorStop(0, .5, (time,0,0)), GradientColorStop(1,.5,(1,1,1))],
                             [GradientAlphaStop(0,.5,1),GradientAlphaStop(1,.5,1)])
            gradient.set_value_at_time(time, value)
        source = self.d / "animated.aep"
        app.project.save(source)
        return source, c.id, text.id, shape.id

    def test_animated_text_verifies_untouched_styles_and_keys(self):
        source, cid, lid, _ = self.animated_fixture()
        op = {"op":"set-text","compId":cid,"layerId":lid,"property":"text","keyIndex":1,"value":"Changed"}
        plan = tx.inventory(source,"windows")
        plan["operations"] = [op]
        tx.apply(source,plan,self.edited,self.journal,"windows")
        app = tx.py_aep.parse(self.edited,platform="windows")
        p = tx.native.locate(app,cid,lid).text.source_text
        self.assertEqual([(k.value.text,k.value.font_size) for k in p.keyframes],[("Changed",20),("Other",21)])
        # Verify the predicate itself detects corruption of an unedited key.
        app = tx.py_aep.parse(source,platform="windows")
        check = tx.operation(app,op,set(),set(),{})
        p = tx.native.locate(app,cid,lid).text.source_text
        self.assertTrue(check(app))
        doc = p.keyframes[1].value
        doc.font_size = 40
        p.keyframes[1].value = doc
        self.assertFalse(check(app))
        # Independent keys can be changed together, including their original styles.
        plan["operations"] = [op, {**op, "keyIndex": 2, "value": "Second"}]
        self.edited.unlink()
        self.journal.unlink()
        tx.apply(source,plan,self.edited,self.journal,"windows")
        app = tx.py_aep.parse(self.edited,platform="windows")
        p = tx.native.locate(app,cid,lid).text.source_text
        self.assertEqual([(k.value.text,k.value.font_size) for k in p.keyframes],[("Changed",20),("Second",21)])

    def test_animated_gradient_verifies_all_keys_and_metadata(self):
        source,cid,_,lid = self.animated_fixture()
        app=tx.py_aep.parse(source,platform="windows")
        layer=tx.native.locate(app,cid,lid)
        path,p=next((path,p) for path,p in tx.walk(layer.properties) if p.match_name=="ADBE Vector Grad Colors")
        op={"op":"set-gradient-stop","compId":cid,"layerId":lid,"propertyPath":path,"keyIndex":1,"stopIndex":1,"color":[.5,.25,0]}
        plan=tx.inventory(source,"windows")
        plan["operations"]=[op]
        tx.apply(source,plan,self.edited,self.journal,"windows")
        result=tx.py_aep.parse(self.edited,platform="windows")
        p2=tx.native.resolve(tx.native.locate(result,cid,lid),path)
        self.assertEqual(tuple(p2.keyframes[0].value.color_stops[0].color),(.5,.25,0))
        self.assertEqual(tuple(p2.keyframes[1].value.color_stops[0].color),(1,0,0))
        check=tx.operation(app,op,set(),set(),{})
        self.assertTrue(check(app))
        g=p.keyframes[1].value
        g.color_stops[0].color=(0,1,0)
        p.keyframes[1].value=g
        self.assertFalse(check(app))
        app=tx.py_aep.parse(source,platform="windows")
        check=tx.operation(app,op,set(),set(),{})
        p=tx.native.resolve(tx.native.locate(app,cid,lid),path)
        p.keyframes[1].label=3
        self.assertFalse(check(app))
        plan["operations"]=[op,{**op,"keyIndex":2,"color":[.25,.5,0]}]
        self.edited.unlink()
        self.journal.unlink()
        tx.apply(source,plan,self.edited,self.journal,"windows")
        result=tx.py_aep.parse(self.edited,platform="windows")
        p2=tx.native.resolve(tx.native.locate(result,cid,lid),path)
        self.assertEqual(tuple(p2.keyframes[1].value.color_stops[0].color),(.25,.5,0))

    def test_delta_insertion_deletion_and_noop(self):
        for original, edited in [(b"abc",b"abxc"),(b"abxc",b"abc"),(b"abc",b"abc"),(b"abc",b"xyz")]:
            self.assertEqual(tx.undo_bytes(edited, tx.delta(original, edited)), original)

    def test_move_orbit_opacity_key_reopens_and_restores_binary(self):
        report = self.apply([{"op": "move-key", "compId": self.c, "layerId": self.l,
                              "property": "opacity", "keyIndex": 2, "frame": 32}])
        self.assertEqual(report["operationsVerified"], 1)
        self.assertGreaterEqual(report["unchangedChunkScopes"], 2)
        app = tx.py_aep.parse(self.edited, platform="windows")
        opacity = tx.native.get_prop(tx.native.locate(app, self.c, self.l), "opacity")
        self.assertEqual([(key.frame_time, key.value) for key in opacity.keyframes], [(0, 0), (32, 100)])
        self.assertAlmostEqual(opacity.keyframes[0].out_temporal_ease[0].speed, 187.5)
        self.assertEqual(opacity.keyframes[0].out_interpolation_type.name, "LINEAR")
        self.assertEqual(opacity.keyframes[1].in_interpolation_type.name, "LINEAR")
        restored = self.d / "moved-restored.aep"
        tx.undo(self.edited, tx.native.load(self.journal), restored, "windows")
        self.assertEqual(restored.read_bytes(), self.original)

    def test_move_key_rejects_collision_and_exclusive_out_point(self):
        for frame, message in ((0, "between adjacent"), (180, "outside composition")):
            with self.subTest(frame=frame), self.assertRaisesRegex(ValueError, message):
                self.apply([{"op": "move-key", "compId": self.c, "layerId": self.l,
                             "property": "opacity", "keyIndex": 2, "frame": frame}])
            self.assertFalse(self.edited.exists())
            self.assertFalse(self.journal.exists())
            self.assertEqual(self.source.read_bytes(), self.original)

    def test_move_key_preserves_manual_bezier_speeds_and_influence(self):
        app = tx.py_aep.parse(self.source, platform="windows")
        opacity = tx.native.get_prop(tx.native.locate(app, self.c, self.l), "opacity")
        first, second = opacity.keyframes
        first.out_interpolation_type = tx.KeyframeInterpolationType.BEZIER
        second.in_interpolation_type = tx.KeyframeInterpolationType.BEZIER
        first.out_temporal_ease = [KeyframeEase(speed=60, influence=25)]
        second.in_temporal_ease = [KeyframeEase(speed=120, influence=50)]
        curved = self.d / "curved.aep"
        app.project.save(curved)
        plan = tx.inventory(curved, "windows")
        plan["operations"] = [{"op": "move-key", "compId": self.c, "layerId": self.l,
                               "property": "opacity", "keyIndex": 2, "frame": 32}]
        tx.apply(curved, plan, self.edited, self.journal, "windows")
        reopened = tx.py_aep.parse(self.edited, platform="windows")
        first, second = tx.native.get_prop(tx.native.locate(reopened, self.c, self.l), "opacity").keyframes
        self.assertEqual(second.frame_time, 32)
        for ease, speed, influence in ((first.out_temporal_ease[0], 60, 25),
                                      (second.in_temporal_ease[0], 120, 50)):
            self.assertAlmostEqual(ease.speed, speed)
            self.assertAlmostEqual(ease.influence, influence)

    def test_move_key_only_changes_the_target_instance_of_a_shared_precomp(self):
        app = tx.py_aep.parse(self.source, platform="windows")
        shared = app.project.compositions[0]
        parent = app.project.root_folder.add_comp("Parent", 1080, 1080, 1, 3, 30)
        early, later = parent.add(shared), parent.add(shared)
        early.name, later.name = "Early", "Later"
        later.start_time = 10 / 30
        for instance, offset in ((early, 0), (later, later.start_time)):
            opacity = instance.transform.opacity
            opacity.set_value_at_time(offset, 0)
            opacity.set_value_at_time(offset + 22 / 30, 100)
        nested = self.d / "nested.aep"
        app.project.save(nested)
        plan = tx.inventory(nested, "windows")
        plan["operations"] = [{"op": "move-key", "compId": parent.id, "layerId": later.id,
                               "property": "opacity", "keyIndex": 2, "frame": 40}]
        report = tx.apply(nested, plan, self.edited, self.journal, "windows")
        self.assertEqual(set(report["changedChunkScopes"]), {f"item:{parent.id}", f"layer:{parent.id}:{later.id}"})
        reopened = tx.py_aep.parse(self.edited, platform="windows")
        result = tx.native.locate(reopened, parent.id, later.id)
        self.assertEqual(result.source.id, shared.id)
        self.assertEqual([key.frame_time for key in result.transform.opacity.keyframes], [10, 40])

    def test_hold_retime_layer_marker_and_switches_reopen_on_both_native_formats(self):
        for platform in ("windows", "macos"):
            with self.subTest(platform=platform):
                source = self.d / f"hold-{platform}.aep"
                output = self.d / f"edited-{platform}.aep"
                journal = self.d / f"undo-{platform}.json"
                restored = self.d / f"restored-{platform}.aep"
                fixture = self.d / f"fixture-{platform}.aep"
                board = tx.native.load(ROOT.parent / "references/ae-demo.json")
                tx.native.create(board, fixture, platform, "24.0x55")
                app = tx.py_aep.parse(fixture, platform=platform)
                comp = app.project.compositions[0]
                layer = comp.layers[0]
                opacity = tx.native.get_prop(layer, "opacity")
                opacity.keyframes[0].out_interpolation_type = tx.KeyframeInterpolationType.HOLD
                app.project.save(source)
                original = source.read_bytes()
                plan = tx.inventory(source, platform)
                target = {"compId": comp.id, "layerId": layer.id}
                marker = {**target, "op": "marker", "frame": 12, "comment": "Hold checkpoint"}
                plan["operations"] = [
                    {**target, "op": "move-key", "property": "opacity", "keyIndex": 2, "frame": 32},
                    marker,
                    {**target, "op": "set-layer", "field": "enabled", "value": False},
                    {**target, "op": "set-layer", "field": "shy", "value": True},
                ]
                report = tx.apply(source, plan, output, journal, platform)
                self.assertEqual(report["operationsVerified"], 4)
                reopened = tx.py_aep.parse(output, platform=platform)
                edited = tx.native.locate(reopened, comp.id, layer.id)
                first, second = tx.native.get_prop(edited, "opacity").keyframes
                self.assertEqual((first.frame_time, first.value, first.out_interpolation_type.name),
                                 (0, 0, "HOLD"))
                self.assertEqual((second.frame_time, second.value), (32, 100))
                self.assertEqual([(key.frame_time, key.value.comment) for key in edited.marker.keyframes],
                                 [(12, "Hold checkpoint")])
                self.assertFalse(edited.enabled)
                self.assertTrue(edited.shy)
                tx.undo(output, tx.native.load(journal), restored, platform)
                self.assertEqual(restored.read_bytes(), original)

                refused = self.d / f"refused-{platform}.aep"
                refused_journal = self.d / f"refused-{platform}.json"
                plan["operations"] = [marker, marker]
                with self.assertRaisesRegex(ValueError, "Existing marker"):
                    tx.apply(source, plan, refused, refused_journal, platform)
                self.assertFalse(refused.exists())
                self.assertFalse(refused_journal.exists())
                self.assertEqual(source.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
