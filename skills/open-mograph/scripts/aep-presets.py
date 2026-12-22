#!/usr/bin/env python3
"""Inspect/roundtrip real FFX, apply compatible effect presets, and generate a desktop AE fallback."""
import argparse
import importlib.util
import json
from pathlib import Path
import os
import re
import struct
import tempfile

import aep_preset_codec as codec

spec = importlib.util.spec_from_file_location("tx", Path(__file__).with_name("aep-project.py"))
tx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tx)


def put(path, suffix, data):
    tx.native.new_output(path, suffix)
    with tempfile.TemporaryDirectory(dir=path.parent) as d:
        p = Path(d) / "candidate"
        p.write_bytes(data)
        os.link(p, path)


def catalog(source, platform):
    tx.native.validate_rifx(source)
    app = tx.py_aep.parse(source, platform=platform)
    rows = []
    for c in app.project.compositions:
        for l in c.layers:
            try:
                effects = l.effects.properties
            except AttributeError:
                continue
            for i,e in enumerate(effects):
                params = []
                for path,p in tx.walk(e.properties):
                    params.append({"path":path,"name":p.name,"matchName":p.match_name,
                                   "valueType":p.property_value_type.name,**tx.native.read_native(p)})
                rows.append({"compId":c.id,"layerId":l.id,"effectIndex":i+1,
                             "name":e.name,"matchName":e.match_name,
                             "dependencyKind":codec.type_of(e.match_name),"parameters":params})
    return {"format":"open-mograph-effect-catalog/1","projectSha256":tx.native.digest(source),
            "fileFormatVersion":app._head.file_format_version,"instances":rows,
            "backendBuiltinMatchNames":sorted(set(codec.BUILTIN_EFFECTS)|set(codec.EXPRESSION_CONTROLS)),
            "projectEffectDefinitions":list(app.project.effect_names),
            "pluginExecutionVerified":False}


def apply(source, preset, cid, lid, output, undo, platform, allow_external=False):
    data=tx.bounded_read(preset, codec.MAX_FFX_BYTES)
    plan={"format":tx.FORMAT,"platform":platform,"sourceSha256":tx.native.digest(source),
          "operations":[{"op":"apply-ffx","compId":cid,"layerId":lid,"presetPath":str(preset),
                         "presetSha256":codec.sha(data),"allowExternal":allow_external}]}
    return tx.apply(source,plan,output,undo,platform)


