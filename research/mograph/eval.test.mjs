import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseBrief} from '../../skills/open-mograph/scripts/brief.mjs';
import {baseline, cases, evaluate, grade, weights} from './eval/run.mjs';

const fixture = id => cases.find(row => row.id === id);

test('the evaluation spans every blueprint, question type and pinned template', () => {
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length);
  assert.equal(new Set(cases.map(c => c.prompt)).size, cases.length);
  assert.equal(Object.values(weights).reduce((a, b) => a + b), 100);
  assert.deepEqual(new Set(cases.map(c => c.before)), new Set(Object.keys(baseline.templates)));
  const resolved = cases.filter(c => c.expected.questions.length === 0);
  assert.deepEqual(new Set(resolved.map(c => c.expected.primary)),
    new Set('01 02 03 04 05 06 07 08 09 10 11 12 13 14'.split(' ')));
  assert.deepEqual(new Set(cases.flatMap(c => c.expected.questions)),
    new Set('audio canvas duration format fps readability reference subject tempo'.split(' ')));
  const required = 'canvases fps seconds frames primary outputs questions'.split(' ');
  const optional = 'beats bpm companion alpha gifFps audio avoid palette loop reduced aesthetic register motionBudget facet term notice sources'.split(' ');
  const labels = new Set([...required, ...optional]);
  for (const {id, expected: e} of cases) {
    assert.match(id, /^[a-z][a-z0-9-]+$/);
    assert.ok(required.every(key => Object.hasOwn(e, key)), id);
    assert.ok(Object.keys(e).every(key => labels.has(key)), id);
    assert.ok(Object.keys(e.sources ?? {}).every(key =>
      ['canvas', 'fps', 'duration', 'style', 'aesthetic', 'outputs'].includes(key)), id);
    assert.ok(e.canvases.length > 0 && e.canvases.every(s => /^\d+x\d+$/.test(s)), id);
    assert.equal(e.frames, e.fps === null || e.seconds === null ? null : Math.round(e.fps * e.seconds), id);
    if (!e.questions.length) {
      assert.ok([24, 30, 60].includes(e.fps) && e.frames >= 30 && e.outputs.length, id);
    }
  }
});

test('every brief satisfies its hand-authored rubric with no unresolved locks', () => {
  const report = evaluate();
  const failures = report.results.filter(row => row.failed.length).map(row => [row.id, row.failed]);
  assert.deepEqual(failures, []);
  assert.equal(report.passed, cases.length);
  assert.equal(report.average, 100);
});

test('only resolvable cases enter the shared comparison and six controls fit both methods', () => {
  const {shared, results} = evaluate();
  assert.equal(shared.possible, cases.filter(c => !c.expected.questions.length).length * 4);
  assert.equal(shared.after, shared.possible);
  const controls = results.filter(row => row.id.startsWith('control-'));
  assert.equal(controls.length, 6);
  for (const row of controls) assert.deepEqual(row.before, row.after, row.id);
  const launch = results.find(row => row.id === 'launch-reel');
  assert.deepEqual(launch.before, {canvases: ['1080x1080'], fps: 60, seconds: 12, primary: '06'});
  assert.deepEqual(launch.after, {canvases: ['1080x1920'], fps: 30, seconds: 12, primary: '06'});
  assert.equal(results.find(row => row.id === 'rate-choice').comparable, false);
});

test('one corrupted field in each rubric category loses credit', () => {
  const item = fixture('launch-reel');
  const mutations = {
    canvas: p => { p.canvases[0].height = 1000; },
    fps: p => { p.fps = 60; },
    timing: p => { p.durationInFrames++; },
    style: p => { p.companion = null; },
    delivery: p => { p.outputs.pop(); },
    direction: p => { p.avoid = []; },
    clarification: p => { p.questions.push({code: 'subject', question: 'What?'}); },
    evidence: p => { p.references[0].line++; },
    locks: p => { p.locks[0].brief.durationSec++; },
  };
  assert.deepEqual(Object.keys(mutations), Object.keys(weights));
  for (const [field, mutate] of Object.entries(mutations)) {
    const result = parseBrief(item.prompt);
    mutate(result);
    const {score, failed} = grade(item.expected, result);
    assert.ok(failed.includes(field), field);
    assert.ok(score <= 100 - weights[field], field);
  }
});

test('unsafe lock, fabricated note, duplicate retrieval and missing variant all fail', () => {
  const blocked = fixture('transparent-pal');
  const proposal = parseBrief(blocked.prompt);
  proposal.locks.push(...parseBrief('Animate our logo.').locks);
  assert.ok(grade(blocked.expected, proposal).failed.includes('locks'));
  const item = fixture('two-versions');
  for (const mutate of [
    p => { p.references[0].noteId = 'fabricated'; },
    p => { p.references = [p.references[0], p.references[0]]; },
    p => { p.references = []; },
    p => { p.shards.push('clips/13.jsonl'); },
  ]) {
    const result = parseBrief(item.prompt);
    mutate(result);
    assert.ok(grade(item.expected, result).failed.includes('evidence'));
  }
  const result = parseBrief(item.prompt);
  result.locks.pop();
  assert.deepEqual(grade(item.expected, result).failed, ['locks']);
});
