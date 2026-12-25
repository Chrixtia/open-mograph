import assert from 'node:assert/strict';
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
