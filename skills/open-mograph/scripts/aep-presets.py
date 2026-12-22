#!/usr/bin/env python3
"""Inspect/roundtrip real FFX, apply compatible effect presets, and generate a desktop AE fallback."""
import argparse
import importlib.util
import json
from pathlib import Path
import os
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
    data=preset.read_bytes()
    plan={"format":tx.FORMAT,"platform":platform,"sourceSha256":tx.native.digest(source),
          "operations":[{"op":"apply-ffx","compId":cid,"layerId":lid,"presetPath":str(preset),
                         "presetSha256":codec.sha(data),"allowExternal":allow_external}]}
    return tx.apply(source,plan,output,undo,platform)


def host_script(source_path, preset_path, output_path, cid, lid, time, required):
    """Generate an AE-hosted fallback. No host action occurs in the cloud."""
    if (not isinstance(required,list) or not all(isinstance(x,str) for x in required)
            or type(cid) is not int or type(lid) is not int or not tx.native.finite(time) or time < 0):
        raise ValueError("Invalid desktop target")
    opts=json.dumps({"source":source_path,"preset":preset_path,"output":output_path,
                     "compId":cid,"layerId":lid,"time":time,"required":required},ensure_ascii=True)
    return """// Open Mograph: run in Adobe After Effects, not the cloud.
(function () {
    var cfg = """+opts+""";
    var input = new File(cfg.source), preset = new File(cfg.preset), output = new File(cfg.output);
    if (!input.exists || !preset.exists || output.exists ||
        input.fsName === output.fsName || !/\\.ffx$/i.test(cfg.preset) ||
        !/\\.aep$/i.test(cfg.output)) throw new Error("Missing input/preset or unsafe output");
    if (!app.project.file || app.project.file.fsName !== input.fsName || app.project.dirty !== false)
        throw new Error("Open the exact saved source project first; save any pending edits");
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
        app.project.save(output);
    } finally {
        comp.time=oldTime;
        for (i=1; i<=comp.numLayers; i++) comp.layer(i).selected=false;
        for (j=0; j<selected.length; j++) selected[j].selected=true;
        if (begun) app.endUndoGroup();
    }
})();
"""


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
    p=commands.add_parser("host-jsx")
    p.add_argument("preset",type=Path,help="local FFX to inspect for dependencies")
    p.add_argument("output",type=Path,help="new JSX file")
    p.add_argument("--desktop-source",required=True)
    p.add_argument("--desktop-preset",required=True)
    p.add_argument("--desktop-output",required=True)
    p.add_argument("--comp-id",type=int,required=True);p.add_argument("--layer-id",type=int,required=True)
    p.add_argument("--time",type=float,default=0)
    args=cli.parse_args()
    try:
        if args.command=="inspect":
            report,_=codec.inspect(args.source.read_bytes())
            put(args.output,".json",json.dumps(report,indent=2).encode())
        elif args.command=="roundtrip":
            data=args.source.read_bytes()
            root,tail=codec.read_ffx(data)
            put(args.output,".ffx",root.encode()+tail)
            print(json.dumps({"byteIdentical":True,"sha256":codec.sha(data)}))
        elif args.command=="catalog":
            put(args.output,".json",json.dumps(catalog(args.source,args.platform),indent=2,allow_nan=False).encode())
        elif args.command=="apply":
            print(json.dumps(apply(args.source,args.preset,args.comp_id,args.layer_id,args.output,
                                   args.undo,args.platform,args.allow_external),indent=2))
        else:
            report,_=codec.inspect(args.preset.read_bytes())
            # Only complete effect paths reveal reliable installed effect match names.
            required=sorted(set(p[1] for p in report["targetPaths"]
                                if len(p)==2 and p[0]=="ADBE Effect Parade" and not p[1].startswith("Pseudo/")))
            put(args.output,".jsx",host_script(args.desktop_source,args.desktop_preset,args.desktop_output,
                                               args.comp_id,args.layer_id,args.time,required).encode())
    except (ValueError,KeyError,IndexError,AttributeError,TypeError,OSError,NotImplementedError) as exc:
        cli.exit(1,f"Preset operation rejected: {exc}\n")


if __name__=="__main__":
    main()
