import fs from 'node:fs';
import path from 'node:path';

const properties = ['name', 'text', 'position', 'scale', 'rotation', 'opacity'] as const;
type Property = typeof properties[number];
type Value = string | number | number[];
type Edit = {compId: number; layerId: number; property: Property; keyIndex?: number; value: Value};
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0;
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const literal = (v: unknown) => JSON.stringify(v).replace(/[^ -~]/g,
  c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

function writeScript(output: string, body: string) {
  if (!/\.jsx$/i.test(output)) throw Error('Expected a .jsx output');
  fs.mkdirSync(path.dirname(output), {recursive: true});
  fs.writeFileSync(output, body, {flag: 'wx'});
  return 'Saved ' + output + ' — run in After Effects (22.0+) with the saved AEP open.';
}

// ES3-compatible helpers. Do not assume native JSON support in ExtendScript.
const helpers = String.raw`
  var names = {position:"ADBE Position", scale:"ADBE Scale", rotation:"ADBE Rotate Z", opacity:"ADBE Opacity"};
  function requireProject() {
    var p = app.project;
    if (!p || !p.file || !/\.aep$/i.test(p.file.name) || p.dirty !== false)
      throw Error("Open a saved, unchanged .aep project first.");
    return p;
  }
  function unused(file, suffix) {
    if (!new RegExp("\\." + suffix + "$", "i").test(file.name))
      file = new File(file.fsName + "." + suffix);
    if (file.exists || new Folder(file.fsName).exists) throw Error("Choose an unused ." + suffix + " filename.");
    return file;
  }
  function json(v) {
    var i, k, a = [];
    if (v === null) return "null";
    if (typeof v === "string") {
      for (i=0; i<v.length; i++) {
        k = v.charCodeAt(i);
        a.push(k < 32 || k > 126 || k === 34 || k === 92 ? "\\u" + ("0000" + k.toString(16)).slice(-4) : v.charAt(i));
      }
      return '"' + a.join("") + '"';
    }
    if (typeof v === "number") {
      if (!isFinite(v)) throw Error("Non-finite property value.");
      return String(v);
    }
    if (typeof v === "boolean") return String(v);
    if (Object.prototype.toString.call(v) === "[object Array]") {
      for (i=0; i<v.length; i++) a.push(json(v[i]));
      return "[" + a.join(",") + "]";
    }
    for (k in v) if (v.hasOwnProperty(k)) a.push(json(k) + ":" + json(v[k]));
    return "{" + a.join(",") + "}";
  }
  function property(layer, name) {
    var g;
    if (name === "text") {
      g = layer.property("ADBE Text Properties");
      return g && g.property("ADBE Text Document");
    }
    g = layer.property("ADBE Transform Group");
    return g && g.property(names[name]);
  }
  function readProperty(layer, name) {
    var p = property(layer, name), k, keys = [];
    if (!p) return null;
    if (p.expressionEnabled || (name === "position" && p.dimensionsSeparated))
      return {unsupported:"expression or separated dimensions"};
    if (name === "text" && p.numKeys) return {unsupported:"animated source text"};
    for (k=1;k<=p.numKeys;k++) keys.push({time:p.keyTime(k), value:p.keyValue(k)});
    if (keys.length) return {keys:keys};
    return {value:name === "text" ? p.value.text : p.value};
  }
  function inspect(p) {
    var result = {format:"open-mograph-ae/1", projectPath:p.file.fsName, comps:[], edits:[]};
    var i,j,k,c,l,comp,row,v,source,fields=["text","position","scale","rotation","opacity"];
    for (i=1;i<=p.numItems;i++) {
      c=p.item(i);
      if (!(c instanceof CompItem)) continue;
      comp={id:c.id,name:c.name,width:c.width,height:c.height,fps:c.frameRate,duration:c.duration,layers:[]};
      for(j=1;j<=c.numLayers;j++) {
        l=c.layer(j);
        if (typeof l.id !== "number") throw Error("After Effects 22.0 or later is required for stable layer IDs.");
        source=l.source;
        row={id:l.id,name:l.name,index:j,inPoint:l.inPoint,outPoint:l.outPoint,locked:l.locked,
          sourceCompId:source instanceof CompItem ? source.id : null,properties:{}};
        for(k=0;k<fields.length;k++) {
          try { v=readProperty(l,fields[k]); }
          catch(e) { v={unsupported:e.toString()}; }
          if(v!==null) row.properties[fields[k]]=v;
        }
        comp.layers.push(row);
      }
      result.comps.push(comp);
    }
    return result;
  }
`;

export function importAe(output: string) {
  return writeScript(output, '(function () {\n' + helpers + String.raw`
  try {
    var snapshot = inspect(requireProject());
    var target = File.saveDialog("Save the open AEP snapshot as JSON");
    if (!target) return;
    target = unused(target,"json");
    target.encoding = "UTF-8";
    if (!target.open("w")) throw Error("Cannot open snapshot file.");
    try {
      if (!target.write(json(snapshot))) throw Error("Cannot write snapshot.");
    } finally { target.close(); }
    alert("Imported " + snapshot.comps.length + " compositions. Add explicit edits to the JSON, then run apply-ae.");
  } catch(e) { alert("AE import stopped: " + e.toString()); }
}());
`);
}

export function applyAe(input: string, output: string) {
  const snapshot = JSON.parse(fs.readFileSync(input, 'utf8'));
  if (snapshot?.format !== 'open-mograph-ae/1' || typeof snapshot.projectPath !== 'string' ||
      !snapshot.projectPath || !Array.isArray(snapshot.comps) || !Array.isArray(snapshot.edits) || !snapshot.edits.length)
    throw Error('Expected an imported open-mograph-ae/1 snapshot with nonempty edits');
  const edits = [] as Array<Edit & {expected: unknown; compName: string; layerName: string}>;
  const seen = new Set<string>();
  const compIds = new Set<number>();
  const layerOrder: Record<number, number[]> = {};
  for (const comp of snapshot.comps) {
    if (!integer(comp?.id) || compIds.has(comp.id) || !Array.isArray(comp.layers))
      throw Error('Invalid or duplicate composition ID in snapshot');
    compIds.add(comp.id);
    const layerIds = new Set<number>();
    for (const layer of comp.layers) {
      if (!integer(layer?.id) || layerIds.has(layer.id))
        throw Error('Invalid or duplicate layer ID in composition ' + comp.id);
      layerIds.add(layer.id);
    }
  }
  for (const edit of snapshot.edits as Edit[]) {
    if (!edit || !integer(edit.compId) || !integer(edit.layerId) ||
        !properties.includes(edit.property) || (edit.keyIndex !== undefined && !integer(edit.keyIndex)))
      throw Error('Invalid edit target (compId, layerId, property, keyIndex)');
    const c = snapshot.comps.find((c: any) => c.id === edit.compId);
    const l = c?.layers?.find((l: any) => l.id === edit.layerId);
    if (!l || typeof c.name !== 'string' || typeof l.name !== 'string' || l.locked)
      throw Error('Unknown or locked layer: ' + edit.layerId);
    const expected = edit.property === 'name' ? {value:l.name} : l.properties?.[edit.property];
    if (!expected || expected.unsupported) throw Error('Unsupported property: ' + edit.property);
    const original = edit.keyIndex === undefined ? expected.value : expected.keys?.[edit.keyIndex - 1]?.value;
    const v = edit.value;
    const valid = typeof original === 'string' ? typeof v === 'string' && (edit.property !== 'name' || !!v.trim()) :
      number(original) ? number(v) : Array.isArray(original) && Array.isArray(v) &&
      v.length === original.length && v.every(number);
    if (!valid || (edit.property === 'opacity' && (!number(v) || v < 0 || v > 100)))
      throw Error('Invalid value or key index for ' + edit.property);
    const key = [edit.compId, edit.layerId, edit.property, edit.keyIndex ?? 0].join('/');
    if (seen.has(key)) throw Error('Duplicate edit: ' + key);
    seen.add(key);
    layerOrder[c.id] ??= c.layers.map((layer: {id: number}) => layer.id);
    edits.push({...edit, expected, compName:c.name, layerName:l.name});
  }
  const data = literal({projectPath:snapshot.projectPath, layerOrder, edits});
  return writeScript(output, '(function () {\n' + helpers + '\n  var patch = ' + data + ';\n' + String.raw`
  try {
    var project=requireProject(), tasks=[], checked={}, i,j,k,c,l,e,current,p,target,doc,order;
    if (project.file.fsName !== patch.projectPath) throw Error("Open the original project used for import.");
    // Validate every target and original property before changing anything.
    for(i=0;i<patch.edits.length;i++) {
      e=patch.edits[i]; c=null; l=null;
      for(j=1;j<=project.numItems;j++) {
        var item=project.item(j);
        if(item instanceof CompItem && item.id===e.compId) {c=item;break;}
      }
      if(c && c.name===e.compName) {
        if(!checked[e.compId]) {
          order=patch.layerOrder[e.compId];
          if(c.numLayers!==order.length) throw Error("Stale layer stack; import again: " + c.name);
          for(k=1;k<=c.numLayers;k++) {
            if(c.layer(k).id!==order[k-1]) throw Error("Stale layer stack; import again: " + c.name);
          }
          checked[e.compId]=true;
        }
        for(k=1;k<=c.numLayers;k++) if(c.layer(k).id===e.layerId) {l=c.layer(k);break;}
      }
      if(!l || l.name!==e.layerName || l.locked) throw Error("Missing, renamed or locked layer: " + e.layerId);
      current=e.property==="name" ? {value:l.name} : readProperty(l,e.property);
      if(json(current)!==json(e.expected)) throw Error("Stale property; import again: " + e.property);
      tasks.push({layer:l,edit:e});
    }
    target=File.saveDialog("Save edited project as a NEW .aep");
    if(!target) return;
    target=unused(target,"aep");
    app.beginUndoGroup("Open Mograph edits");
    try {
      for(i=0;i<tasks.length;i++) {
        l=tasks[i].layer; e=tasks[i].edit;
        if(e.property==="name") l.name=e.value;
        else {
          p=property(l,e.property);
          if(e.property==="text") {
            doc=p.value; doc.text=e.value; p.setValue(doc);
          } else if(e.keyIndex!==undefined) p.setValueAtKey(e.keyIndex,e.value);
          else p.setValue(e.value);
        }
      }
      unused(target,"aep");
      project.save(target);
    } finally { app.endUndoGroup(); }
    alert("Saved edited AEP: " + target.fsName);
  } catch(e) { alert("AE edit stopped: " + e.toString() + "\nIf edits began, undo or reopen the unchanged original."); }
}());
`);
}
