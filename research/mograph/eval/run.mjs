// Keep the labels independent of the parser. Join citations back to the checked-in text snapshot.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as equal} from 'node:util';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseBrief} from '../../../skills/open-mograph/scripts/brief.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const lines = path => read(path).trimEnd().split(/\r?\n/).map(JSON.parse);
export const baseline = JSON.parse(read('before.json'));
export const cases = lines('cases.jsonl');
const styleIds = JSON.parse(read('../../../packages/engine/src/storyboard.schema.json')).properties.styleId.enum;
const library = new Map(lines('../../../references/mograph-manifest.jsonl').map(item => [item.id, item]));
const clips = new Map();
for (const id of styleIds.filter(id => id !== 'hybrid')) {
  const style = id.slice(0, 2);
  for (const clip of lines('../../../skills/open-mograph/references/second-brain/clips/' + style + '.jsonl')) {
    clips.set(clip.id, {style, ...clip});
  }
}

export const weights = {
  canvas: 12, fps: 10, timing: 13, style: 12, delivery: 10,
  direction: 10, clarification: 15, evidence: 8, locks: 10,
};
const same = (a, b) => Array.isArray(a) && Array.isArray(b) && equal(a.toSorted(), b.toSorted());
const size = c => c.width + 'x' + c.height;
const fields = (expected, actual, keys) => keys.every(k => !(k in expected) || equal(actual[k], expected[k]));

function evidence(e, p) {
  const selected = [p.primary, p.companion].filter(Boolean);
  const paths = p.shards.filter(s => s.startsWith('clips/'));
  if (!same(paths, selected.map(s => 'clips/' + s + '.jsonl')) || paths.length > 2) return false;
  if (e.facet && !p.shards.includes(e.facet)) return false;
  const refs = p.references;
  if (!e.primary) return !refs.length && !paths.length;
  if (refs.length > 3 || !refs.some(r => r.style === e.primary)) return false;
  if (e.term && !refs.some(r => (r.name + ' ' + r.cue).toLowerCase().includes(e.term))) return false;
  if (new Set(refs.map(r => r.duplicateOf ?? r.id)).size !== refs.length) return false;
  return refs.every(r => {
    const file = library.get(r.id), note = library.get(r.noteId);
    return selected.includes(r.style) && equal(r, clips.get(r.id)) && file?.mimeType === 'video/mp4' &&
      note?.mimeType === 'text/markdown' && note.parentId === file.parentId && r.line > 0;
  });
}

function locks(e, p) {
  if (e.questions.length || p.questions.length) return p.locks.length === 0;
  const styleId = styleIds.find(id => id.startsWith(e.primary + '-'));
  return same(p.locks.map(size), e.canvases) && p.locks.every(lock =>
    lock.fps === e.fps && lock.styleId === styleId && lock.durationInFrames === e.frames &&
    lock.width >= 320 && lock.height >= 320 && lock.durationInFrames >= 30 &&
    lock.brief?.fps === lock.fps && lock.brief.durationSec === lock.durationInFrames / lock.fps &&
    lock.brief.canvas.width === lock.width && lock.brief.canvas.height === lock.height &&
    lock.brief.motionBudget === p.motionBudget && lock.brief.register === p.register &&
    lock.brief.loopBeats === (e.loop && e.beats ? e.beats : undefined));
}

export function grade(e, p) {
  const from = key => !e.sources?.[key] || p.sources[key] === e.sources[key];
  const checks = {
    canvas: same(p.canvases.map(size), e.canvases) && from('canvas'),
    fps: p.fps === e.fps && from('fps'),
    timing: p.durationSec === e.seconds && p.durationInFrames === e.frames && from('duration') &&
      p.beats === (e.beats ?? null) && p.bpm === (e.bpm ?? null),
    style: fields(e, p, ['primary', 'companion']) && (!p.companion || p.primary !== p.companion) && from('style'),
    delivery: same(p.outputs, e.outputs) && p.alpha === (e.alpha ?? false) &&
      p.gifFps === (e.gifFps ?? null) && p.audio === (e.audio ?? 'unspecified') && from('outputs'),
    direction: same(p.avoid, e.avoid ?? []) && same(p.palette, e.palette ?? []) &&
      p.loop === (e.loop ?? false) && p.reduced === (e.reduced ?? false) && from('aesthetic') &&
      (!e.aesthetic || same(p.aesthetic, e.aesthetic)) && fields(e, p, ['register', 'motionBudget']),
    clarification: same(p.questions.map(q => q.code), e.questions) && p.questions.every(q => q.question.trim()) &&
      p.status === (e.questions.length ? 'clarify' : 'proposed') &&
      (!e.notice || p.notices.some(n => n.includes(e.notice))),
    evidence: evidence(e, p),
    locks: locks(e, p),
  };
  const failed = Object.keys(weights).filter(name => !checks[name]);
  return {score: 100 - failed.reduce((sum, key) => sum + weights[key], 0), failed};
}

// The original CLI had no free-text parser. Compare only fields both paths can actually supply.
export function evaluate() {
  const byField = Object.fromEntries(['canvases', 'fps', 'seconds', 'primary'].map(k => [k, {before: 0, after: 0}]));
  const shared = {cases: 0, possible: 0, before: 0, after: 0, byField};
  const results = cases.map(({id, prompt, before: template, expected: e}) => {
    const b = baseline.templates[template];
    const p = parseBrief(prompt);
    const before = {canvases: [size(b)], fps: b.fps, seconds: b.durationInFrames / b.fps, primary: b.styleId.slice(0, 2)};
    const after = {canvases: p.canvases.map(size), fps: p.fps, seconds: p.durationSec, primary: p.primary};
    const comparable = !e.questions.length;
    if (comparable) {
      shared.cases++;
      for (const key of Object.keys(byField)) {
        shared.possible++;
        for (const [method, spec] of Object.entries({before, after})) {
          if ((key === 'canvases' ? same : equal)(spec[key], e[key])) {
            shared[method]++;
            byField[key][method]++;
          }
        }
      }
    }
    const citations = p.references.map(({style, id, noteId, line}) => ({style, id, noteId, line}));
    return {id, template, comparable, before, after, ...grade(e, p),
      spec: {...p, references: citations}};
  });
  const passed = results.filter(row => row.failed.length === 0).length;
  const average = results.reduce((sum, row) => sum + row.score, 0) / results.length;
  return {total: results.length, passed, average, shared, results};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = evaluate();
  const {total, passed, average, shared} = report;
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(passed + '/' + total, 'briefs passed ·', shared.cases, 'proposals ·', total - shared.cases,
      'clarifications · mean', average.toFixed(2) + '/100');
    console.log('Matching shared fields · templates', shared.before + '/' + shared.possible,
      '· parser', shared.after + '/' + shared.possible);
    console.table(shared.byField);
    for (const row of report.results.filter(r => r.failed.length)) {
      console.error(row.id, row.score + '/100', row.failed.join(', '));
    }
  }
  if (!total || passed !== total) process.exitCode = 1;
}
