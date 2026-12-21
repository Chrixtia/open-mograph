import fs from 'node:fs';
import path from 'node:path';
import {validateStoryboard, type StoryboardDoc} from '@open-mograph/engine/storyboard';

type Layer = {
  type: string;
  name: string;
  text?: string;
  fontSize?: number;
  size?: number[];
  color?: string;
  src?: string;
  [key: string]: unknown;
};
type Board = StoryboardDoc & {scenes: Array<StoryboardDoc['scenes'][number] & {aeLayers?: Layer[]}>};
const pair = (v: unknown): v is number[] => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
const positive = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const fields = new Map([
  ['text', ['text', 'fontSize', 'color']],
  ['rectangle', ['size', 'color']],
  ['ellipse', ['size', 'color']],
  ['image', ['src']],
]);
const transforms = ['position', 'scale', 'rotation', 'opacity'];

export function exportAe(input: string, output: string) {
  if (!/\.jsx$/i.test(output)) throw Error('Expected a .jsx output');
  const report = output.replace(/\.jsx$/i, '.report.json');
  const inputs = new Set([path.resolve(input)]);
  const doc: Board = JSON.parse(fs.readFileSync(input, 'utf8'));
  const {errors, warnings} = validateStoryboard(doc);
  if (!doc || typeof doc !== 'object') throw Error(errors.join('\n'));
  const {width, height, fps, durationInFrames, title} = doc;
  if (!doc.styleId || typeof doc.styleId !== 'string') errors.push('Missing styleId');
  if (![width, height, durationInFrames].every(Number.isInteger) ||
      width < 1 || height < 1 || width > 30000 || height > 30000 || durationInFrames > fps * 10800)
    errors.push('Invalid AE dimensions or duration');
  function writeReport(layerCount: number) {
    if (inputs.has(path.resolve(output)) || inputs.has(path.resolve(report)))
      throw Error('AE output would overwrite an input');
    fs.mkdirSync(path.dirname(output), {recursive: true});
    fs.writeFileSync(report, JSON.stringify({title, width, height, fps, durationInFrames,
      layerCount: errors.length ? 0 : layerCount, warnings, errors}, null, 2) + '\n');
    if (errors.length) throw Error(errors.join('\n') + '\nSee ' + report);
  }
  if (errors.length) writeReport(0);

  const layers = [];
  for (const scene of doc.scenes) {
    const {startFrame, durationInFrames: length, aeLayers, id} = scene;
    if (!Number.isInteger(startFrame) || !Number.isInteger(length) || startFrame < 0 ||
        length < 1 || startFrame + length > durationInFrames) {
      errors.push(id + ': invalid scene timing');
      continue;
    }
    if (scene.fx?.length) warnings.push(id + ': unsupported scene fx: ' + scene.fx.join(', '));
    if (scene.camera || scene.easing || scene.audioCues?.length)
      warnings.push(id + ': scene camera, easing and audio cues are not exported');
    if (!Array.isArray(aeLayers) || !aeLayers.length) {
      errors.push(id + ': missing aeLayers');
      continue;
    }
    for (const [index, layer] of aeLayers.entries()) {
      const label = id + '.aeLayers[' + index + ']';
      const allowed = fields.get(layer?.type);
      if (!allowed) {
        errors.push(label + ': unsupported layer ' + layer?.type);
        continue;
      }
      for (const field of Object.keys(layer)) {
        if (!['type', 'name', ...allowed, ...transforms].includes(field))
          errors.push(label + ': unsupported ' + field + ' ' + JSON.stringify(layer[field]));
      }
      if (typeof layer.name !== 'string' || !layer.name.trim()) errors.push(label + ': missing name');
      if (layer.type === 'image') {
        if (typeof layer.src !== 'string' || !layer.src) errors.push(label + ': missing src');
        else {
          const asset = path.resolve(path.dirname(input), layer.src);
          inputs.add(asset);
          if (!fs.statSync(asset, {throwIfNoEntry: false})?.isFile())
            errors.push(label + ': missing image ' + layer.src);
          layer.src = path.relative(path.dirname(output), asset).split(path.sep).join('/');
          if (path.isAbsolute(layer.src)) errors.push(label + ': image must be on the output drive');
        }
      } else {
        if (typeof layer.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(layer.color))
          errors.push(label + ': expected #RRGGBB color');
        if (layer.type === 'text') {
          if (typeof layer.text !== 'string' || !layer.text || !positive(layer.fontSize))
            errors.push(label + ': expected text and positive fontSize');
        } else if (!pair(layer.size) || !layer.size.every(positive)) errors.push(label + ': invalid size');
      }
      const tracks = [];
      for (const key of transforms) {
        const keys = layer[key];
        if (keys === undefined) continue;
        let last = -1;
        if (!Array.isArray(keys) || !keys.length) {
          errors.push(label + ': expected keyframes for ' + key);
          continue;
        }
        for (const entry of keys) {
          const value = entry?.[1];
          if (!Array.isArray(entry) || entry.length !== 2 || !Number.isInteger(entry[0]) ||
              entry[0] <= last || entry[0] >= length ||
              (key === 'position' || key === 'scale' ? !pair(value) : !Number.isFinite(value)) ||
              (key === 'opacity' && (value < 0 || value > 100))) {
            errors.push(label + ': invalid ' + key + ' keyframe');
            break;
          }
          last = entry[0];
          tracks.push([key, (startFrame + last) / fps, value]);
        }
      }
      layers.push({layer, tracks, begin: startFrame / fps, end: (startFrame + length) / fps});
    }
  }
  writeReport(layers.length);
  for (const warning of warnings) console.warn(warning);
  // AE inserts each layer at the top. Keep all user data in one ASCII literal.
  const data = JSON.stringify({title, width, height, fps, duration: durationInFrames / fps, layers: layers.reverse()})
    .replace(/[^ -~]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  fs.writeFileSync(output, script(data));
  return 'Saved ' + output + ' and ' + report;
}

const script = (data: string) => String.raw`(function () {
  var board = ${data};
  var root = new File($.fileName).parent;
  function color(hex) {
    return [parseInt(hex.substr(1,2),16)/255, parseInt(hex.substr(3,2),16)/255, parseInt(hex.substr(5,2),16)/255];
  }
  function checkDestination(file) {
    if (file.exists || new Folder(file.fsName).exists) throw Error("Choose an unused .aep filename.");
  }
  try {
    if (app.project && (app.project.file || app.project.numItems || app.project.dirty !== false))
      throw Error("Save and close your project first. Start with a clean empty project.");
    var target = File.saveDialog("Save a new After Effects project (.aep)");
    if (!target) return;
    if (!/\.aep$/i.test(target.name)) target = new File(target.fsName + ".aep");
    checkDestination(target);
    var i, j, row, item, layer, group, shape, source, doc, key, asset;
    var assets = [];
    for (i = 0; i < board.layers.length; i++) {
      item = board.layers[i].layer;
      if (item.type === "image") {
        asset = new File(root.absoluteURI + "/" + File.encode(item.src));
        if (!asset.exists) throw Error("Missing image: " + item.src);
        assets[i] = asset;
      }
    }
    var project = app.newProject();
    if (!project) return;
    var comp = project.items.addComp(board.title, board.width, board.height, 1, board.duration, board.fps);
    var names = {position:"ADBE Position", scale:"ADBE Scale", rotation:"ADBE Rotate Z", opacity:"ADBE Opacity"};
    for (i = 0; i < board.layers.length; i++) {
      row = board.layers[i];
      item = row.layer;
      if (item.type === "text") {
        layer = comp.layers.addText(item.text);
        source = layer.property("ADBE Text Properties").property("ADBE Text Document");
        doc = source.value;
        doc.fontSize = item.fontSize;
        doc.applyFill = true;
        doc.fillColor = color(item.color);
        doc.applyStroke = false;
        doc.justification = ParagraphJustification.CENTER_JUSTIFY;
        source.setValue(doc);
      } else if (item.type === "image") {
        layer = comp.layers.add(project.importFile(new ImportOptions(assets[i])));
      } else {
        layer = comp.layers.addShape();
        group = layer.property("ADBE Root Vectors Group");
        shape = group.addProperty(item.type === "rectangle" ? "ADBE Vector Shape - Rect" : "ADBE Vector Shape - Ellipse");
        shape.property(item.type === "rectangle" ? "ADBE Vector Rect Size" : "ADBE Vector Ellipse Size").setValue(item.size);
        group.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(color(item.color));
      }
      layer.name = item.name;
      layer.inPoint = row.begin;
      layer.outPoint = row.end;
      for (j = 0; j < row.tracks.length; j++) {
        key = row.tracks[j];
        layer.property("ADBE Transform Group").property(names[key[0]]).setValueAtTime(key[1], key[2]);
      }
    }
    comp.openInViewer();
    checkDestination(target);
    project.save(target);
  } catch (error) {
    alert("AE export stopped: " + error.toString() + (item ? " (" + item.name + ")" : ""));
  }
}());
`;