def host_script(source_path, preset_path, output_path, cid, lid, time, required, preset_sha256, source_sha256=None):
    """Generate an AE-hosted fallback. No host action occurs in the cloud."""
    if (not isinstance(required,list) or not all(isinstance(x,str) for x in required)
            or type(cid) is not int or type(lid) is not int or not tx.native.finite(time) or time < 0
            or not isinstance(preset_sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", preset_sha256)
            or (source_sha256 is not None and (not isinstance(source_sha256, str)
                or not re.fullmatch(r"[0-9a-f]{64}", source_sha256)))):
        raise ValueError("Invalid desktop target")
    opts=json.dumps({"source":source_path,"preset":preset_path,"output":output_path,
                     "compId":cid,"layerId":lid,"time":time,"required":required,"presetSha256":preset_sha256,"sourceSha256":source_sha256},ensure_ascii=True)
    return """// Open Mograph: run in Adobe After Effects, not the cloud.
(function () {
    var cfg = """+opts+""";
    var input = new File(cfg.source), preset = new File(cfg.preset), output = new File(cfg.output);
    if (!input.exists || !preset.exists || output.exists ||
        input.fsName === output.fsName || !/\\.ffx$/i.test(cfg.preset) ||
        !/\\.aep$/i.test(cfg.output)) throw new Error("Missing input/preset or unsafe output");
    if (!app.project.file || app.project.file.fsName !== input.fsName || app.project.dirty !== false)
        throw new Error("Open the exact saved source project first; save any pending edits");
    // ES3 SHA-256 over ExtendScript BINARY file data. No shell or network.
    function sha256File(file,limit) {
        var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
          0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
          0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
          0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
          0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
          0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
          0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
          0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
        var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
        function rotr(x,n){return (x>>>n)|(x<<(32-n));}
        function block(s,offset) {
            var w=[],j,a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7],x,y,t1,t2;
            for(j=0;j<16;j++){
                var p=offset+j*4;
                w[j]=((s.charCodeAt(p)&255)<<24)|((s.charCodeAt(p+1)&255)<<16)|((s.charCodeAt(p+2)&255)<<8)|(s.charCodeAt(p+3)&255);
            }
            for(j=16;j<64;j++){
                x=w[j-15];y=w[j-2];
                w[j]=(w[j-16]+(rotr(x,7)^rotr(x,18)^(x>>>3))+w[j-7]+(rotr(y,17)^rotr(y,19)^(y>>>10)))|0;
            }
            for(j=0;j<64;j++){
                t1=(h+(rotr(e,6)^rotr(e,11)^rotr(e,25))+((e&f)^(~e&g))+K[j]+w[j])|0;
                t2=((rotr(a,2)^rotr(a,13)^rotr(a,22))+((a&b)^(a&c)^(b&c)))|0;
                h=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;
            }
            H[0]=(H[0]+a)|0;H[1]=(H[1]+b)|0;H[2]=(H[2]+c)|0;H[3]=(H[3]+d)|0;
            H[4]=(H[4]+e)|0;H[5]=(H[5]+f)|0;H[6]=(H[6]+g)|0;H[7]=(H[7]+h)|0;
        }
        var total=0,tail="",part,p,j,hex="",size=file.length;
        if (size<0 || size>limit) throw new Error("File exceeds desktop verification size limit");
        file.encoding="BINARY";
        if (!file.open("r")) throw new Error("Cannot open desktop FFX for verification");
        try {
            // Setting encoding after open also defeats automatic BOM detection.
            file.encoding="BINARY";
            if (!file.seek(0,0)) throw new Error("Cannot seek desktop FFX");
            while(!file.eof){
                part=file.read(65536);
                if(file.error || !part.length) throw new Error("Cannot read desktop FFX");
                total+=part.length;
                if(total>limit || total>size) throw new Error("Desktop FFX changed size");
                tail+=part;
                for(p=0;p+64<=tail.length;p+=64) block(tail,p);
                tail=tail.substr(p);
            }
        } finally { file.close(); }
        if(total!==size) throw new Error("Desktop FFX changed size");
        tail+=String.fromCharCode(128);
        while(tail.length%64!==56) tail+=String.fromCharCode(0);
        // Limit is 256 MiB, so high 32 bits of bit length are zero.
        for(j=0;j<4;j++) tail+=String.fromCharCode(0);
        for(j=24;j>=0;j-=8) tail+=String.fromCharCode((total*8>>>j)&255);
        for(p=0;p<tail.length;p+=64) block(tail,p);
        for(j=0;j<8;j++) hex+=("00000000"+(H[j]>>>0).toString(16)).slice(-8);
        return hex;
    }
    if (sha256File(preset,64*1024*1024) !== cfg.presetSha256)
        throw new Error("Desktop FFX checksum differs from inspected preset");
    if (cfg.sourceSha256 !== null && sha256File(input,256*1024*1024) !== cfg.sourceSha256)
        throw new Error("Desktop AEP checksum differs from prepared source");
    var available = {}, i, j;
    for (i=0; i<app.effects.length; i++) available["$"+app.effects[i].matchName]=true;
    for (i=0; i<cfg.required.length; i++)
        if (!available["$"+cfg.required[i]]) throw new Error("Required effect not installed: "+cfg.required[i]);
    var comp=null, layer=null;
    for (i=1; i<=app.project.numItems; i++) {
        var item=app.project.item(i);
        if (item.id===cfg.compId && item instanceof CompItem) { comp=item; break; }
    }
    if (!comp || cfg.time>=comp.duration) throw new Error("Invalid composition or time");
    for (i=1; i<=comp.numLayers; i++) if (comp.layer(i).id===cfg.layerId) { layer=comp.layer(i); break; }
    if (!layer || layer.locked) throw new Error("Missing or locked target layer");
    var selected=[], oldTime=comp.time, begun=false;
    for (i=1; i<=comp.numLayers; i++) if (comp.layer(i).selected) selected.push(comp.layer(i));
    try {
        app.beginUndoGroup("Open Mograph Apply FFX"); begun=true;
        comp.openInViewer();
        for (i=1; i<=comp.numLayers; i++) comp.layer(i).selected=false;
        layer.selected=true;
        comp.time=cfg.time;
        layer.applyPreset(preset);
        // Only save to the explicit unused output, never the source.
        if (output.exists) throw new Error("Output appeared during apply");
    } finally {
        comp.time=oldTime;
        for (i=1; i<=comp.numLayers; i++) comp.layer(i).selected=false;
        for (j=0; j<selected.length; j++) selected[j].selected=true;
        if (begun) app.endUndoGroup();
    }
    // Restore the original playhead and selection before saving the copy.
    if (output.exists) throw new Error("Output appeared during apply");
    app.project.save(output);
})();
"""


def host_dependencies(data, allow_opaque=False):
    try:
        report, _ = codec.inspect(data)
    except (ValueError, struct.error) as exc:
        if not allow_opaque or not data:
            raise
        return [], {"inspection": "opaque", "dependencyDiscoveryComplete": False,
                    "inspectionError": str(exc)}
    required = sorted(set(p[1] for p in report["targetPaths"]
                          if len(p) == 2 and p[0] == "ADBE Effect Parade"
                          and not p[1].startswith("Pseudo/")))
    return required, {"inspection": "structured", "dependencyDiscoveryComplete": False,
                      "fileFormatVersion": report["fileFormatVersion"]}


def prepare(source, preset, output, undo, jsx, cid, lid, time, platform,
            desktop_source, desktop_preset, desktop_output, allow_external=False,
            allow_opaque=False, host_only=False):
    """Produce a verified native AEP or an explicit, never-executed host script."""
    for path, suffix in ((output, ".aep"), (undo, ".json"), (jsx, ".jsx")):
        tx.native.new_output(path, suffix)
    data = tx.bounded_read(preset, codec.MAX_FFX_BYTES)
    original = tx.bounded_read(source, tx.MAX_PROJECT_BYTES)
    if preset.suffix.lower() != ".ffx" or not data:
        raise ValueError("Expected nonempty .ffx input")
    required, diagnostic = host_dependencies(data, allow_opaque)
    # Validate the actual target even when routing to the host.
    tx.native.validate_rifx(source)
    app = tx.py_aep.parse(source, platform=platform)
    layer = tx.native.locate(app, cid, lid)
    if layer is None or layer.locked or not tx.native.finite(time) or not 0 <= time < layer.containing_comp.duration:
        raise ValueError("Invalid or locked target layer/time")
    reason = "Host selected explicitly" if host_only else "Opaque preset requires After Effects"
    if not host_only and diagnostic["inspection"] == "structured":
        # Only known native incompatibility routes to host. Corruption, I/O,
        # invalid target, and transaction verification errors still fail closed.
        # CTI placement is native-host semantics; native imports store absolute times.
        if time != 0:
            reason = "Nonzero application time requires After Effects"
        else:
            try:
                plan = {"format": tx.FORMAT, "platform": platform, "sourceSha256": codec.sha(original),
                        "operations": [{"op": "apply-ffx", "compId": cid, "layerId": lid,
                                        "presetPath": str(preset), "presetSha256": codec.sha(data),
                                        "allowExternal": allow_external}]}
                audit = tx.apply(source, plan, output, undo, platform)
            except codec.NativePresetUnsupported as exc:
                reason = str(exc)
            else:
                return {"status": "native-verified", "output": str(output), "undo": str(undo),
                        "audit": audit, "pluginExecutionVerified": False}
    if tx.bounded_read(source, tx.MAX_PROJECT_BYTES) != original or tx.bounded_read(preset, codec.MAX_FFX_BYTES) != data:
        raise ValueError("Inputs changed during preparation")
    script = host_script(desktop_source, desktop_preset, desktop_output, cid, lid, time,
                         required, codec.sha(data), codec.sha(original))
    put(jsx, ".jsx", script.encode())
    return {"status": "requires-after-effects", "jsx": str(jsx), "reason": reason,
            "presetSha256": codec.sha(data), "sourceSha256": codec.sha(original),
            "requiredDiscoveredEffects": required, **diagnostic,
            "pluginExecutionVerified": False, "aepCreated": False}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--platform",choices=["windows","macos"],default="windows")
    commands=cli.add_subparsers(dest="command",required=True)
    for name in ("inspect","roundtrip","catalog"):
        p=commands.add_parser(name);p.add_argument("source",type=Path);p.add_argument("output",type=Path)
    p=commands.add_parser("apply")
    p.add_argument("source",type=Path);p.add_argument("preset",type=Path)
    p.add_argument("output",type=Path);p.add_argument("--undo",type=Path,required=True)
    p.add_argument("--comp-id",type=int,required=True);p.add_argument("--layer-id",type=int,required=True)
    p.add_argument("--allow-external",action="store_true")
    host=commands.add_parser("host-jsx")
    host.add_argument("preset",type=Path,help="local FFX to inspect for dependencies")
    host.add_argument("output",type=Path,help="new JSX file")
    prep=commands.add_parser("prepare",help="verified native import or hash-bound desktop fallback")
    prep.add_argument("source",type=Path)
    prep.add_argument("preset",type=Path)
    prep.add_argument("output",type=Path,help="new AEP path for native route")
    prep.add_argument("--undo",type=Path,required=True)
    prep.add_argument("--jsx",type=Path,required=True)
    prep.add_argument("--allow-external",action="store_true")
    prep.add_argument("--host-only",action="store_true")
    for p in (host,prep):
        p.add_argument("--desktop-source",required=True)
        p.add_argument("--desktop-preset",required=True)
        p.add_argument("--desktop-output",required=True)
        p.add_argument("--comp-id",type=int,required=True);p.add_argument("--layer-id",type=int,required=True)
        p.add_argument("--time",type=float,default=0)
        p.add_argument("--allow-opaque",action="store_true",help="trust an FFX unsupported by the inspector; desktop only")
    args=cli.parse_args()
    try:
        if args.command=="inspect":
            report,_=codec.inspect(tx.bounded_read(args.source, codec.MAX_FFX_BYTES))
            put(args.output,".json",json.dumps(report,indent=2).encode())
        elif args.command=="roundtrip":
            data=tx.bounded_read(args.source, codec.MAX_FFX_BYTES)
            root,tail=codec.read_ffx(data)
            put(args.output,".ffx",root.encode()+tail)
            print(json.dumps({"byteIdentical":True,"sha256":codec.sha(data)}))
        elif args.command=="catalog":
            put(args.output,".json",json.dumps(catalog(args.source,args.platform),indent=2,allow_nan=False).encode())
        elif args.command=="apply":
            print(json.dumps(apply(args.source,args.preset,args.comp_id,args.layer_id,args.output,
                                   args.undo,args.platform,args.allow_external),indent=2))
        elif args.command=="prepare":
            print(json.dumps(prepare(args.source,args.preset,args.output,args.undo,args.jsx,
                                     args.comp_id,args.layer_id,args.time,args.platform,
                                     args.desktop_source,args.desktop_preset,args.desktop_output,
                                     args.allow_external,args.allow_opaque,args.host_only),indent=2))
        else:
            data=tx.bounded_read(args.preset, codec.MAX_FFX_BYTES)
            if args.preset.suffix.lower() != ".ffx" or not data:
                raise ValueError("Expected nonempty .ffx input")
            required,diagnostic=host_dependencies(data,args.allow_opaque)
            put(args.output,".jsx",host_script(args.desktop_source,args.desktop_preset,args.desktop_output,
                                               args.comp_id,args.layer_id,args.time,required,codec.sha(data)).encode())
            print(json.dumps({"status":"requires-after-effects",**diagnostic,"pluginExecutionVerified":False}))
    except (ValueError,KeyError,IndexError,AttributeError,TypeError,OSError,NotImplementedError,struct.error) as exc:
        cli.exit(1,f"Preset operation rejected: {exc}\n")


if __name__=="__main__":
    main()
