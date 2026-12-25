"""Local binary codec/import and host-generator regression tests (no AE required)."""
import importlib.util
import sys
import json
from pathlib import Path
import struct
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[3] / "skills" / "open-mograph" / "scripts"
sys.path.insert(0, str(ROOT))
spec = importlib.util.spec_from_file_location("presets", ROOT / "aep-presets.py")
presets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(presets)
tx,codec=presets.tx,presets.codec


def chunk(tag,body):
    return tag+struct.pack(">I",len(body))+body+(b"\0" if len(body)&1 else b"")


def list_chunk(form,*children):
    return chunk(b"LIST",form+b"".join(children))


def path_chunk(*names):
    return list_chunk(b"tdsp",*(list_chunk(b"tdsi",chunk(b"tdmn",n.encode()+b"\0")) for n in names))


class Presets(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.d=Path(self.tmp.name)
        self.source=self.d/"target.aep"
        self.ffx=self.d/"preset.ffx"
        a=tx.py_aep.new(version="22.0x55",platform="windows")
        c=a.project.root_folder.add_comp("Target",1920,1080,1,5,30)
        l=c.add_solid([.5,.5,.5],"Target",1920,1080)
        self.cid,self.lid=c.id,l.id
        a.project.save(self.source)
        l.effects.add_property("ADBE Slider Control").properties[0].value=42
        block=codec.serialize_chunk(codec.effect_pairs(l.effects)[0][1])
        # Synthetic FFX-shaped fixture covers codec mechanics; external report
        # tests real AE-saved FFX files separately.
        self.data=chunk(b"RIFX",b"FaFX"+chunk(b"head",struct.pack(">4I",3,93,43,0))+
                        list_chunk(b"besc",chunk(b"beso",b""),
                                   path_chunk("ADBE Effect Parade","ADBE Slider Control"),
                                   path_chunk("ADBE End of path sentinel"),block))
        self.ffx.write_bytes(self.data)

    def test_native_apply_and_exact_undo(self):
        report,_=codec.inspect(self.data)
        self.assertTrue(report["effectOnlyCandidate"])
        self.assertEqual(report["effects"][0]["matchName"],"ADBE Slider Control")
        root,tail=codec.read_ffx(self.data)
        self.assertEqual(root.encode()+tail,self.data)
        out,journal=self.d/"out.aep",self.d/"undo.json"
        result=presets.apply(self.source,self.ffx,self.cid,self.lid,out,journal,"windows")
        self.assertTrue(result["exactUndoVerified"])
        a=tx.py_aep.parse(out,platform="windows")
        l=tx.native.locate(a,self.cid,self.lid)
        self.assertEqual(l.effects.properties[0].properties[0].value,42)
        tx.undo(out,tx.native.load(journal),self.d/"restore.aep","windows")
        self.assertEqual((self.d/"restore.aep").read_bytes(),self.source.read_bytes())

    def test_reject_bad_chunk_and_version(self):
        for invalid in (self.data[:-1],b"RIFX"+b"\0"*8,self.data+b"bad"):
            with self.assertRaises(ValueError):
                codec.read_ffx(invalid)
        old=self.d/"old.ffx"
        b=bytearray(self.data);struct.pack_into(">I",b,24,68);old.write_bytes(b)
        with self.assertRaises(ValueError):
            presets.apply(self.source,old,self.cid,self.lid,self.d/"bad.aep",self.d/"bad.json","windows")
        self.assertFalse((self.d/"bad.aep").exists())
        self.assertFalse((self.d/"bad.json").exists())

    def test_refuse_mislabeled_effect_descriptor(self):
        # Keep the payload intact; change only the outer effect identity.
        root, tail = codec.read_ffx(self.data)
        path = next(n for n in codec.descendants(root) if n.form == b"tdsp")
        label = next(n for n in codec.descendants(path) if n.tag == b"tdmn"
                     and n.body.startswith(b"ADBE Slider Control"))
        label.body = b"ADBE Angle Control\0".ljust(len(label.body), b"\0")
        malformed = root.encode() + tail
        report, _ = codec.inspect(malformed)
        self.assertFalse(report["effectOnlyCandidate"])
        self.ffx.write_bytes(malformed)
        for allow in (False, True):
            with self.assertRaises(ValueError):
                presets.apply(self.source, self.ffx, self.cid, self.lid,
                              self.d / "bad.aep", self.d / "bad.json", "windows", allow)
        self.assertFalse((self.d / "bad.aep").exists())
        self.assertFalse((self.d / "bad.json").exists())

    def test_refuse_renamed_parameter_schema(self):
        # Even rewriting all parameter match names cannot turn an Angle
        # Control descriptor into a Slider Control's trusted control type.
        a = tx.py_aep.parse(self.source, platform="windows")
        l = tx.native.locate(a, self.cid, self.lid)
        l.effects.add_property("ADBE Angle Control")
        block = codec.serialize_chunk(codec.effect_pairs(l.effects)[0][1])
        root, = codec.parse_nodes(block, 0, len(block))
        for n in codec.descendants(root):
            if n.tag == b"tdmn" and n.body.startswith(b"ADBE Angle Control-"):
                name = codec.text_field(n.body).replace("ADBE Angle Control-", "ADBE Slider Control-")
                n.body = name.encode().ljust(len(n.body), b"\0")
        r, tail = codec.read_ffx(self.data)
        besc = next(n for n in r.children if n.form == b"besc")
        besc.children = [root if n.form == b"sspc" else n for n in besc.children]
        malformed = r.encode() + tail
        self.assertFalse(codec.inspect(malformed)[0]["effectOnlyCandidate"])
        self.ffx.write_bytes(malformed)
        with self.assertRaises(ValueError):
            presets.apply(self.source, self.ffx, self.cid, self.lid,
                          self.d / "bad.aep", self.d / "bad.json", "windows")
        self.assertFalse((self.d / "bad.aep").exists())
        self.assertFalse((self.d / "bad.json").exists())

    def test_batch_independent_effect_edits_and_preserve_untouched_block(self):
        a = tx.py_aep.parse(self.source, platform="windows")
        l = tx.native.locate(a, self.cid, self.lid)
        for match in ("ADBE Slider Control", "ADBE Angle Control", "ADBE Checkbox Control"):
            l.effects.add_property(match).properties[0].value = 1
        source = self.d / "three.aep"
        a.project.save(source)
        a = tx.py_aep.parse(source, platform="windows")
        l = tx.native.locate(a, self.cid, self.lid)
        before = codec.effect_hashes(l.effects)
        paths = [(path, p) for path, p in tx.walk(l.properties)
                 if p.match_name in {"ADBE Slider Control-0001", "ADBE Angle Control-0001"}]
        plan = {"format": tx.FORMAT, "platform": "windows", "sourceSha256": tx.native.digest(source),
                "operations": [{"op": "set-effect-parameter", "compId": self.cid, "layerId": self.lid,
                                "propertyPath": path, "value": value}
                               for (path, _), value in zip(paths, [20, 45])]}
        out, journal = self.d / "batch.aep", self.d / "batch.json"
        result = tx.apply(source, plan, out, journal, "windows")
        self.assertEqual(result["operationsVerified"], 2)
        a = tx.py_aep.parse(out, platform="windows")
        l = tx.native.locate(a, self.cid, self.lid)
        self.assertEqual([e.properties[0].value for e in l.effects.properties], [20, 45, 1])
        self.assertEqual(codec.effect_hashes(l.effects)[2], before[2])
        restored = self.d / "restored.aep"
        tx.undo(out, tx.native.load(journal), restored, "windows")
        self.assertEqual(restored.read_bytes(), source.read_bytes())

    def prepare(self, **kwargs):
        return presets.prepare(self.source, self.ffx, self.d/"edited.aep",
                               self.d/"undo.json", self.d/"apply.jsx", self.cid,
                               kwargs.pop("lid", self.lid), kwargs.pop("time", 0),
                               "windows", "desktop-source.aep", "desktop-preset.ffx",
                               "desktop-edited.aep", **kwargs)

    def test_prepare_native_and_host_time(self):
        result = self.prepare()
        self.assertEqual(result["status"], "native-verified")
        self.assertTrue((self.d/"edited.aep").exists())
        self.assertTrue((self.d/"undo.json").exists())
        self.assertFalse((self.d/"apply.jsx").exists())
        (self.d/"edited.aep").unlink()
        (self.d/"undo.json").unlink()
        result = self.prepare(time=1)
        self.assertEqual(result["status"], "requires-after-effects")
        self.assertIn("Nonzero", result["reason"])
        self.assertFalse((self.d/"edited.aep").exists())
        script = (self.d/"apply.jsx").read_text()
        self.assertIn(codec.sha(self.source.read_bytes()), script)
        self.assertIn(codec.sha(self.ffx.read_bytes()), script)

    def test_prepare_legacy_property_only_and_opaque(self):
        root, tail = codec.read_ffx(self.data)
        head = next(n for n in root.children if n.tag == b"head")
        head.body = head.body[:4] + struct.pack(">I",68) + head.body[8:]
        self.ffx.write_bytes(root.encode()+tail)
        result = self.prepare()
        self.assertEqual(result["status"], "requires-after-effects")
        self.assertEqual(result["fileFormatVersion"],68)
        (self.d/"apply.jsx").unlink()
        property_data = chunk(b"RIFX",b"FaFX"+chunk(b"head",struct.pack(">4I",3,93,43,0))+
                              list_chunk(b"besc",path_chunk("ADBE Transform Group","ADBE Position"),
                                         path_chunk("ADBE End of path sentinel")))
        self.ffx.write_bytes(property_data)
        result = self.prepare()
        self.assertEqual(result["status"],"requires-after-effects")
        self.assertEqual(result["requiredDiscoveredEffects"],[])
        (self.d/"apply.jsx").unlink()
        self.ffx.write_bytes(b"future opaque Adobe FFX encoding")
        with self.assertRaises(ValueError):
            self.prepare()
        self.assertFalse((self.d/"apply.jsx").exists())
        result = self.prepare(allow_opaque=True)
        self.assertEqual(result["inspection"], "opaque")
        self.assertFalse(result["dependencyDiscoveryComplete"])
        self.assertFalse(result["aepCreated"])
        self.assertFalse((self.d/"edited.aep").exists())
        self.assertFalse((self.d/"undo.json").exists())

    def test_prepare_invalid_target_and_output_refusal(self):
        with self.assertRaises(ValueError):
            self.prepare(lid=999999)
        self.assertFalse((self.d/"apply.jsx").exists())
        (self.d/"edited.aep").write_bytes(b"untouched")
        with self.assertRaises(ValueError):
            self.prepare(host_only=True)
        self.assertEqual((self.d/"edited.aep").read_bytes(),b"untouched")
        self.assertFalse((self.d/"apply.jsx").exists())

    def test_host_selected_target_and_dependency_refusal(self):
        data = bytes(range(256)) * 257 + b"tail"
        script=presets.host_script("source.aep","preset.ffx","out.aep",1,2,0,["ADBE Slider Control"],codec.sha(data),codec.sha(data))
        # Node executes generated ES-compatible code against a tiny test double.
        # This checks selection/dependency behavior, not real After Effects.
        runner=r'''
const vm=require("vm"),assert=require("assert");
const src=process.argv[1];
function run(installed, mismatched, applyFails=false, sourceMismatch=false) {
 let saves=0, calls=0, closed=0;
 let bytes=Buffer.concat([Buffer.from(Array.from({length:256},(_,i)=>i).flatMap(i=>[i])), Buffer.alloc(0)]);
 bytes=Buffer.concat([...Array(257).fill(bytes),Buffer.from("tail")]);

 function File(p) {
   let fileBytes=Buffer.from(bytes);
   if((p==="preset.ffx" && mismatched) || (p==="source.aep" && sourceMismatch)) fileBytes[fileBytes.length-1]^=1;
   this.fsName=p;this.exists=p!=="out.aep";this.length=fileBytes.length;this.pos=0;this.error="";
   this.open=()=>{this.pos=0;return true};
   this.seek=(n)=>{this.pos=n;return true};
   this.read=(n)=>{let data=fileBytes.subarray(this.pos,this.pos+n);this.pos+=data.length;return data.toString("latin1")};
   this.close=()=>{closed++;return true};
   Object.defineProperty(this,"eof",{get:()=>this.pos>=this.length});
 }
 function CompItem(){this.id=1;this.duration=5;this.time=2;}
 let a={id:1,selected:true},b={id:2,selected:false,locked:false};
 let comp=new CompItem();comp.numLayers=2;comp.layer=i=>i===1?a:b;comp.openInViewer=()=>{};
 b.applyPreset=()=>{assert(!a.selected && b.selected && comp.time===0);calls++;if(applyFails)throw Error("host failure");};
 let app={effects:installed?[{matchName:"ADBE Slider Control"}]:[],
 project:{file:{fsName:"source.aep"},dirty:false,numItems:1,item:()=>comp,save:()=>{assert(a.selected&&!b.selected&&comp.time===2);saves++}},beginUndoGroup(){},endUndoGroup(){}};
 let error=null;try{vm.runInNewContext(src,{app,File,CompItem});}catch(e){error=e;}
 assert(a.selected&&!b.selected&&comp.time===2);
 assert.equal(closed,mismatched?1:2);return {saves,calls,error:!!error};
}
assert.deepEqual(run(true),{saves:1,calls:1,error:false});
assert.deepEqual(run(false),{saves:0,calls:0,error:true});
assert.deepEqual(run(true,true),{saves:0,calls:0,error:true});
assert.deepEqual(run(true,false,true),{saves:0,calls:1,error:true});
assert.deepEqual(run(true,false,false,true),{saves:0,calls:0,error:true});
'''
        p=subprocess.run(["node","-e",runner,script],capture_output=True,text=True)
        self.assertEqual(p.returncode,0,p.stderr)


if __name__=="__main__":
    unittest.main()
