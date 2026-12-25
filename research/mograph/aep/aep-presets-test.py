#!/usr/bin/env python3
"""Reproducible actual FFX corpus and third-party plugin parameter tests."""
import argparse
import importlib.util
import sys
import json
from pathlib import Path
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[3] / "skills" / "open-mograph" / "scripts"
sys.path.insert(0, str(ROOT))
spec = importlib.util.spec_from_file_location("presets", ROOT / "aep-presets.py")
presets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(presets)
tx, codec = presets.tx, presets.codec


def source_for(preset, source, platform):
    info, blocks = codec.inspect(preset.read_bytes())
    timebases = set()
    for block in blocks:
        raw = block.encode()
        chunk, = codec.read_chunks(codec.BytesIO(raw), len(raw))
        timebases.update(ch._time_base for ch in codec.chunk_leaves(chunk)
                         if ch.chunk_type=="tdb4" and ch._time_base)
    # This table is explicit, not an arbitrary conversion of FFX version/time.
    versions = {93:"22.0x55",94:"23.0x55"}
    rates = {23976:23.976,24576:24,30720:30}
    if info["fileFormatVersion"] not in versions or len(timebases)!=1 or not timebases<=rates.keys():
        raise ValueError("Unsupported fixture version/timebase")
    app = tx.py_aep.new(version=versions[info["fileFormatVersion"]],platform=platform)
    c = app.project.root_folder.add_comp("FFX test",1920,1080,1,10,rates[next(iter(timebases))])
    layer = c.add_solid([.2,.2,.2],"Preset target",1920,1080)
    app.project.save(source)
    return c.id, layer.id


def plan(source, ops):
    return {"format":tx.FORMAT,"platform":"windows","sourceSha256":tx.native.digest(source),
            "operations":ops}


