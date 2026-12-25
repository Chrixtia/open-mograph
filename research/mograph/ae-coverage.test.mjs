import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditCoverage } from './ae-coverage.mjs';

const revision = 'a'.repeat(40);
const inventory = {
  schemaVersion: 1,
  profile: { id: 'orbit', build: '24.0x55', platforms: ['windows', 'macos'], qualification: 'candidate' },
  features: [{
    id: 'text-animator',
    title: 'Text animator',
    source: 'fixture',
    owner: 'AE-04',
    operations: [{ id: 'edit', route: 'host', editable: true, dependencies: [], fixture: 'Orbit' }],
  }],
};
const evidence = {
  profile: 'orbit',
  revision,
  build: '24.0x55',
  platform: 'windows',
  feature: 'text-animator',
  operation: 'edit',
  route: 'host',
  kind: 'adobe-host',
  outcome: 'pass',
  editable: true,
  fixture: 'Orbit',
  dependencies: [],
  artifact: 'host-result.json',
  sha256: 'b'.repeat(64),
};

test('separate per-platform requirements stay open until both have evidence', () => {
  const report = auditCoverage(inventory, { evidence: [evidence], revision });
  assert.equal(report.operationEvidenceComplete, false);
  assert.equal(report.recordedPasses, 1);
  assert.equal(report.gaps[0].platform, 'macos');
  assert.equal(report.gaps[0].feature, 'text-animator');
  assert.equal(report.gaps[0].outcome, 'missing');
});

test('unknown effects and stale Adobe builds cannot count toward coverage', () => {
  const report = auditCoverage(inventory, {
    revision,
    evidence: [{ ...evidence, feature: 'unknown-effect' }, { ...evidence, build: '25.0x1' }],
  });
  assert.deepEqual(report.unknown.map(JSON.parse), [['windows', 'unknown-effect', 'edit', 'host']]);
  assert.equal(report.stale.length, 1);
  assert.equal(report.recordedPasses, 0);
});

test('duplicates, headless proof and flattened delivery cannot pass the gate', () => {
  assert.throws(() => auditCoverage({ ...inventory, features: [...inventory.features, ...inventory.features] }),
    /Duplicate feature/);
  assert.throws(() => auditCoverage(inventory, {
    evidence: [{ ...evidence, kind: 'headless' }], revision,
  }), /Adobe host artifacts/);
  assert.throws(() => auditCoverage(inventory, {
    evidence: [{ ...evidence, editable: false }], revision,
  }), /editability/);
});

test('removed and changed requirements appear in the release diff', () => {
  const previous = structuredClone(inventory);
  const edit = previous.features[0].operations[0];
  edit.fixture = 'Older Orbit';
  previous.features[0].operations.push({ ...edit, id: 'preserve' });
  const report = auditCoverage(inventory, {
    previous, revision, evidence: [evidence, { ...evidence, platform: 'macos' }],
  });
  assert.equal(report.diff.removed.length, 2);
  assert.equal(report.diff.changed.length, 2);
  assert.equal(report.operationEvidenceComplete, false);
});
