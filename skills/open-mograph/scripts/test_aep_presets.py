"""Local binary codec/import and host-generator regression tests (no AE required)."""
import importlib.util
import json
from pathlib import Path
import struct
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent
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

    def test_host_selected_target_and_dependency_refusal(self):
        script=presets.host_script("source.aep","preset.ffx","out.aep",1,2,0,["ADBE Slider Control"])
        # Node executes generated ES-compatible code against a tiny test double.
        # This checks selection/dependency behavior, not real After Effects.
        runner=r'''
const vm=require("vm"),assert=require("assert");
const src=process.argv[1];
function run(installed) {
 let saves=0, calls=0;
 function File(p) {this.fsName=p;this.exists=p!=="out.aep";}
 function CompItem(){this.id=1;this.duration=5;this.time=2;}
 let a={id:1,selected:true},b={id:2,selected:false,locked:false};
 let comp=new CompItem();comp.numLayers=2;comp.layer=i=>i===1?a:b;comp.openInViewer=()=>{};
 b.applyPreset=()=>{assert(!a.selected && b.selected);calls++;};
 let app={effects:installed?[{matchName:"ADBE Slider Control"}]:[],
 project:{file:{fsName:"source.aep"},dirty:false,numItems:1,item:()=>comp,save:()=>saves++},beginUndoGroup(){},endUndoGroup(){}};
 let error=null;try{vm.runInNewContext(src,{app,File,CompItem});}catch(e){error=e;}
 assert(a.selected&&!b.selected&&comp.time===2);
 return {saves,calls,error:!!error};
}
assert.deepEqual(run(true),{saves:1,calls:1,error:false});
assert.deepEqual(run(false),{saves:0,calls:0,error:true});
'''
        p=subprocess.run(["node","-e",runner,script],capture_output=True,text=True)
        self.assertEqual(p.returncode,0,p.stderr)


if __name__=="__main__":
    unittest.main()