def undo_check(source, edited, journal, restored):
    tx.undo(edited,tx.native.load(journal),restored,"windows")
    return restored.read_bytes()==source.read_bytes()


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("cache",type=Path)
    cli.add_argument("--report",type=Path,required=True)
    cli.add_argument("--aep-cache",type=Path,required=True)
    cli.add_argument("--download",action="store_true")
    args=cli.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    fixtures=json.loads((ROOT.parent/"references/ffx-corpus.json").read_text())
    rows=[]
    for fixture in fixtures:
        f=args.cache/fixture["file"]
        if not f.exists() and args.download:
            with urllib.request.urlopen(fixture["url"],timeout=60) as res:
                f.write_bytes(res.read())
        data=f.read_bytes()
        if codec.sha(data)!=fixture["sha256"]:
            raise ValueError("FFX checksum mismatch")
        row={"file":fixture["file"],"sha256":fixture["sha256"]}
        try:
            info,_=codec.inspect(data)
            root,tail=codec.read_ffx(data)
            row.update(fileFormatVersion=info["fileFormatVersion"],trailerType=info["trailerType"],
                       roundtripByteIdentical=(root.encode()+tail==data),
                       effectMatchNames=[e["matchName"] for e in info["effects"]],
                       keyframeDataChunks=sum(e["keyframeDataChunks"] for e in info["effects"]))
            with tempfile.TemporaryDirectory() as d:
                d=Path(d)
                source=d/"source.aep"
                # Legacy format is explicitly unsupported. Prove refusal with
                # an actual modern target and verify no output was published.
                if info["fileFormatVersion"]==68:
                    app=tx.py_aep.new(version="22.0x55",platform="windows")
                    c=app.project.root_folder.add_comp("Legacy refusal",1920,1080,1,10,30)
                    l=c.add_solid([.2,.2,.2],"Preset target",1920,1080)
                    app.project.save(source)
                    cid,lid=c.id,l.id
                    try:
                        presets.apply(source,f,c.id,l.id,d/"edited.aep",d/"undo.json","windows",True)
                    except ValueError as exc:
                        row["nativeRejected"]=str(exc)
                        row["noOutputPublished"]=not (d/"edited.aep").exists() and not (d/"undo.json").exists()
                    else:
                        raise ValueError("Legacy FFX unexpectedly accepted")
                else:
                    cid,lid=source_for(f,source,"windows")
                    result=presets.apply(source,f,cid,lid,d/"edited.aep",d/"undo.json","windows",True)
                    row.update(nativeApplied=True,verifiedEffectBlocks=info["effectBlocks"],
                               audit=result,restoredByteIdentical=undo_check(source,d/"edited.aep",d/"undo.json",d/"restored.aep"))
                    parsed=tx.py_aep.parse(d/"edited.aep",platform="windows")
                    l=tx.native.locate(parsed,cid,lid)
                    row["appliedBlocks"]=[{"matchName":n,"ffxBlockSha256":e["effectBlockSha256"],
                                           "aepBlockSha256":codec.sha(codec.serialize_chunk(block))}
                                          for (n,block),e in zip(codec.effect_pairs(l.effects),info["effects"])]
                    if not row["restoredByteIdentical"]:
                        raise ValueError("Undo mismatch")
                routed = presets.prepare(source,f,d/"routed.aep",d/"routed.json",d/"routed.jsx",
                                         cid,lid,0,"windows",str(source),str(f),str(d/"desktop.aep"),
                                         allow_external=True)
                row["prepareRoute"] = routed["status"]
                row["hostScriptGenerated"] = False
                if routed["status"] == "requires-after-effects":
                    script=(d/"routed.jsx").read_text()
                    row["hostScriptGenerated"] = codec.sha(data) in script and tx.native.digest(source) in script
                    if not row["hostScriptGenerated"] or (d/"routed.aep").exists() or (d/"routed.json").exists():
                        raise ValueError("Host route published incorrect outputs")
                elif not undo_check(source,d/"routed.aep",d/"routed.json",d/"routed-restored.aep"):
                    raise ValueError("Prepare native undo mismatch")
                # Every known preset also has a desktop-only route, independent
                # of version and native eligibility. Do not execute it here.
                host = presets.prepare(source,f,d/"host.aep",d/"host.json",d/"host.jsx",
                                       cid,lid,1,"windows",str(source),str(f),str(d/"desktop.aep"),
                                       host_only=True)
                row["explicitHostRouteVerified"] = (host["status"] == "requires-after-effects"
                    and codec.sha(data) in (d/"host.jsx").read_text()
                    and not (d/"host.aep").exists() and not (d/"host.json").exists())
                if not row["explicitHostRouteVerified"]:
                    raise ValueError("Explicit host route failed")

        except Exception as exc:
            row["error"]=f"{type(exc).__name__}: {exc}"
        rows.append(row)
        print(row["file"],row.get("nativeApplied",False),row.get("restoredByteIdentical"),row.get("nativeRejected",row.get("error","PASS")),flush=True)

    # Same FFX into the actual external Boltframe 22.1.1 project, not just
    # generated targets. Then edit a Sapphire static and a BCC animated value.
    target=args.aep_cache/"boltframe--Property-01.aep"
    expected=next(f["sha256"] for f in json.loads((ROOT.parent/"references/aep-corpus.json").read_text())
                  if f["file"]==target.name)
    if tx.native.digest(target)!=expected:
        raise ValueError("Human-authored target checksum mismatch")
    f=args.cache/"marbou92--sample_1.ffx"
    row={"file":target.name,"sourceSha256":expected}
    with tempfile.TemporaryDirectory() as tmp:
        d=Path(tmp)
        a=tx.py_aep.parse(target,platform="windows");c=a.project.compositions[0]
        l=next(l for l in c.layers if not l.locked)
        edited=d/"imported.aep"
        try:
            presets.apply(target,f,c.id,l.id,d/"refused.aep",d/"refused.json","windows",False)
        except ValueError as exc:
            row["externalOptInGuard"]={"reason":str(exc),"noOutput":not (d/"refused.aep").exists() and not (d/"refused.json").exists()}
        else:
            raise ValueError("Missing explicit external plugin opt-in")
        result=presets.apply(target,f,c.id,l.id,edited,d/"import.undo.json","windows",True)
        row["import"]=result
        row["importUndoIdentical"]=undo_check(target,edited,d/"import.undo.json",d/"original.aep")
        last=edited
        for label,match,value,key in [("sapphireStatic","S_BlurMoCurves-0058",1.25,None),
                                     ("bccAnimated","BCC3Directional Blur-0002",75,1)]:
            a=tx.py_aep.parse(last,platform="windows")
            layer=tx.native.locate(a,c.id,l.id)
            path,p=next((path,p) for path,p in tx.walk(layer.properties) if p.match_name==match)
            op={"op":"set-effect-parameter","compId":c.id,"layerId":l.id,"propertyPath":path,"value":value}
            if key:
                op["keyIndex"]=key
            nextfile=d/(label+".aep");journal=d/(label+".undo.json")
            old=p.keyframes[key-1].value if key else p.value
            row[label]={"old":old,"new":value,"audit":tx.apply(last,plan(last,[op]),nextfile,journal,"windows"),
                        "undoIdentical":undo_check(last,nextfile,journal,d/(label+".restored.aep"))}
            last=nextfile
        row["catalogInstances"]=len(presets.catalog(last,"windows")["instances"])
        row["sourceUnchanged"]=tx.native.digest(target)==expected
    result={"ffxFixtures":rows,"realAepIntegration":row,"pluginExecutionVerified":False}
    with args.report.open("x",encoding="utf-8") as f:
        json.dump(result,f,indent=2);f.write("\n")
    failed=any("error" in r or not r["roundtripByteIdentical"] or
               (not r.get("nativeApplied") and not r.get("noOutputPublished")) for r in rows)
    failed |= not (row["importUndoIdentical"] and row["sapphireStatic"]["undoIdentical"]
                   and row["bccAnimated"]["undoIdentical"] and row["sourceUnchanged"])
    return int(failed)


if __name__=="__main__":
    raise SystemExit(main())
