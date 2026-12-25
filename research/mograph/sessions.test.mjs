import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {assignments, capture, digest, sessions} from './eval/sessions.mjs';

function setup(t) {
  const work = mkdtempSync(join(tmpdir(), 'production-'));
  t.after(() => rmSync(work, {recursive: true, force: true}));
  const dir = join(work, 'arm');
  const source = join(work, 'run.json');
  const input = digest('brief');
  const plan = {model: 'fixture', effort: 'medium', cases: [{id: 'a', input, group: 'type', outputs: ['wide']}]};
  const usage = {input: 20, cached: 5, output: 8, modelCalls: 1, toolCalls: 2, frames: 12, elapsedMs: 230};
  const attempt = {number: 1, state: 'ready', evidence: 'log', note: 'verified', files: {wide: 'movie'}, ...usage};
  const run = {id: 'a', input, session: 'one', model: 'fixture', effort: 'medium', environment: 'linux',
    revision: 'a'.repeat(40), repeat: false, followups: 0, repairs: 0, attempts: [attempt], usage};
  writeFileSync(join(work, 'log'), 'observations');
  writeFileSync(join(work, 'movie'), 'original');
  const save = () => {
    writeFileSync(source, JSON.stringify(run));
    return capture(plan, source, dir);
  };
  return {plan, run, attempt, save, work, dir};
}

test('archive once and verify bytes even after work files change', t => {
  const {plan, save, work, dir} = setup(t);
  assert.equal(save().tokens, 28);
  writeFileSync(join(work, 'movie'), 'replacement');
  assert.throws(save, /EEXIST/);
  const [row] = sessions(plan, dir);
  assert.equal(row.run.attempts[0].files.wide, digest('original'));
  const file = join(dir, 'objects', digest('original'));
  rmSync(file);
  writeFileSync(file, 'changed');
  assert.throws(() => sessions(plan, dir), /artifact changed/);
});

test('recoveries retain failed costs and follow-ups never become first passes', t => {
  const {plan, run, attempt, save, dir} = setup(t);
  run.attempts = [{...attempt, state: 'failed', files: {}}, {...attempt, number: 2}];
  assert.throws(save, /unreported retry/);
  run.repairs++;
  assert.throws(save, /reconcile/);
  for (const key of Object.keys(run.usage)) run.usage[key] *= 2;
  assert.equal(save().outcome, 'recovered');
  assert.equal(sessions(plan, dir)[0].metrics.tokens, 56);
});

test('reject missing usage, master, duplicate or omitted case, reused session and changed cohort', t => {
  const {plan, run, attempt, save, dir} = setup(t);
  delete attempt.output;
  assert.throws(save, /missing cost/);
  attempt.output = 8;
  plan.cases[0].outputs.push('square');
  assert.throws(save, /missing master/);
  plan.cases[0].outputs.pop();
  plan.cases.push(plan.cases[0]);
  assert.throws(() => assignments(plan), /duplicate/);
  plan.cases.pop();
  plan.cases[0].repeat = true;
  run.followups++;
  assert.equal(save().outcome, 'recovered');
  assert.throws(() => sessions(plan, dir), /missing or extra/);
  run.repeat = true;
  save();
  assert.throws(() => sessions(plan, dir), /reused/);
  plan.cases[0].group = 'changed';
  assert.throws(() => sessions(plan, dir), /changed cohort/);
});

test('blocked and failed sessions remain in the denominator', t => {
  const {plan, run, attempt, save, dir} = setup(t);
  plan.cases[0].outputs = [];
  plan.cases[0].blocker = 'missing asset';
  assert.throws(save, /unexpected delivery/);
  attempt.state = 'blocked';
  attempt.files = {};
  save();
  assert.equal(sessions(plan, dir)[0].metrics.outcome, 'blocked');
  run.environment = '';
  assert.throws(save, /missing session/);
});
