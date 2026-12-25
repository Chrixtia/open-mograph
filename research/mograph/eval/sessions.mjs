import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {linkSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const read = path => JSON.parse(readFileSync(path, 'utf8'));
const text = value => typeof value === 'string' && value.trim().length > 0;
const id = value => text(value) && /^[a-z0-9][a-z0-9_-]*$/i.test(value);
const unique = values => new Set(values).size === values.length;
const count = value => Number.isSafeInteger(value) && value >= 0;
const sha = value => text(value) && /^[a-f0-9]{64}$/.test(value);

export const counters = ['input', 'cached', 'output', 'modelCalls', 'toolCalls', 'frames', 'elapsedMs'];
export const slot = (task, repeat) => task.id + (repeat ? '.repeat' : '');

export function assignments(plan) {
  const {cases, model, effort} = plan;
  assert(text(model) && text(effort) && Array.isArray(cases) && cases.length, 'missing cohort or configuration');
  assert(unique(cases.map(c => c.id)) && unique(cases.map(c => c.input)), 'duplicate case or input');
  const slots = new Map();
  for (const task of cases) {
    assert(id(task.id) && sha(task.input) && text(task.group), 'invalid case');
    assert(Array.isArray(task.outputs) && task.outputs.every(id) && unique(task.outputs), 'invalid outputs');
    assert(task.outputs.length ? task.blocker === undefined : text(task.blocker), 'specify outputs or blocker');
    assert(task.repeat === undefined || typeof task.repeat === 'boolean', 'invalid repeat flag');
    slots.set(slot(task, false), task);
    if (task.repeat) slots.set(slot(task, true), task);
  }
  return slots;
}

function check(run, task, plan) {
  assert(task && task.id === run.id && task.input === run.input, 'unknown case or input changed');
  assert(typeof run.repeat === 'boolean' && text(run.session) && text(run.environment), 'missing session identity');
  assert(text(run.revision) && /^[0-9a-f]{40}$/.test(run.revision), 'missing installed revision');
  assert(run.model === plan.model && run.effort === plan.effort, 'model or effort changed');
  assert(Array.isArray(run.attempts) && run.attempts.length, 'missing first attempt');
  assert(run.repairs === run.attempts.length - 1 && count(run.followups), 'unreported retry or turn');
  const totals = Object.fromEntries(counters.map(k => [k, 0]));
  for (const [index, attempt] of run.attempts.entries()) {
    assert(attempt.number === index + 1 && ['ready', 'failed', 'blocked'].includes(attempt.state), 'invalid attempt');
    assert(text(attempt.note) && sha(attempt.evidence), 'missing observation');
    for (const k of counters) {
      assert(count(attempt[k]), 'missing cost ' + k);
      totals[k] += attempt[k];
    }
    assert(attempt.cached <= attempt.input && attempt.elapsedMs > 0, 'invalid usage');
    const files = attempt.files;
    assert(files && typeof files === 'object' && !Array.isArray(files), 'missing artifact inventory');
    assert(Object.entries(files).every(([k, v]) => id(k) && sha(v)), 'invalid artifact digest');
    if (attempt.state === 'ready') {
      assert(task.outputs.length && task.outputs.every(name => Object.hasOwn(files, name)), 'missing master or unexpected delivery');
    }
  }
  assert.deepEqual(totals, run.usage, 'attempts do not reconcile to session totals');
  assert(totals.modelCalls && totals.input && totals.output, 'missing model telemetry');
  const last = run.attempts.at(-1);
  const outcome = last.state !== 'ready' ? last.state : run.repairs || run.followups ? 'recovered' : 'first';
  return {outcome, tokens: totals.input + totals.output, ...totals};
}

function publish(file, bytes) {
  const temp = file + '.' + process.pid + '.tmp';
  writeFileSync(temp, bytes, {flag: 'wx', mode: 0o400});
  try {
    linkSync(temp, file);
  } finally {
    unlinkSync(temp);
  }
}

export function capture(plan, source, dir) {
  const run = read(source);
  const key = slot(run, run.repeat);
  const task = assignments(plan).get(key);
  const blobs = new Map();
  function archive(name) {
    const bytes = readFileSync(resolve(dirname(source), name));
    assert(bytes.length, 'empty artifact ' + basename(name));
    const hash = digest(bytes);
    blobs.set(hash, bytes);
    return hash;
  }
  for (const attempt of run.attempts) {
    attempt.evidence = archive(attempt.evidence);
    attempt.files = Object.fromEntries(Object.entries(attempt.files).map(([name, path]) => [name, archive(path)]));
  }
  const metrics = check(run, task, plan);
  mkdirSync(join(dir, 'objects'), {recursive: true, mode: 0o700});
  for (const [hash, bytes] of blobs) {
    const file = join(dir, 'objects', hash);
    try {
      publish(file, bytes);
    } catch (err) {
      if (err.code !== 'EEXIST' || digest(readFileSync(file)) !== hash) throw err;
    }
  }
  publish(join(dir, key + '.json'), JSON.stringify({plan: digest(JSON.stringify(plan)), run}));
  return metrics;
}

export function sessions(plan, dir) {
  const slots = assignments(plan);
  const inventory = readdirSync(dir).filter(name => name.endsWith('.json')).sort();
  assert.deepEqual(inventory, [...slots.keys()].map(k => k + '.json').sort(), 'missing or extra session');
  const rows = Array.from(slots, ([key, task]) => {
    const record = read(join(dir, key + '.json'));
    const {run} = record;
    assert(record.plan === digest(JSON.stringify(plan)) && slot(run, run.repeat) === key, 'changed cohort or assignment');
    const metrics = check(run, task, plan);
    for (const attempt of run.attempts) {
      for (const hash of [attempt.evidence, ...Object.values(attempt.files)]) {
        assert.equal(digest(readFileSync(join(dir, 'objects', hash))), hash, 'artifact changed');
      }
    }
    return {key, task, run, metrics};
  });
  assert(unique(rows.map(r => r.run.session)), 'reused session');
  for (const k of ['revision', 'environment']) {
    assert(rows.every(r => r.run[k] === rows[0].run[k]), 'mixed ' + k);
  }
  return rows;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [plan, dir, source] = process.argv.slice(2);
  assert(plan && dir, 'sessions.mjs cohort.json arm-directory [session.json]');
  const result = source ? capture(read(plan), source, dir)
    : sessions(read(plan), dir).map(({key, metrics}) => ({key, ...metrics}));
  console.log(JSON.stringify(result, null, 2));
}
