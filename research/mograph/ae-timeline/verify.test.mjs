import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { verifyTimeline } from './verify.mjs';

const samples = [0, 9.5, 10, 15, 15.5, 32, 39.5, 40, 54.5, 55, 59.5, 60, 69.5, 70];

function syntheticRows(after) {
  const rows = [];
  for (const scenario of ['offset', 'reverse', 'fractional']) {
    for (const frame of samples) {
      for (const instance of ['Early', 'Later']) {
        const early = instance === 'Early';
        const reverse = scenario === 'reverse';
        const secondKey = scenario === 'offset' && after ? 40 : 32;
        const visible = early ? frame < 60 : frame >= 10 && frame < (reverse ? 55 : 70);
        const sourceSeconds = early ? frame / 30 : reverse ? 1.5 - (frame - 10) / 30 : (frame - 10) / 30;
        let instanceX = 150;
        if (!early) {
          if (frame <= 10) instanceX = 350;
          else if (frame >= secondKey) instanceX = 430;
          else instanceX = 350 + (frame - 10) * 80 / (secondKey - 10);
        }
        rows.push({
          case: scenario, instance, parentFrame: frame, visible, compFps: 30,
          inFrame: early ? 0 : 10, outFrame: early ? 60 : reverse ? 55 : 70,
          sourceFps: scenario === 'fractional' ? 24000 / 1001 : 30,
          sourceSeconds: visible ? sourceSeconds : null,
          childWorldX: visible ? 107 + 30 * sourceSeconds : null,
          childWorldY: visible ? 61 : null,
          instanceX, laterSecondKeyFrame: secondKey,
        });
      }
    }
  }
  return rows;
}

function syntheticReport() {
  return {
    schemaVersion: 1, version: 'synthetic', build: '1', os: 'test', expressionEngine: 'synthetic', renderer: 'test',
    before: syntheticRows(false), edited: syntheticRows(true), reopened: syntheticRows(true),
  };
}

test('a synthetic offset, reverse and fractional-rate report matches the manual clock table', () => {
  const report = syntheticReport();
  assert.deepEqual(verifyTimeline(report), []);
  const results = report.before.filter(row => row.case === 'offset' && row.parentFrame === 15);
  assert.equal(results[0].sourceSeconds * 30, 15);
  assert.equal(results[1].sourceSeconds * 30, 5);
});

test('shared-source mutation, missing boundary, failed reopen and duplicates are reported', () => {
  const report = syntheticReport();
  const edited = report.edited.find(row => row.case === 'offset' && row.parentFrame === 15 && row.instance === 'Early');
  edited.childWorldX += 1;
  report.edited = report.edited.filter(row => row.case !== 'reverse' || row.parentFrame !== 55);
  const reopened = report.reopened.find(row => row.case === 'offset' && row.instance === 'Later');
  reopened.laterSecondKeyFrame = 32;
  report.before.push(report.before[0]);
  const failures = verifyTimeline(report);
  assert.ok(failures.some(failure => failure.phase === 'edited' && failure.field === 'childWorldX'));
  assert.equal(failures.filter(failure => failure.error === 'missing').length, 2);
  assert.ok(failures.some(failure => failure.phase === 'reopened' && failure.field === 'laterSecondKeyFrame'));
  assert.ok(failures.some(failure => failure.phase === 'before' && failure.error === 'duplicate'));
});

test('v2 checks saved expression source and separates raw, static, animated and evaluated values', () => {
  const report = syntheticReport();
  report.schemaVersion = 2;
  for (const phase of ['before', 'edited', 'reopened']) {
    for (const row of report[phase]) {
      const seconds = Math.min(row.parentFrame / 30, 2);
      Object.assign(row, {
        expression: "effect('Base')(1) + 2 * effect('Gain')(1)",
        expressionBase: 5,
        expressionGain: 2 + 3 * seconds,
        expressionRaw: 17,
        expressionValue: 9 + 6 * seconds,
      });
    }
  }
  assert.deepEqual(verifyTimeline(report), []);
  const subframe = report.reopened.find(row => row.parentFrame === 15.5);
  assert.ok(Math.abs(subframe.expressionValue - 12.1) < 1e-9);
  subframe.expressionValue = subframe.expressionRaw;
  delete report.edited[0].expression;
  const failures = verifyTimeline(report);
  assert.deepEqual(failures.map(({phase, field}) => [phase, field]), [
    ['edited', 'expression'], ['reopened', 'expressionValue'],
  ]);
});

test('timeline evidence CLI accepts distinct project containers and rejects unchanged output', t => {
  const directory = mkdtempSync(join(tmpdir(), 'ae-timeline-evidence-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const before = Buffer.from('RIFX\x00\x00\x00\x08Egg!base');
  const edited = Buffer.from('RIFX\x00\x00\x00\x08Egg!edit');
  const beforePath = join(directory, 'Timeline-Before.aep');
  const editedPath = join(directory, 'Timeline-Edited.aep');
  writeFileSync(beforePath, before);
  writeFileSync(editedPath, edited);
  writeFileSync(join(directory, 'Timeline-Host.json'), JSON.stringify(syntheticReport()));
  const verifier = fileURLToPath(new URL('verify.mjs', import.meta.url));
  const run = () => spawnSync(process.execPath, [verifier, directory], { encoding: 'utf8' });

  const verified = run();
  assert.equal(verified.status, 0, verified.stderr);
  const proof = JSON.parse(verified.stdout);
  assert.deepEqual(proof.observationsPerPhase, { before: 84, edited: 84, reopened: 84 });
  assert.equal(proof.hostProvenanceVerified, false);
  writeFileSync(editedPath, before);
  const rejected = run();
  assert.equal(rejected.status, 2);
  assert.match(rejected.stderr, /project bytes did not change/);
});
